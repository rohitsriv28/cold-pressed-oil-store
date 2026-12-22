import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { model, Schema } from 'mongoose'

/**
 * Privacy-conscious product analytics. No third-party scripts, no cookies
 * beyond a random per-browser identifier supplied by the storefront.
 */
const analyticsEventSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['PRODUCT_VIEW', 'SEARCH', 'ADD_TO_CART', 'CHECKOUT_STARTED', 'PURCHASE'],
      index: true,
    },
    sessionId: { type: String, required: true, trim: true, maxlength: 80, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    searchTerm: { type: String, trim: true, maxlength: 120 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

analyticsEventSchema.index({ createdAt: -1 })
analyticsEventSchema.index({ type: 1, createdAt: -1 })

export type AnalyticsEvent = InferSchemaType<typeof analyticsEventSchema> & { createdAt: Date }
export type AnalyticsEventDocument = HydratedDocument<AnalyticsEvent>

export const AnalyticsEventModel = model<AnalyticsEvent>('AnalyticsEvent', analyticsEventSchema)
