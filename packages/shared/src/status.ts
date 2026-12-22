/**
 * Canonical status vocabularies. Const objects and unions replace TypeScript
 * enums because the API runs TypeScript with type stripping (erasable syntax
 * only), and because these values cross the API boundary.
 */

export const USER_ROLES = {
  CUSTOMER: 'CUSTOMER',
  OWNER: 'OWNER',
} as const
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]

export const USER_STATUSES = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const
export type UserStatus = (typeof USER_STATUSES)[keyof typeof USER_STATUSES]

export const ORDER_STATUSES = [
  'PLACED',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'DELIVERY_FAILED',
  'RETURNED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: 'Placed',
  AWAITING_CONFIRMATION: 'Awaiting confirmation',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNED: 'Returned',
}

/** Statuses that released the reserved stock and ended the order. */
export const CLOSED_ORDER_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'CANCELLED', 'RETURNED']

/** Statuses in which a customer may still cancel. Dispatch ends the window. */
export const CUSTOMER_CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PLACED',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
]

export const PAYMENT_STATUSES = [
  'PENDING_COLLECTION',
  'COLLECTED',
  'NOT_COLLECTED',
  'REFUND_PENDING',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const PAYMENT_METHODS = ['COD'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const PROMO_DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED'] as const
export type PromoDiscountType = (typeof PROMO_DISCOUNT_TYPES)[number]

export const INVENTORY_MOVEMENT_TYPES = [
  'STOCK_RECEIVED',
  'STOCK_RESERVED',
  'STOCK_RELEASED',
  'STOCK_SOLD',
  'STOCK_RETURNED',
  'STOCK_ADJUSTED',
  'WASTE',
] as const
export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number]

export const BULK_ENQUIRY_STATUSES = ['NEW', 'CONTACTED', 'QUOTED', 'CONVERTED', 'CLOSED'] as const
export type BulkEnquiryStatus = (typeof BULK_ENQUIRY_STATUSES)[number]

export const CONTACT_MESSAGE_STATUSES = ['NEW', 'IN_PROGRESS', 'RESOLVED'] as const
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number]

export const ANNOUNCEMENT_TYPES = ['INFO', 'PROMOTION', 'WARNING'] as const
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number]

export const ANNOUNCEMENT_PLACEMENTS = ['HEADER', 'HOMEPAGE', 'CHECKOUT'] as const
export type AnnouncementPlacement = (typeof ANNOUNCEMENT_PLACEMENTS)[number]

export const AUDIT_ACTIONS = [
  'USER_SUSPENDED',
  'USER_REACTIVATED',
  'PASSWORD_RESET',
  'PRODUCT_CREATED',
  'PRODUCT_UPDATED',
  'PRODUCT_ARCHIVED',
  'VARIANT_CREATED',
  'VARIANT_UPDATED',
  'INVENTORY_ADJUSTED',
  'ORDER_STATUS_CHANGED',
  'ORDER_CANCELLED',
  'COD_COLLECTED',
  'REVIEW_MODERATED',
  'PROMO_CREATED',
  'PROMO_UPDATED',
  'CONTENT_UPDATED',
  'SETTINGS_UPDATED',
  'DELIVERY_ZONE_UPDATED',
] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]
