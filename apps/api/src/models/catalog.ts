import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { model, Schema } from 'mongoose'

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 1000 },
    imageUrl: { type: String, trim: true },
    imageAlt: { type: String, trim: true, maxlength: 200 },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 170 },
  },
  { timestamps: true },
)

categorySchema.index({ isActive: 1, displayOrder: 1 })

export type Category = InferSchemaType<typeof categorySchema>
export type CategoryDocument = HydratedDocument<Category>

export const CategoryModel = model('Category', categorySchema)

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    sizeMl: { type: Number, required: true, min: 1 },
    priceMinor: { type: Number, required: true, min: 0 },
    compareAtPriceMinor: { type: Number, min: 0 },
    onHand: { type: Number, required: true, min: 0, default: 0 },
    reserved: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
)

const productImageSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, required: true, trim: true, maxlength: 200 },
    displayOrder: { type: Number, default: 0 },
  },
  { _id: false },
)

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, required: true, trim: true, maxlength: 10_000 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    images: { type: [productImageSchema], default: [] },
    variants: { type: [variantSchema], default: [] },
    badges: { type: [String], default: [] },
    ingredients: { type: String, trim: true, maxlength: 2000 },
    benefits: { type: [String], default: [] },
    usage: { type: String, trim: true, maxlength: 2000 },
    storage: { type: String, trim: true, maxlength: 1000 },
    origin: { type: String, trim: true, maxlength: 200 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    archivedAt: { type: Date },
    /** Denormalised for sorting and filtering; recomputed whenever variants change. */
    priceFromMinor: { type: Number, default: 0, min: 0 },
    availableStock: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 170 },
  },
  { timestamps: true },
)

productSchema.index({ isActive: 1, isFeatured: 1 })
productSchema.index({ isActive: 1, priceFromMinor: 1 })
productSchema.index({ isActive: 1, availableStock: 1 })
productSchema.index({ name: 'text', shortDescription: 'text', description: 'text', badges: 'text' })
productSchema.index({ 'variants.sku': 1 }, { unique: true, sparse: true })

export type Product = InferSchemaType<typeof productSchema>
export type ProductDocument = HydratedDocument<Product>
export type ProductVariant = Product['variants'][number]

export const ProductModel = model<Product>('Product', productSchema)
