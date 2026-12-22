import { describe, expect, it } from 'vitest'
import {
  formatNpr,
  formatNumber,
  fromDateTimeLocal,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusTone,
  toDateTimeLocal,
} from './format'

describe('admin formatting', () => {
  it('formats paisa as Nepalese rupees with two decimals', () => {
    expect(formatNpr(0)).toContain('0.00')
    expect(formatNpr(123_456)).toContain('1,234.56')
    expect(formatNpr(45_000)).toContain('450.00')
  })

  it('groups plain numbers with thousands separators', () => {
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber(1_234_567)).toBe((1_234_567).toLocaleString('en-NP'))
  })

  it('labels known order statuses and falls back to the raw value', () => {
    expect(orderStatusLabel('AWAITING_CONFIRMATION')).toBe('Awaiting confirmation')
    expect(orderStatusLabel('DELIVERY_FAILED')).toBe('Delivery failed')
    expect(orderStatusLabel('UNEXPECTED')).toBe('UNEXPECTED')
  })

  it('maps order and payment outcomes to semantic tones', () => {
    expect(orderStatusTone('DELIVERED')).toContain('text-success')
    expect(orderStatusTone('CANCELLED')).toContain('text-error')
    expect(orderStatusTone('DELIVERY_FAILED')).toContain('text-warning')
    expect(orderStatusTone('SHIPPED')).toContain('text-info')
    expect(orderStatusTone('CONFIRMED')).toContain('harvest-amber')
    expect(paymentStatusTone('COLLECTED')).toBe('success')
    expect(paymentStatusTone('FAILED')).toBe('error')
    expect(paymentStatusTone('PENDING')).toBe('amber')
  })

  it('round-trips a timestamp through the datetime-local control', () => {
    const iso = '2026-02-03T04:05:00.000Z'
    const local = toDateTimeLocal(iso)

    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    expect(fromDateTimeLocal(local)).toBe(iso)
  })

  it('treats empty and invalid datetimes as absent', () => {
    expect(toDateTimeLocal(null)).toBe('')
    expect(toDateTimeLocal('not-a-date')).toBe('')
    expect(fromDateTimeLocal('')).toBeNull()
  })
})
