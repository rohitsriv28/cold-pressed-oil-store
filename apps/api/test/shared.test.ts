import {
  addMoney,
  buildPaginationMeta,
  formatMoney,
  maskPhone,
  money,
  normalizeNepalPhone,
  percentageOf,
  toPagination,
} from '@swarika/shared'
import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config/env.ts'

describe('shared money helpers', () => {
  it('adds paisa without floating-point drift', () => {
    expect(addMoney(money(1999), money(1)).amountMinor).toBe(2000)
  })

  it('applies whole percentages and rounds to the nearest paisa', () => {
    expect(percentageOf(money(999), 10).amountMinor).toBe(100)
  })

  it('formats NPR amounts for display', () => {
    expect(formatMoney(money(123_45), 'en-NP')).toContain('123.45')
  })
})

describe('shared phone helpers', () => {
  it('normalises Nepali mobile numbers to +977', () => {
    expect(normalizeNepalPhone('9812345678')).toBe('+9779812345678')
    expect(normalizeNepalPhone('+977 981-234-5678')).toBe('+9779812345678')
  })

  it('masks the middle digits', () => {
    expect(maskPhone('9812345678')).toBe('+97798******78')
  })
})

describe('shared pagination helpers', () => {
  it('builds pagination metadata', () => {
    expect(buildPaginationMeta({ page: 2, limit: 20, total: 45 })).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    })
  })

  it('converts query values to skip/limit', () => {
    expect(toPagination({ page: 3, limit: 10 })).toEqual({ page: 3, limit: 10, skip: 20 })
  })
})

describe('environment configuration', () => {
  it('fails fast when MONGODB_URI is missing', () => {
    expect(() => loadConfig({})).toThrow(/MONGODB_URI/)
  })

  it('applies safe development defaults', () => {
    const config = loadConfig({
      MONGODB_URI: 'mongodb://127.0.0.1:27017/swarika-test',
      JWT_SECRET: 'test-secret-that-is-longer-than-thirty-two-characters',
    })

    expect(config.environment).toBe('development')
    expect(config.port).toBe(4000)
    expect(config.corsOrigins).toContain('http://localhost:5173')
  })

  it('rejects an invalid port', () => {
    expect(() =>
      loadConfig({
        MONGODB_URI: 'mongodb://localhost/test',
        JWT_SECRET: 'test-secret-that-is-longer-than-thirty-two-characters',
        PORT: '70000',
      }),
    ).toThrow(/PORT/)
  })
})
