import express from 'express'
import type { Express, NextFunction, Request, Response } from 'express'
import { logger } from './logger.ts'
import { getRequestId, requestContext } from './middleware/request-context.ts'
import { apiRouter } from './routes/index.ts'

function statusFrom(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status

    if (typeof status === 'number' && status >= 400 && status < 600) {
      return status
    }
  }

  return 500
}

/**
 * Builds the Express application without starting it, so tests can mount it
 * with Supertest (P1-11) and the server module owns the listen/shutdown cycle.
 */
export function createApp(): Express {
  const app = express()

  app.disable('x-powered-by')
  app.use(requestContext)
  app.use(express.json({ limit: '100kb' }))

  app.use('/api/v1', apiRouter)

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: `No route matches ${req.method} ${req.originalUrl}.`,
        requestId: getRequestId(res),
      },
    })
  })

  app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error)
      return
    }

    const status = statusFrom(error)
    const requestId = getRequestId(res)

    const detail =
      error instanceof Error
        ? { name: error.name, message: error.message, stack: error.stack }
        : { value: String(error) }

    if (status >= 500) {
      logger.error('request.failed', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status,
        error: detail,
      })
    } else {
      logger.warn('request.rejected', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status,
        error: detail,
      })
    }

    res.status(status).json({
      error: {
        code: status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
        message:
          status >= 500
            ? 'An unexpected error occurred.'
            : 'The request could not be processed.',
        requestId,
      },
    })
  })

  return app
}
