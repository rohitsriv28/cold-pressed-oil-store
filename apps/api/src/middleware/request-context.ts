import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { logger } from '../logger.ts'

const ACCEPTED_REQUEST_ID = /^[A-Za-z0-9._-]{1,100}$/

/**
 * Gives every request a correlation id, echoes it back to the caller and logs a
 * single completion line. Reuses a well-formed `x-request-id` from the client or
 * an upstream proxy so traces can be followed end to end.
 */
export function requestContext(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.get('x-request-id')
  const requestId =
    incoming !== undefined && ACCEPTED_REQUEST_ID.test(incoming)
      ? incoming
      : randomUUID()

  res.locals.requestId = requestId
  res.setHeader('x-request-id', requestId)

  const startedAt = process.hrtime.bigint()

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000

    logger.info('request.completed', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    })
  })

  next()
}

/** Returns the correlation id assigned to the current response. */
export function getRequestId(res: Response): string | null {
  const requestId: unknown = res.locals.requestId

  return typeof requestId === 'string' ? requestId : null
}
