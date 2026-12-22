import type { Currency } from '@swarika/shared'
import { formatBusinessDate, formatBusinessDateTime } from '@swarika/shared'

export function formatNpr(minor: number): string {
  return new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency: 'NPR' as Currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-NP').format(value)
}

export { formatBusinessDate, formatBusinessDateTime }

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
      return 'bg-warning/10 text-warning border-warning/20'
    case 'SHIPPED':
      return 'bg-info/10 text-info border-info/20'
    default:
      return 'bg-harvest-amber/10 text-warning border-harvest-amber/20'
  }
}

export function paymentStatusTone(status: string): 'success' | 'error' | 'amber' {
  switch (status) {
    case 'COLLECTED':
      return 'success'
    case 'FAILED':
    case 'REFUNDED':
      return 'error'
    default:
      return 'amber'
  }
}

export function toDateTimeLocal(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16)
}

export function fromDateTimeLocal(value: string): string | null {
  if (value.length === 0) {
    return null
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
