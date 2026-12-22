import { createHash } from 'node:crypto'
import type { OrderDocument } from '../models/order.ts'
import type { ReserveItem } from './inventory.service.ts'
import type { OrderStatus } from '@swarika/shared'
import type { ClientSession } from 'mongoose'
import {
  businessDateKey,
  CUSTOMER_CANCELLABLE_ORDER_STATUSES,
  normalizeNepalPhone,
  resolveDeliveryZone,
} from '@swarika/shared'
import { Types } from 'mongoose'
import { AppError } from '../http/errors.ts'
import { ProductModel } from '../models/catalog.ts'
import { nextSequence } from '../models/counter.ts'
import { DeliveryZoneModel } from '../models/delivery.ts'
import { OrderModel } from '../models/order.ts'
import { PromoCodeModel } from '../models/promotion.ts'
import { getSettings } from '../models/settings.ts'
import { consumeStock, releaseStock, reserveStock, restock } from './inventory.service.ts'
import { validatePromo } from './promotion.service.ts'

export interface CheckoutAddress {
  fullName: string
  phone: string
  email?: string
  province: string
  district: string
  city: string
  area: string
  street: string
  landmark?: string
}

export interface CheckoutInput {
  items: Array<{ variantId: string; quantity: number }>
  address: CheckoutAddress
  promoCode?: string
  customerNote?: string
}

export interface CheckoutContext {
  userId?: string
  idempotencyKey?: string
}

async function nextOrderNumber(session: ClientSession): Promise<string> {
  const day = businessDateKey(new Date()).replace(/-/g, '')
  const seq = await nextSequence(`order-${day}`, session)

  return `SW-${day}-${String(seq).padStart(4, '0')}`
}

interface PricedItem {
  productId: string
  variantId: string
  productName: string
  productSlug: string
  variantLabel: string
  sku: string
  imageUrl?: string
  unitPriceMinor: number
  quantity: number
  lineTotalMinor: number
}

/** Re-prices every cart line from the database; client prices are never trusted. */
async function priceItems(
  items: CheckoutInput['items'],
): Promise<{ priced: PricedItem[]; subtotalMinor: number }> {
  const merged = new Map<string, number>()

  for (const item of items) {
    merged.set(item.variantId, (merged.get(item.variantId) ?? 0) + item.quantity)
  }

  if (merged.size === 0) {
    throw AppError.badRequest('Your cart is empty.')
  }

  if (merged.size > 50) {
    throw AppError.badRequest('An order can contain at most 50 different items.')
  }

  const priced: PricedItem[] = []

  for (const [variantId, quantity] of merged) {
    if (quantity < 1 || quantity > 20) {
      throw AppError.badRequest('Each item quantity must be between 1 and 20.')
    }

    const product = await ProductModel.findOne({
      'variants._id': variantId,
      isActive: true,
    }).lean()

    if (product === null) {
      throw AppError.outOfStock('One or more items are no longer available.')
    }

    const variant = product.variants.find((entry) => entry._id.toString() === variantId)

    if (variant === undefined || !variant.isActive) {
      throw AppError.outOfStock('One or more items are no longer available.')
    }

    if (variant.onHand - variant.reserved < quantity) {
      throw AppError.outOfStock(
        `${product.name} (${variant.label}) is not available in the requested quantity.`,
      )
    }

    const firstImage = [...product.images].sort(
      (left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0),
    )[0]

    priced.push({
      productId: product._id.toString(),
      variantId: variant._id.toString(),
      productName: product.name,
      productSlug: product.slug,
      variantLabel: variant.label,
      sku: variant.sku,
      imageUrl: firstImage?.url,
      unitPriceMinor: variant.priceMinor,
      quantity,
      lineTotalMinor: variant.priceMinor * quantity,
    })
  }

  const subtotalMinor = priced.reduce((total, item) => total + item.lineTotalMinor, 0)

  return { priced, subtotalMinor }
}

export async function placeOrder(
  input: CheckoutInput,
  context: CheckoutContext,
): Promise<OrderDocument> {
  const { priced, subtotalMinor } = await priceItems(input.items)
  const settings = await getSettings()

  if (subtotalMinor > settings.maxCodMinor) {
    throw AppError.badRequest(
      `Cash on delivery is limited to NPR ${(settings.maxCodMinor / 100).toFixed(2)} per order. Please contact us for larger orders.`,
      { items: ['Order value exceeds the cash-on-delivery limit.'] },
    )
  }

  const district = input.address.district.trim().toLowerCase()
  const zones = await DeliveryZoneModel.find({
    isActive: true,
    districts: {
      $elemMatch: { $regex: `^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    },
  })
    .sort({ feeMinor: 1, name: 1 })
    .lean()
  const zone = resolveDeliveryZone(zones, input.address.district, input.address.city)

  if (zone === null) {
    throw AppError.notServiceable('We do not deliver to this district or city yet.')
  }

  if (!zone.codEnabled) {
    throw AppError.badRequest('Cash on delivery is not available for this district.')
  }

  const promo =
    input.promoCode === undefined || input.promoCode.trim() === ''
      ? undefined
      : await validatePromo(input.promoCode, subtotalMinor, context.userId)

  const discountMinor = promo?.discountMinor ?? 0
  const discountedSubtotal = subtotalMinor - discountMinor
  const deliveryFeeMinor =
    zone.freeDeliveryThresholdMinor !== null &&
    zone.freeDeliveryThresholdMinor !== undefined &&
    discountedSubtotal >= zone.freeDeliveryThresholdMinor
      ? 0
      : zone.feeMinor
  const totalMinor = discountedSubtotal + deliveryFeeMinor

  const session = await OrderModel.startSession()
  let order: OrderDocument | undefined

  try {
    await session.withTransaction(async () => {
      const orderNumber = await nextOrderNumber(session)
      const reserveItems: ReserveItem[] = priced.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        sku: item.sku,
        quantity: item.quantity,
      }))

      await reserveStock(reserveItems, session)

      if (promo !== undefined) {
        const updated = await PromoCodeModel.findOneAndUpdate(
          {
            code: promo.code,
            isActive: true,
            $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
          },
          { $inc: { usedCount: 1 } },
          { returnDocument: 'after', session },
        )

        if (updated === null) {
          throw AppError.badRequest('This promo code is no longer available.', {
            code: ['This promo code is no longer available.'],
          })
        }
      }

      const created = await OrderModel.create(
        [
          {
            orderNumber,
            userId: context.userId,
            customer: {
              fullName: input.address.fullName,
              phone: normalizeNepalPhone(input.address.phone),
              email: input.address.email,
            },
            items: priced.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              productName: item.productName,
              productSlug: item.productSlug,
              variantLabel: item.variantLabel,
              sku: item.sku,
              imageUrl: item.imageUrl,
              unitPriceMinor: item.unitPriceMinor,
              quantity: item.quantity,
              lineTotalMinor: item.lineTotalMinor,
            })),
            totals: {
              subtotalMinor,
              discountMinor,
              deliveryFeeMinor,
              totalMinor,
            },
            promoCode: promo?.code,
            address: {
              ...input.address,
              phone: normalizeNepalPhone(input.address.phone),
            },
            deliveryZoneId: zone._id,
            deliveryZoneName: zone.name,
            estimatedDeliveryDays: zone.estimatedDays,
            status: 'PLACED',
            paymentMethod: 'COD',
            paymentStatus: 'PENDING_COLLECTION',
            customerNote: input.customerNote,
            idempotencyKey: context.idempotencyKey,
            timeline: [{ status: 'PLACED', at: new Date(), note: 'Order placed' }],
          },
        ],
        { session },
      )

      order = created[0]
    })
  } finally {
    await session.endSession()
  }

  if (order === undefined) {
    throw AppError.unavailable('The order could not be created. Please try again.')
  }

  return order
}

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'DELIVERY_FAILED', 'RETURNED'],
  DELIVERY_FAILED: ['RETURNED', 'SHIPPED'],
  DELIVERED: [],
  CANCELLED: [],
  RETURNED: [],
}

export function allowedTransitions(status: OrderStatus): OrderStatus[] {
  return TRANSITIONS[status]
}

function itemsOf(order: OrderDocument): ReserveItem[] {
  return order.items.map((item) => ({
    productId: item.productId.toString(),
    variantId: item.variantId.toString(),
    sku: item.sku,
    quantity: item.quantity,
  }))
}

export async function changeOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  actorId: string | undefined,
  note?: string,
): Promise<OrderDocument> {
  const session = await OrderModel.startSession()
  let updatedOrder: OrderDocument | undefined

  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(session)

      if (order === null) {
        throw AppError.notFound('Order not found.')
      }

      const current = order.status as OrderStatus

      if (!TRANSITIONS[current].includes(nextStatus)) {
        throw AppError.badRequest(`An order cannot move from ${current} to ${nextStatus}.`)
      }

      const items = itemsOf(order)

      if (nextStatus === 'SHIPPED') {
        await consumeStock(items, session, `Order ${order.orderNumber} shipped`)
      } else if (nextStatus === 'CANCELLED') {
        await releaseStock(items, session, `Order ${order.orderNumber} cancelled`)
      } else if (nextStatus === 'DELIVERY_FAILED' || nextStatus === 'RETURNED') {
        if (current === 'SHIPPED') {
          await restock(items, session, `Order ${order.orderNumber} ${nextStatus.toLowerCase()}`)
        }
      }

      order.status = nextStatus
      order.timeline.push({
        status: nextStatus,
        at: new Date(),
        note,
        ...(actorId === undefined ? {} : { actorId: new Types.ObjectId(actorId) }),
      })
      await order.save({ session })

      updatedOrder = order
    })
  } finally {
    await session.endSession()
  }

  if (updatedOrder === undefined) {
    throw AppError.unavailable('The order status could not be updated.')
  }

  return updatedOrder
}

export async function cancelOrder(
  orderId: string,
  actorId: string | undefined,
  reason: string,
): Promise<OrderDocument> {
  const order = await OrderModel.findById(orderId)

  if (order === null) {
    throw AppError.notFound('Order not found.')
  }

  if (!CUSTOMER_CANCELLABLE_ORDER_STATUSES.includes(order.status as OrderStatus)) {
    throw AppError.badRequest('This order can no longer be cancelled online. Please contact us.')
  }

  order.cancelledReason = reason

  return changeOrderStatus(orderId, 'CANCELLED', actorId, reason)
}

export async function collectPayment(
  orderId: string,
  amountMinor: number,
  actorId: string,
  note?: string,
): Promise<OrderDocument> {
  const order = await OrderModel.findById(orderId)

  if (order === null) {
    throw AppError.notFound('Order not found.')
  }

  if (order.paymentStatus === 'COLLECTED') {
    throw AppError.conflict('Payment has already been recorded for this order.')
  }

  if (amountMinor <= 0) {
    throw AppError.badRequest('Enter the amount collected.')
  }

  const collected = Math.min(order.paymentCollectedMinor + amountMinor, order.totals.totalMinor)

  order.paymentCollectedMinor = collected
  order.paymentCollectedAt = new Date()
  order.paymentStatus = collected >= order.totals.totalMinor ? 'COLLECTED' : 'PENDING_COLLECTION'

  if (order.status === 'DELIVERED' && order.paymentStatus === 'COLLECTED') {
    order.timeline.push({
      status: 'DELIVERED',
      at: new Date(),
      note: note ?? `Cash collected: NPR ${(collected / 100).toFixed(2)}`,
      actorId: new Types.ObjectId(actorId),
    })
  }

  await order.save()

  return order
}

export interface PublicOrder {
  id: string
  orderNumber: string
  status: OrderStatus
  paymentStatus: string
  paymentMethod: string
  items: Array<{
    productName: string
    productSlug: string
    variantLabel: string
    sku: string
    imageUrl: string | null
    unitPriceMinor: number
    quantity: number
    lineTotalMinor: number
  }>
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryFeeMinor: number
    totalMinor: number
  }
  promoCode: string | null
  address: {
    fullName: string
    phone: string
    province: string
    district: string
    city: string
    area: string
    street: string
    landmark: string | null
  }
  deliveryZoneName: string
  estimatedDeliveryDays: string | null
  customerNote: string | null
  timeline: Array<{ status: string; at: string; note: string | null }>
  invoiceAvailable: boolean
  createdAt: string
}

export function serializeOrder(order: OrderDocument): PublicOrder {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status as OrderStatus,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    items: order.items.map((item) => ({
      productName: item.productName,
      productSlug: item.productSlug,
      variantLabel: item.variantLabel,
      sku: item.sku,
      imageUrl: item.imageUrl ?? null,
      unitPriceMinor: item.unitPriceMinor,
      quantity: item.quantity,
      lineTotalMinor: item.lineTotalMinor,
    })),
    totals: {
      subtotalMinor: order.totals.subtotalMinor,
      discountMinor: order.totals.discountMinor,
      deliveryFeeMinor: order.totals.deliveryFeeMinor,
      totalMinor: order.totals.totalMinor,
    },
    promoCode: order.promoCode ?? null,
    address: {
      fullName: order.address.fullName,
      phone: order.address.phone,
      province: order.address.province,
      district: order.address.district,
      city: order.address.city,
      area: order.address.area,
      street: order.address.street,
      landmark: order.address.landmark ?? null,
    },
    deliveryZoneName: order.deliveryZoneName,
    estimatedDeliveryDays: order.estimatedDeliveryDays ?? null,
    customerNote: order.customerNote ?? null,
    timeline: order.timeline.map((entry) => ({
      status: entry.status,
      at: entry.at.toISOString(),
      note: entry.note ?? null,
    })),
    invoiceAvailable: ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED'].includes(
      order.status,
    ),
    createdAt: order.createdAt.toISOString(),
  }
}

export function serializeAdminOrder(order: OrderDocument): Record<string, unknown> {
  return {
    ...serializeOrder(order),
    userId: order.userId?.toString() ?? null,
    customer: {
      fullName: order.customer.fullName,
      phone: order.customer.phone,
      email: order.customer.email ?? null,
    },
    adminNotes: order.adminNotes ?? null,
    cancelledReason: order.cancelledReason ?? null,
    paymentCollectedMinor: order.paymentCollectedMinor,
    paymentCollectedAt: order.paymentCollectedAt?.toISOString() ?? null,
    invoiceNumber: order.invoiceNumber ?? null,
    allowedTransitions: allowedTransitions(order.status as OrderStatus),
    updatedAt: order.updatedAt.toISOString(),
  }
}

export function hashRequest(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}
