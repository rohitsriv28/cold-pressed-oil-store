import { resolve } from 'node:path'
import type { AppConfig } from './config/env.ts'
import type { Express, Response } from 'express'
import cookieParser from 'cookie-parser'
import express from 'express'
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts'
import { globalRateLimiter } from './middleware/rate-limit.ts'
import { requestContext } from './middleware/request-context.ts'
import { securityMiddleware } from './middleware/security.ts'
import { createApiRouter } from './routes/index.ts'

export interface CreateAppOptions {
  readonly config: AppConfig
}

/**
 * Builds the Express application without starting it, so tests can mount it
 * with Supertest and the server module owns the listen/shutdown cycle.
 */
export function createApp({ config }: CreateAppOptions): Express {
  const app = express()

  app.disable('x-powered-by')
  app.disable('etag')

  if (config.environment === 'production') {
    app.set('trust proxy', 1)
  }

  app.use(requestContext)
  app.use(securityMiddleware(config))

  // Product photography is intentionally public and cross-origin: the
  // storefront and admin panel render it from a different origin than the API.
  const mediaHeaders = (res: Response): void => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
  }

  app.use(
    '/uploads',
    express.static(resolve(config.uploadDir), {
      immutable: true,
      maxAge: '365d',
      setHeaders: mediaHeaders,
    }),
  )
  app.use(
    '/media',
    express.static(resolve(config.mediaDir), {
      maxAge: '7d',
      setHeaders: mediaHeaders,
    }),
  )

  app.use(cookieParser())
  app.use(globalRateLimiter)

  app.use('/api/v1', createApiRouter(config))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
