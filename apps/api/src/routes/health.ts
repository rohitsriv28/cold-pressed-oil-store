import { Router } from 'express'

export const healthRouter: Router = Router()

/**
 * Liveness probe. Kept dependency-free so it stays useful even when MongoDB or
 * another downstream service is unavailable; readiness checks arrive with the
 * database connection in P1-07.
 */
healthRouter.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: '@swarika/api',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  })
})
