import type { PaginationMeta } from '@swarika/shared'

export interface Owner {
  id: string
  phone: string
  fullName: string
  email?: string
  role: 'OWNER' | 'CUSTOMER'
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: string
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  imageAlt: string | null
  displayOrder: number
  isActive: boolean
  seoTitle: string | null
  seoDescription: string | null
  productCount: number
}

export interface AdminVariant {
  id: string
  sku: string
  label: string
  sizeMl: number
  priceMinor: number
  compareAtPriceMinor: number | null
  available: number
  inStock: boolean
  onHand: number
  reserved: number
  isActive: boolean
}

export interface AdminProduct {
  id: string
  name: string
  slug: string
  shortDescription: string
  description: string
  category: { id: string; name: string; slug: string } | null
  images: Array<{ url: string; alt: string }>
  badges: string[]
  benefits: string[]
  ingredients: string | null
  usage: string | null
  storage: string | null
  origin: string | null
  isFeatured: boolean
  isActive: boolean
  archivedAt: string | null
  ratingAverage: number
  ratingCount: number
  soldCount: number
  priceFromMinor: number
  availableStock: number
  inStock: boolean
  variants: AdminVariant[]
  seoTitle: string | null
  seoDescription: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderItem {
  productName: string
  productSlug: string
  variantLabel: string
  sku: string
  imageUrl: string | null
  unitPriceMinor: number
  quantity: number
  lineTotalMinor: number
}

export interface AdminOrder {
  id: string
  orderNumber: string
  status: string
  paymentStatus: string
  paymentMethod: string
  items: OrderItem[]
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryFeeMinor: number
    totalMinor: number
  }
  promoCode: string | null
  address: {
    fullName: string
    phone: string
    province: string
    district: string
    city: string
    area: string
    street: string
    landmark: string | null
  }
  deliveryZoneName: string
  estimatedDeliveryDays: string | null
  customerNote: string | null
  timeline: Array<{ status: string; at: string; note: string | null }>
  invoiceAvailable: boolean
  createdAt: string
  userId: string | null
  customer: { fullName: string; phone: string; email: string | null }
  adminNotes: string | null
  cancelledReason: string | null
  paymentCollectedMinor: number
  paymentCollectedAt: string | null
  invoiceNumber: string | null
  allowedTransitions: string[]
  updatedAt: string
}

export interface OrderListResponse {
  items: AdminOrder[]
  statusCounts: Record<string, number>
}

export interface Customer {
  id: string
  fullName: string
  phone: string
  email: string | null
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: string
  lastLoginAt: string | null
  orderCount: number
  lifetimeValueMinor: number
}

export interface CustomerDetail {
  customer: Owner & {
    lastLoginAt: string | null
    resetByOwnerAt: string | null
    orderCount: number
    lifetimeValueMinor: number
    lastOrderAt: string | null
  }
  addresses: Array<{
    id: string
    label: string
    fullName: string
    phone: string
    district: string
    city: string
    area: string
    street: string
    isDefault: boolean
  }>
  orders: Array<{
    id: string
    orderNumber: string
    status: string
    totalMinor: number
    createdAt: string
  }>
}

export interface Review {
  id: string
  rating: number
  title: string | null
  body: string
  customerName: string
  status: string
  product: { id: string; name: string; slug: string } | null
  createdAt: string
  adminNote: string | null
}

export interface Promotion {
  id: string
  code: string
  description: string | null
  discountType: 'PERCENTAGE' | 'FIXED'
  value: number
  minSubtotalMinor: number
  maxDiscountMinor: number | null
  startsAt: string
  endsAt: string | null
  usageLimit: number | null
  perCustomerLimit: number
  usedCount: number
  isActive: boolean
}

export interface ContentPage {
  id: string
  slug: string
  title: string
  body: string
  type: 'PAGE' | 'POLICY' | 'ABOUT' | 'LEGAL'
  isPublished: boolean
  seoTitle: string | null
  seoDescription: string | null
  updatedAt: string
}

export interface Faq {
  id: string
  question: string
  answer: string
  displayOrder: number
  isPublished: boolean
}

export interface Testimonial {
  id: string
  name: string
  location: string | null
  quote: string
  rating: number | null
  displayOrder: number
  isPublished: boolean
}

export interface Announcement {
  id: string
  message: string
  type: 'INFO' | 'PROMOTION' | 'WARNING'
  placement: 'HEADER' | 'HOMEPAGE' | 'CHECKOUT'
  linkLabel: string | null
  linkUrl: string | null
  startsAt: string | null
  endsAt: string | null
  isActive: boolean
}

export interface DeliveryZone {
  id: string
  name: string
  districts: string[]
  cities: string[]
  feeMinor: number
  freeDeliveryThresholdMinor: number | null
  codEnabled: boolean
  estimatedDays: string
  isActive: boolean
}

export interface BulkEnquiry {
  id: string
  name: string
  phone: string
  email: string | null
  organization: string | null
  productInterest: string | null
  estimatedQuantity: string | null
  message: string
  status: 'NEW' | 'CONTACTED' | 'QUOTED' | 'CONVERTED' | 'CLOSED'
  adminNotes: string | null
  createdAt: string
}

export interface ContactMessage {
  id: string
  name: string
  phone: string
  email: string | null
  subject: string
  message: string
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED'
  adminNotes: string | null
  createdAt: string
}

export interface AuditLog {
  id: string
  actorName: string | null
  action: string
  entityType: string
  entityId: string | null
  summary: string | null
  createdAt: string
}

export interface StoreSettings {
  _id?: string
  storeName: string
  tagline: string
  phone: string
  altPhone: string | null
  email: string
  addressLine: string
  mapUrl: string | null
  socials: Record<string, string | undefined>
  maxCodMinor: number
  lowStockThreshold: number
  invoicePrefix: string
  supportHours: string
  announcementFallback: string | null
  maintenanceMode: boolean
}

export interface Overview {
  today: { orders: number; revenueMinor: number }
  last30Days: { orders: number; revenueMinor: number; averageOrderMinor: number }
  pendingOrders: number
  pendingReviews: number
  lowStockProducts: number
  newCustomers: number
  lowStockThreshold: number
}

export interface SalesAnalytics {
  daily: Array<{ date: string; orders: number; revenueMinor: number; units: number }>
  monthly: Array<{ month: string; orders: number; revenueMinor: number; units: number }>
  timeZone: string
  locale: string
}

export interface ProductAnalytics {
  productId: string
  name: string
  slug: string
  units: number
  revenueMinor: number
  orders: number
}

export interface GeographyAnalytics {
  districts: Array<{ district: string; orders: number; revenueMinor: number }>
  zones: Array<{ zone: string; orders: number; revenueMinor: number }>
}

export interface CustomerAnalytics {
  totalCustomers: number
  activeCustomers: number
  repeatCustomers: number
  repeatRate: number
  topCustomers: Array<{ name: string; phone: string; orders: number; revenueMinor: number }>
}

export interface InventoryRow {
  productId: string
  productName: string
  variantId: string
  sku: string
  label: string
  onHand: number
  reserved: number
  available: number
  lowStock: boolean
  updatedAt: string
}

export interface InventoryResponse {
  items: InventoryRow[]
  lowStockThreshold: number
}

export interface InventoryMovement {
  id: string
  type: string
  quantity: number
  onHandAfter: number
  reservedAfter: number
  reason: string | null
  createdAt: string
}

export interface Page<T> {
  items: T[]
  pagination: PaginationMeta
}
