import { Router } from 'express'
import { healthRouter } from './health.ts'

/** Everything under /api/v1 is mounted here. */
export const apiRouter: Router = Router()

apiRouter.use('/health', healthRouter)
