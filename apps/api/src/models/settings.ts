import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { model, Schema } from 'mongoose'

/** Single settings document keyed `store`; absent settings fall back to code defaults. */
const settingsSchema = new Schema(
  {
    _id: { type: String, default: 'store' },
    storeName: { type: String, required: true, default: 'Swarika' },
    tagline: { type: String, default: 'Pure cold-pressed oils, bottled in Nepal.' },
    phone: { type: String, required: true, default: '+9770000000000' },
    altPhone: { type: String },
    email: { type: String, default: 'hello@example.com' },
    addressLine: { type: String, required: true, default: 'Townhall, Birgunj, Madhesh, Nepal' },
    mapUrl: { type: String },
    socials: {
      facebook: { type: String },
      instagram: { type: String },
      tiktok: { type: String },
      youtube: { type: String },
    },
    maxCodMinor: { type: Number, default: 1_000_000, min: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    invoicePrefix: { type: String, default: 'SW', uppercase: true, maxlength: 8 },
    supportHours: { type: String, default: 'Sunday to Saturday, 09:00-18:00' },
    announcementFallback: { type: String, maxlength: 300 },
    maintenanceMode: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, _id: false },
)

export type StoreSettings = InferSchemaType<typeof settingsSchema>
export type StoreSettingsDocument = HydratedDocument<StoreSettings>

export const SettingsModel = model('Settings', settingsSchema)

const DEFAULT_SETTINGS = {
  storeName: 'Swarika',
  tagline: 'Pure cold-pressed oils, bottled in Nepal.',
  phone: '+9770000000000',
  email: 'hello@example.com',
  addressLine: 'Townhall, Birgunj, Madhesh, Nepal',
  maxCodMinor: 1_000_000,
  lowStockThreshold: 10,
  invoicePrefix: 'SW',
  supportHours: 'Sunday to Saturday, 09:00-18:00',
  maintenanceMode: false,
} as const

/** Returns the settings document, creating defaults on first use. */
export async function getSettings(): Promise<StoreSettings> {
  const existing = await SettingsModel.findById('store').lean()

  if (existing !== null) {
    return existing
  }

  const created = await SettingsModel.findByIdAndUpdate(
    'store',
    { $setOnInsert: DEFAULT_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  ).lean()

  return created ?? { ...DEFAULT_SETTINGS }
}

export { DEFAULT_SETTINGS }
