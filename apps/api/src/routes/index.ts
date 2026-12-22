import type { AppConfig } from '../config/env.ts'
import { Router } from 'express'
import { createAccountRouter } from './account.ts'
import { createAdminRouter } from './admin/index.ts'
import { createAuthRouter } from './auth.ts'
import { createContentRouter, createDeliveryRouter, createPublicSettingsRouter } from './content.ts'
import { healthRouter } from './health.ts'
import { createOrderRouter } from './orders.ts'
import { createCategoryRouter, createProductRouter } from './products.ts'
import { createEnquiryRouter, createPromotionRouter } from './promotions.ts'

/** Everything under /api/v1 is mounted here. */
export function createApiRouter(config: AppConfig): Router {
  const router = Router()

  router.use('/health', healthRouter)
  router.use('/auth', createAuthRouter(config))
  router.use('/categories', createCategoryRouter())
  router.use('/products', createProductRouter(config))
  router.use('/content', createContentRouter())
  router.use('/delivery', createDeliveryRouter())
  router.use('/settings', createPublicSettingsRouter())
  router.use('/promotions', createPromotionRouter(config))
  router.use('/orders', createOrderRouter(config))
  router.use('/account', createAccountRouter(config))
  router.use('/enquiries', createEnquiryRouter(config))
  router.use('/admin', createAdminRouter(config))

  return router
}
