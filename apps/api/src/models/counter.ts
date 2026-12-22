import type { ClientSession } from 'mongoose'
import { model, Schema } from 'mongoose'

const counterSchema = new Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
)

export const CounterModel = model('Counter', counterSchema)

/** Atomically increments and returns the next sequence for a key. */
export async function nextSequence(key: string, session?: ClientSession): Promise<number> {
  const counter = await CounterModel.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, session },
  )

  return counter?.seq ?? 1
}
