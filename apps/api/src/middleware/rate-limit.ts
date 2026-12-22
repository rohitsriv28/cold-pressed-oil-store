import type { RequestHandler } from 'express'
import { DEFAULT_ERROR_MESSAGES } from '@swarika/shared'
import { rateLimit } from 'express-rate-limit'
import { sendError } from '../http/respond.ts'

export interface RateLimiterOptions {
  readonly windowMs: number
  readonly limit: number
  readonly message?: string
  /** Auth limiters are skipped during automated tests to avoid cross-test throttling. */
  readonly skipInTests?: boolean
}

export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip:
      options.skipInTests === true ? () => process.env.RATE_LIMIT_DISABLED === 'true' : undefined,
    handler: (_req, res) => {
      sendError(res, 429, 'RATE_LIMITED', options.message ?? DEFAULT_ERROR_MESSAGES.RATE_LIMITED)
    },
  })
}

/** Broad protection for the whole API. Tighter limits sit on sensitive routes. */
export const globalRateLimiter = createRateLimiter({
  windowMs: 60_000,
  limit: 300,
})

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  limit: 10,
  message: 'Too many attempts. Please wait before trying again.',
  skipInTests: true,
})

export const lookupRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  limit: 20,
  message: 'Too many lookups. Please wait before trying again.',
})
