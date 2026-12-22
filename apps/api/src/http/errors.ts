import type { ErrorCode, ErrorFields } from '@swarika/shared'
import { DEFAULT_ERROR_MESSAGES } from '@swarika/shared'

/**
 * Expected failure raised by middleware and services. Anything else reaching
 * the central handler is treated as an internal error and never echoed.
 */
export class AppError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly fields: ErrorFields | undefined

  constructor(status: number, code: ErrorCode, message?: string, fields?: ErrorFields) {
    super(message ?? DEFAULT_ERROR_MESSAGES[code])
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fields = fields
  }

  static badRequest(message?: string, fields?: ErrorFields): AppError {
    return new AppError(400, 'VALIDATION_ERROR', message, fields)
  }

  static unauthenticated(message?: string): AppError {
    return new AppError(401, 'UNAUTHENTICATED', message)
  }

  static forbidden(message?: string): AppError {
    return new AppError(403, 'FORBIDDEN', message)
  }

  static notFound(message?: string): AppError {
    return new AppError(404, 'NOT_FOUND', message)
  }

  static conflict(message?: string): AppError {
    return new AppError(409, 'CONFLICT', message)
  }

  static outOfStock(message?: string): AppError {
    return new AppError(409, 'OUT_OF_STOCK', message)
  }

  static notServiceable(message?: string): AppError {
    return new AppError(400, 'NOT_SERVICEABLE', message)
  }

  static idempotencyConflict(message?: string): AppError {
    return new AppError(409, 'IDEMPOTENCY_CONFLICT', message)
  }

  static rateLimited(message?: string): AppError {
    return new AppError(429, 'RATE_LIMITED', message)
  }

  static unavailable(message?: string): AppError {
    return new AppError(503, 'SERVICE_UNAVAILABLE', message)
  }
}
