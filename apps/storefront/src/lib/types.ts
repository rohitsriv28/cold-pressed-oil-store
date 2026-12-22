import type { PaginationMeta } from '@swarika/shared'

export interface Variant {
  id: string
  sku: string
  label: string
  sizeMl: number
  priceMinor: number
  compareAtPriceMinor: number | null
  available: number
  inStock: boolean
}

export interface Product {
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
  ratingAverage: number
  ratingCount: number
  soldCount: number
  priceFromMinor: number
  availableStock: number
  inStock: boolean
  variants: Variant[]
  seoTitle: string | null
  seoDescription: string | null
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  imageAlt: string | null
}

export interface PublicUser {
  id: string
  phone: string
  fullName: string
  email?: string
  role: 'CUSTOMER' | 'OWNER'
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: string
}

export interface SessionPayload {
  user: PublicUser
  accessToken: string
  expiresIn: number
}

export interface Address {
  id: string
  label: string
  fullName: string
  phone: string
  province: string
  district: string
  city: string
  area: string
  street: string
  landmark: string | null
  isDefault: boolean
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

export interface Order {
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
}

export interface ContentPage {
  slug: string
  title: string
  body: string
  type: string
  seoTitle: string | null
  seoDescription: string | null
  updatedAt: string
}

export interface Faq {
  id: string
  question: string
  answer: string
}

export interface Testimonial {
  id: string
  name: string
  location: string | null
  quote: string
  rating: number | null
}

export interface Announcement {
  id: string
  message: string
  type: string
  placement: string
  linkLabel: string | null
  linkUrl: string | null
}

export interface StoreSettings {
  storeName: string
  tagline: string
  phone: string
  altPhone: string | null
  email: string
  addressLine: string
  mapUrl: string | null
  socials: Record<string, string | undefined>
  supportHours: string
  maxCodMinor: number
  maintenanceMode: boolean
  announcementFallback: string | null
}

export interface Review {
  id: string
  rating: number
  title: string | null
  body: string
  customerName: string
  createdAt: string
}

export interface Page<T> {
  items: T[]
  pagination: PaginationMeta
}

export interface CartLine {
  variantId: string
  productName: string
  productSlug: string
  variantLabel: string
  priceMinor: number
  imageUrl: string | null
  quantity: number
  available: number
}
