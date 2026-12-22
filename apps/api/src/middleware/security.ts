import type { AppConfig } from '../config/env.ts'
import type { RequestHandler } from 'express'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { logger } from '../logger.ts'

/**
 * Baseline security middleware: safe headers, explicit CORS origins, and
 * bounded JSON/form bodies. Route-specific limits are added per feature.
 */
export function securityMiddleware(config: AppConfig): RequestHandler[] {
  const allowedOrigins = new Set(config.corsOrigins)

  const corsHandler = cors({
    origin(origin, callback) {
      if (origin === undefined || allowedOrigins.has(origin)) {
        callback(null, true)
        return
      }

      logger.warn('cors.rejected', { origin })
      callback(null, false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  })

  const headers = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })

  return [
    headers,
    corsHandler,
    express.json({ limit: '100kb', strict: true }),
    express.urlencoded({ extended: false, limit: '100kb' }),
  ]
}
