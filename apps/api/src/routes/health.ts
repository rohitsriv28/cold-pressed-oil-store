import { Router } from 'express'
import { databaseState, pingDatabase } from '../db/mongo.ts'
import { sendError, sendSuccess } from '../http/respond.ts'

export const healthRouter: Router = Router()

/** Liveness probe: the process is up and serving requests. */
healthRouter.get('/', (_req, res) => {
  sendSuccess(res, {
    status: 'ok',
    service: '@swarika/api',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  })
})

/** Readiness probe: dependencies required to serve traffic are reachable. */
healthRouter.get('/ready', async (_req, res) => {
  const ready = await pingDatabase()

  if (!ready) {
    sendError(res, 503, 'SERVICE_UNAVAILABLE', 'The database is not ready.')
    return
  }

  sendSuccess(res, {
    status: 'ready',
    database: databaseState(),
  })
})
