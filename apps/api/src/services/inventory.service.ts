import type { InventoryMovementType } from '@swarika/shared'
import type { ClientSession } from 'mongoose'
import { Types } from 'mongoose'
import { AppError } from '../http/errors.ts'
import { ProductModel } from '../models/catalog.ts'
import { InventoryMovementModel } from '../models/inventory.ts'

export interface AdjustStockInput {
  productId: string
  variantId: string
  type: Extract<InventoryMovementType, 'STOCK_RECEIVED' | 'STOCK_ADJUSTED' | 'WASTE'>
  /** Positive for received, signed for adjustments, positive for waste. */
  quantity: number
  reason?: string
  actorId?: string
}

/**
 * Owner-driven stock change. Adjustment accepts signed deltas; received and
 * waste take positive quantities. Reserved stock can never be consumed.
 */
export async function adjustStock(input: AdjustStockInput): Promise<void> {
  const product = await ProductModel.findById(input.productId)

  if (product === null) {
    throw AppError.notFound('Product not found.')
  }

  const variant = product.variants.find(
    (entry) => entry._id.toString() === input.variantId.toString(),
  )

  if (variant === undefined) {
    throw AppError.notFound('Variant not found.')
  }

  let delta: number

  if (input.type === 'STOCK_RECEIVED') {
    if (input.quantity <= 0) {
      throw AppError.badRequest('Received quantity must be greater than zero.')
    }
    delta = input.quantity
  } else if (input.type === 'WASTE') {
    if (input.quantity <= 0) {
      throw AppError.badRequest('Waste quantity must be greater than zero.')
    }
    delta = -input.quantity
  } else {
    if (input.quantity === 0) {
      throw AppError.badRequest('Adjustment quantity cannot be zero.')
    }
    delta = input.quantity
  }

  if (variant.onHand + delta < variant.reserved) {
    throw AppError.badRequest(
      'This change would reduce physical stock below the quantity already reserved by orders.',
      { quantity: ['Not enough unreserved stock for this adjustment.'] },
    )
  }

  const updated = await ProductModel.findOneAndUpdate(
    { _id: input.productId, 'variants._id': input.variantId },
    { $inc: { 'variants.$.onHand': delta } },
    { returnDocument: 'after' },
  )

  if (updated === null) {
    throw AppError.notFound('Variant not found.')
  }

  const refreshed = updated.variants.find(
    (entry) => entry._id.toString() === input.variantId.toString(),
  )

  await InventoryMovementModel.create({
    productId: input.productId,
    variantId: input.variantId,
    sku: variant.sku,
    type: input.type,
    quantity: delta,
    onHandAfter: refreshed?.onHand ?? variant.onHand + delta,
    reservedAfter: refreshed?.reserved ?? variant.reserved,
    reason: input.reason ?? 'Manual adjustment',
    actorId: input.actorId,
  })
}

export interface ReserveItem {
  productId: string
  variantId: string
  sku: string
  quantity: number
}

/**
 * Reserves stock inside a transaction. The guarded update fails when available
 * stock is insufficient; write conflicts retry the whole transaction.
 */
export async function reserveStock(items: ReserveItem[], session: ClientSession): Promise<void> {
  for (const item of items) {
    // The read and the write share one transaction. A concurrent reservation
    // produces a write conflict, and withTransaction retries the whole unit.
    const product = await ProductModel.findById(item.productId).session(session)

    if (product === null || !product.isActive) {
      throw AppError.outOfStock('One or more items are no longer available.')
    }

    const variant = product.variants.find((entry) => entry._id.toString() === item.variantId)

    if (
      variant === undefined ||
      !variant.isActive ||
      variant.onHand - variant.reserved < item.quantity
    ) {
      throw AppError.outOfStock(
        'One or more items are no longer available in the requested quantity.',
      )
    }

    const updated = await ProductModel.findOneAndUpdate(
      { _id: item.productId, 'variants._id': item.variantId },
      { $inc: { 'variants.$.reserved': item.quantity } },
      { returnDocument: 'after', session },
    )

    if (updated === null) {
      throw AppError.outOfStock('One or more items are no longer available.')
    }

    const updatedVariant = updated.variants.find((entry) => entry._id.toString() === item.variantId)

    await InventoryMovementModel.create(
      [
        {
          productId: item.productId,
          variantId: item.variantId,
          sku: item.sku,
          type: 'STOCK_RESERVED',
          quantity: item.quantity,
          onHandAfter: updatedVariant?.onHand ?? 0,
          reservedAfter: updatedVariant?.reserved ?? 0,
          reason: 'Order placed',
        },
      ],
      { session },
    )
  }
}

/** Releases reserved stock without touching physical stock (cancellation). */
export async function releaseStock(
  items: ReserveItem[],
  session: ClientSession,
  reason: string,
): Promise<void> {
  for (const item of items) {
    const updated = await ProductModel.findOneAndUpdate(
      { _id: item.productId, 'variants._id': item.variantId },
      { $inc: { 'variants.$.reserved': -item.quantity } },
      { returnDocument: 'after', session },
    )

    const variant = updated?.variants.find((entry) => entry._id.toString() === item.variantId)

    await InventoryMovementModel.create(
      [
        {
          productId: item.productId,
          variantId: item.variantId,
          sku: item.sku,
          type: 'STOCK_RELEASED',
          quantity: -item.quantity,
          onHandAfter: variant?.onHand ?? 0,
          reservedAfter: variant?.reserved ?? 0,
          reason,
        },
      ],
      { session },
    )
  }
}

/** Converts a reservation into a sale when the order ships. */
export async function consumeStock(
  items: ReserveItem[],
  session: ClientSession,
  reason: string,
): Promise<void> {
  for (const item of items) {
    const updated = await ProductModel.findOneAndUpdate(
      { _id: item.productId, 'variants._id': item.variantId },
      {
        $inc: {
          'variants.$.onHand': -item.quantity,
          'variants.$.reserved': -item.quantity,
          soldCount: item.quantity,
        },
      },
      { returnDocument: 'after', session },
    )

    const variant = updated?.variants.find((entry) => entry._id.toString() === item.variantId)

    await InventoryMovementModel.create(
      [
        {
          productId: item.productId,
          variantId: item.variantId,
          sku: item.sku,
          type: 'STOCK_SOLD',
          quantity: -item.quantity,
          onHandAfter: variant?.onHand ?? 0,
          reservedAfter: variant?.reserved ?? 0,
          reason,
        },
      ],
      { session },
    )
  }
}

/** Puts physical stock back after a failed delivery or return. */
export async function restock(
  items: ReserveItem[],
  session: ClientSession,
  reason: string,
): Promise<void> {
  for (const item of items) {
    const updated = await ProductModel.findOneAndUpdate(
      { _id: item.productId, 'variants._id': item.variantId },
      { $inc: { 'variants.$.onHand': item.quantity, soldCount: -item.quantity } },
      { returnDocument: 'after', session },
    )

    const variant = updated?.variants.find((entry) => entry._id.toString() === item.variantId)

    await InventoryMovementModel.create(
      [
        {
          productId: item.productId,
          variantId: item.variantId,
          sku: item.sku,
          type: 'STOCK_RETURNED',
          quantity: item.quantity,
          onHandAfter: variant?.onHand ?? 0,
          reservedAfter: variant?.reserved ?? 0,
          reason,
        },
      ],
      { session },
    )
  }
}

export async function variantIdFor(
  productId: string,
  variantId: string,
): Promise<Types.ObjectId | null> {
  return Types.ObjectId.isValid(productId) && Types.ObjectId.isValid(variantId)
    ? new Types.ObjectId(variantId)
    : null
}
