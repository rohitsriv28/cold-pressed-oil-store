import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { INVENTORY_MOVEMENT_TYPES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

/**
 * Append-only stock ledger. Every movement explains a change to a variant's
 * physical or reserved quantity, so the numbers can always be reconciled.
 */
const inventoryMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    sku: { type: String, required: true, trim: true },
    type: { type: String, required: true, enum: INVENTORY_MOVEMENT_TYPES },
    quantity: { type: Number, required: true },
    onHandAfter: { type: Number, required: true, min: 0 },
    reservedAfter: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, maxlength: 300 },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

inventoryMovementSchema.index({ variantId: 1, createdAt: -1 })
inventoryMovementSchema.index({ createdAt: -1 })

export type InventoryMovement = InferSchemaType<typeof inventoryMovementSchema>
export type InventoryMovementDocument = HydratedDocument<InventoryMovement>

export const InventoryMovementModel = model('InventoryMovement', inventoryMovementSchema)
