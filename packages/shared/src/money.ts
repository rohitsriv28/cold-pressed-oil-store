import { BUSINESS_LOCALE, CURRENCY } from './constants.js'

/** ISO 4217 code supported by the platform. Nepal-only launch uses NPR. */
export type Currency = typeof CURRENCY

/**
 * Monetary amount stored as integer minor units (paisa for NPR).
 * Binary floating-point arithmetic is never used for persisted values.
 */
export interface Money {
  readonly amountMinor: number
  readonly currency: Currency
}

function assertMinorUnits(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new TypeError('Money amounts must be whole minor units (integer paisa).')
  }
}

export function money(amountMinor: number, currency: Currency = CURRENCY): Money {
  assertMinorUnits(amountMinor)

  return { amountMinor, currency }
}

export const ZERO_MONEY: Money = money(0)

function assertSameCurrency(left: Money, right: Money): void {
  if (left.currency !== right.currency) {
    throw new TypeError(`Cannot combine ${left.currency} with ${right.currency}.`)
  }
}

export function addMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right)

  return money(left.amountMinor + right.amountMinor, left.currency)
}

export function subtractMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right)

  return money(left.amountMinor - right.amountMinor, left.currency)
}

export function sumMoney(values: readonly Money[]): Money {
  return values.reduce<Money>((total, value) => addMoney(total, value), ZERO_MONEY)
}

export function multiplyMoney(value: Money, quantity: number): Money {
  if (!Number.isSafeInteger(quantity)) {
    throw new TypeError('Quantity must be a whole number.')
  }

  return money(value.amountMinor * quantity, value.currency)
}

/**
 * Applies a whole-percent discount and rounds to the nearest paisa.
 * Used for percentage promo codes; fixed discounts use subtractMoney.
 */
export function percentageOf(value: Money, percent: number): Money {
  if (percent < 0 || percent > 100) {
    throw new RangeError('Percentage must be between 0 and 100.')
  }

  return money(Math.round((value.amountMinor * percent) / 100), value.currency)
}

/** Display only. Persisted values stay in minor units. */
export function formatMoney(value: Money, locale: string = BUSINESS_LOCALE): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: value.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value.amountMinor / 100)
}
