import type { Currency } from '@swarika/shared'
import { formatBusinessDate, formatBusinessDateTime, money } from '@swarika/shared'

export function formatNpr(minor: number): string {
  return new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR' as Currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100)
}

export { formatBusinessDate, formatBusinessDateTime, money }

export const ORDER_STATUS_LABELS: Record<string, string> = {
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

export function orderStatusLabel(status: string): string {
  return ORDER_STATUS_LABELS[status] ?? status
}

export function orderStatusTone(status: string): string {
  switch (status) {
    case 'DELIVERED':
      return 'bg-success/10 text-success border-success/20'
    case 'CANCELLED':
    case 'RETURNED':
      return 'bg-error/10 text-error border-error/20'
    case 'DELIVERY_FAILED':
    case 'AWAITING_CONFIRMATION':
      return 'bg-warning/10 text-warning border-warning/20'
    case 'SHIPPED':
      return 'bg-info/10 text-info border-info/20'
    default:
      return 'bg-paper-deep text-charcoal-ink border-soft-border'
  }
}
