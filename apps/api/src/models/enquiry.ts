import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { BULK_ENQUIRY_STATUSES, CONTACT_MESSAGE_STATUSES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const bulkEnquirySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    organization: { type: String, trim: true, maxlength: 160 },
    productInterest: { type: String, trim: true, maxlength: 200 },
    estimatedQuantity: { type: String, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: BULK_ENQUIRY_STATUSES, default: 'NEW', index: true },
    adminNotes: { type: String, trim: true, maxlength: 2000 },
  },
  { timestamps: true },
)

bulkEnquirySchema.index({ createdAt: -1 })

export type BulkEnquiry = InferSchemaType<typeof bulkEnquirySchema>
export type BulkEnquiryDocument = HydratedDocument<BulkEnquiry>

export const BulkEnquiryModel = model('BulkEnquiry', bulkEnquirySchema)

const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: CONTACT_MESSAGE_STATUSES, default: 'NEW', index: true },
    adminNotes: { type: String, trim: true, maxlength: 2000 },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

contactMessageSchema.index({ createdAt: -1 })

export type ContactMessage = InferSchemaType<typeof contactMessageSchema>
export type ContactMessageDocument = HydratedDocument<ContactMessage>

export const ContactMessageModel = model('ContactMessage', contactMessageSchema)
