import { BUSINESS_LOCALE, TIME_ZONE } from './constants.js'

const dateTimeFormatter = new Intl.DateTimeFormat(BUSINESS_LOCALE, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
})

const dateFormatter = new Intl.DateTimeFormat(BUSINESS_LOCALE, {
  dateStyle: 'medium',
  timeZone: TIME_ZONE,
})

const keyFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: TIME_ZONE,
})

function toDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid date value: ${String(value)}`)
  }

  return date
}

export function formatBusinessDateTime(value: Date | string): string {
  return dateTimeFormatter.format(toDate(value))
}

export function formatBusinessDate(value: Date | string): string {
  return dateFormatter.format(toDate(value))
}

/** YYYY-MM-DD in Asia/Kathmandu, suitable for grouping. */
export function businessDateKey(value: Date | string): string {
  return keyFormatter.format(toDate(value))
}

/** YYYY-MM in Asia/Kathmandu, used by month-wise analytics. */
export function businessMonthKey(value: Date | string): string {
  return businessDateKey(value).slice(0, 7)
}
