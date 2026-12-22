/**
 * Locale, currency, time zone and platform-wide limits.
 * Nepal-only launch, Nepalese Rupee, Asia/Kathmandu business time.
 */

export const BUSINESS_LOCALE = 'en-NP' as const
export const TIME_ZONE = 'Asia/Kathmandu' as const
export const CURRENCY = 'NPR' as const
export const COUNTRY_CODE = 'NP' as const
export const PHONE_COUNTRY_CODE = '+977' as const

export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100

export const SUPPORT_HOURS = 'Sunday to Saturday, 09:00–18:00' as const

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60

/** Placeholder detection used by the production deploy guard. */
export const PLACEHOLDER_MARKERS = [
  'placeholder',
  'example.com',
  '+9770000000000',
  '+9779800000000',
] as const
