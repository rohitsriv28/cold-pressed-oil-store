import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { model, Schema } from 'mongoose'

const deliveryZoneSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    districts: { type: [String], required: true, default: [] },
    cities: { type: [String], required: true, default: [] },
    feeMinor: { type: Number, required: true, min: 0 },
    freeDeliveryThresholdMinor: { type: Number, min: 0 },
    codEnabled: { type: Boolean, default: true },
    estimatedDays: { type: String, trim: true, maxlength: 60, default: '1-3' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

deliveryZoneSchema.index({ isActive: 1 })
deliveryZoneSchema.index({ districts: 1 })
deliveryZoneSchema.index({ cities: 1 })

export type DeliveryZone = InferSchemaType<typeof deliveryZoneSchema>
export type DeliveryZoneDocument = HydratedDocument<DeliveryZone>

export const DeliveryZoneModel = model('DeliveryZone', deliveryZoneSchema)
