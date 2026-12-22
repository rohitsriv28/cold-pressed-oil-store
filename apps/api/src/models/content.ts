import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { ANNOUNCEMENT_PLACEMENTS, ANNOUNCEMENT_TYPES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const contentPageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    /** Plain text with blank-line paragraphs; rendered without HTML injection. */
    body: { type: String, required: true, maxlength: 50_000 },
    type: {
      type: String,
      enum: ['PAGE', 'POLICY', 'ABOUT', 'LEGAL'],
      default: 'PAGE',
      required: true,
    },
    isPublished: { type: Boolean, default: true },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 170 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

contentPageSchema.index({ type: 1, isPublished: 1 })

export type ContentPage = InferSchemaType<typeof contentPageSchema>
export type ContentPageDocument = HydratedDocument<ContentPage>

export const ContentPageModel = model('ContentPage', contentPageSchema)

const faqSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 300 },
    answer: { type: String, required: true, trim: true, maxlength: 5000 },
    displayOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true },
)

faqSchema.index({ isPublished: 1, displayOrder: 1 })

export type Faq = InferSchemaType<typeof faqSchema>
export type FaqDocument = HydratedDocument<Faq>

export const FaqModel = model('Faq', faqSchema)

const testimonialSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, trim: true, maxlength: 120 },
    quote: { type: String, required: true, trim: true, maxlength: 1000 },
    rating: { type: Number, min: 1, max: 5 },
    displayOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true },
)

testimonialSchema.index({ isPublished: 1, displayOrder: 1 })

export type Testimonial = InferSchemaType<typeof testimonialSchema>
export type TestimonialDocument = HydratedDocument<Testimonial>

export const TestimonialModel = model('Testimonial', testimonialSchema)

const announcementSchema = new Schema(
  {
    message: { type: String, required: true, trim: true, maxlength: 300 },
    type: { type: String, required: true, enum: ANNOUNCEMENT_TYPES, default: 'INFO' },
    placement: {
      type: String,
      required: true,
      enum: ANNOUNCEMENT_PLACEMENTS,
      default: 'HEADER',
    },
    linkLabel: { type: String, trim: true, maxlength: 60 },
    linkUrl: { type: String, trim: true, maxlength: 300 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

announcementSchema.index({ isActive: 1, placement: 1 })

export type Announcement = InferSchemaType<typeof announcementSchema>
export type AnnouncementDocument = HydratedDocument<Announcement>

export const AnnouncementModel = model('Announcement', announcementSchema)
