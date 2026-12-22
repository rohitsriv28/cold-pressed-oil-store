import type { ErrorFields } from '@swarika/shared'
import type { NextFunction, Request, Response } from 'express'
import { DEFAULT_ERROR_MESSAGES } from '@swarika/shared'
import { ZodError } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendError } from '../http/respond.ts'
import { logger } from '../logger.ts'

interface HttpErrorShape {
  status: number
  type?: string
  message: string
}

function isHttpError(error: unknown): error is HttpErrorShape {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return false
  }

  const status = (error as { status?: unknown }).status

  return typeof status === 'number' && status >= 400 && status < 600
}

function fieldsFromZod(error: ZodError): ErrorFields {
  const fields: ErrorFields = {}

  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'body'
    fields[key] = [...(fields[key] ?? []), issue.message]
  }

  return fields
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 404, 'NOT_FOUND', `No route matches ${req.method} ${req.originalUrl}.`)
}

/**
 * Central error boundary. Known failures are returned with their message;
 * everything else is logged with its request id and reduced to a generic 500
 * so stack traces and database details never reach clients.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error instanceof AppError) {
    sendError(res, error.status, error.code, error.message, error.fields)
    return
  }

  if (error instanceof ZodError) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      DEFAULT_ERROR_MESSAGES.VALIDATION_ERROR,
      fieldsFromZod(error),
    )
    return
  }

  if (isHttpError(error)) {
    if (error.type === 'entity.too.large') {
      sendError(res, 413, 'VALIDATION_ERROR', 'The request body is too large.')
      return
    }

    if (error.status < 500) {
      sendError(res, error.status, 'VALIDATION_ERROR', 'The request could not be processed.')
      return
    }
  }

  logger.error('request.failed', {
    requestId: res.locals.requestId,
    method: req.method,
    path: req.originalUrl,
    error,
  })

  sendError(res, 500, 'INTERNAL_ERROR', DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR)
}
