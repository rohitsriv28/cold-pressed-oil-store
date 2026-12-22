import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { REVIEW_STATUSES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const reviewSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: Object.values(REVIEW_STATUSES),
      default: 'PENDING',
      required: true,
    },
    adminNote: { type: String, trim: true, maxlength: 500 },
    moderatedAt: { type: Date },
    moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

/** One review per customer per product; edits replace the pending row. */
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true })
reviewSchema.index({ status: 1, createdAt: -1 })

export type Review = InferSchemaType<typeof reviewSchema> & { createdAt: Date; updatedAt: Date }
export type ReviewDocument = HydratedDocument<Review>

export const ReviewModel = model<Review>('Review', reviewSchema)
