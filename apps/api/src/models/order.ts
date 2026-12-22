import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    productName: { type: String, required: true },
    productSlug: { type: String, required: true },
    variantLabel: { type: String, required: true },
    sku: { type: String, required: true },
    imageUrl: { type: String },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const customerSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    email: { type: String },
  },
  { _id: false },
)

const totalsSchema = new Schema(
  {
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, required: true, min: 0, default: 0 },
    deliveryFeeMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const orderAddressSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    province: { type: String, required: true },
    district: { type: String, required: true },
    city: { type: String, required: true },
    area: { type: String, required: true },
    street: { type: String, required: true },
    landmark: { type: String },
  },
  { _id: false },
)

const timelineEntrySchema = new Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, required: true, default: () => new Date() },
    note: { type: String, trim: true, maxlength: 500 },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
)

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customer: { type: customerSchema, required: true },
    items: { type: [orderItemSchema], required: true },
    totals: { type: totalsSchema, required: true },
    promoCode: { type: String, uppercase: true },
    address: { type: orderAddressSchema, required: true },
    deliveryZoneId: { type: Schema.Types.ObjectId, ref: 'DeliveryZone', required: true },
    deliveryZoneName: { type: String, required: true },
    estimatedDeliveryDays: { type: String },
    status: {
      type: String,
      required: true,
      enum: ORDER_STATUSES,
      default: 'PLACED',
      index: true,
    },
    paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS, default: 'COD' },
    paymentStatus: {
      type: String,
      required: true,
      enum: PAYMENT_STATUSES,
      default: 'PENDING_COLLECTION',
      index: true,
    },
    paymentCollectedMinor: { type: Number, default: 0, min: 0 },
    paymentCollectedAt: { type: Date },
    customerNote: { type: String, trim: true, maxlength: 500 },
    adminNotes: { type: String, trim: true, maxlength: 2000 },
    timeline: { type: [timelineEntrySchema], default: [] },
    invoiceNumber: { type: String },
    invoiceGeneratedAt: { type: Date },
    cancelledReason: { type: String, trim: true, maxlength: 500 },
    idempotencyKey: { type: String },
  },
  { timestamps: true },
)

orderSchema.index({ createdAt: -1 })
orderSchema.index({ status: 1, createdAt: -1 })
orderSchema.index({ userId: 1, createdAt: -1 })
orderSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true })

export type Order = InferSchemaType<typeof orderSchema> & { createdAt: Date; updatedAt: Date }
export type OrderDocument = HydratedDocument<Order>

export const OrderModel = model<Order>('Order', orderSchema)
