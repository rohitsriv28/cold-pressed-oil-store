import type { InferSchemaType } from 'mongoose'
import { model, Schema } from 'mongoose'

/**
 * Stored idempotency records make order creation safe to retry after a timeout
 * or double-submit. The response body is replayed verbatim for the same key.
 */
const idempotencySchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    scope: { type: String, required: true, index: true },
    requestHash: { type: String, required: true },
    status: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: () => new Date(), expires: '24h' },
  },
  { versionKey: false },
)

export type IdempotencyRecord = InferSchemaType<typeof idempotencySchema>

export const IdempotencyModel = model('Idempotency', idempotencySchema)
