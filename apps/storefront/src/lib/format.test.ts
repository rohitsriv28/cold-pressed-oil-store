import { describe, expect, it } from 'vitest'
import { formatNpr, orderStatusLabel, orderStatusTone } from './format'

describe('storefront formatting', () => {
  it('formats paisa as Nepalese rupees with two decimals', () => {
    expect(formatNpr(0)).toContain('0.00')
    expect(formatNpr(123_456)).toContain('1,234.56')
  })

  it('labels known order statuses and falls back to the raw value', () => {
    expect(orderStatusLabel('AWAITING_CONFIRMATION')).toBe('Awaiting confirmation')
    expect(orderStatusLabel('DELIVERY_FAILED')).toBe('Delivery failed')
    expect(orderStatusLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW')
  })

  it('maps delivery outcomes to semantic tones', () => {
    expect(orderStatusTone('DELIVERED')).toContain('text-success')
    expect(orderStatusTone('CANCELLED')).toContain('text-error')
    expect(orderStatusTone('DELIVERY_FAILED')).toContain('text-warning')
    expect(orderStatusTone('SHIPPED')).toContain('text-info')
  })
})
