import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { PROMO_DISCOUNT_TYPES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const promoCodeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, trim: true, maxlength: 300 },
    discountType: { type: String, required: true, enum: PROMO_DISCOUNT_TYPES },
    /** Whole percent for PERCENTAGE, paisa for FIXED. */
    value: { type: Number, required: true, min: 0 },
    minSubtotalMinor: { type: Number, default: 0, min: 0 },
    maxDiscountMinor: { type: Number, min: 0 },
    startsAt: { type: Date, required: true, default: () => new Date() },
    endsAt: { type: Date },
    usageLimit: { type: Number, min: 1 },
    perCustomerLimit: { type: Number, min: 1, default: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

promoCodeSchema.index({ isActive: 1, startsAt: 1, endsAt: 1 })

export type PromoCode = InferSchemaType<typeof promoCodeSchema>
export type PromoCodeDocument = HydratedDocument<PromoCode>

export const PromoCodeModel = model('PromoCode', promoCodeSchema)
