import type { AppConfig } from '../../config/env.ts'
import { Router } from 'express'
import { requireAuth, requireRole } from '../../middleware/auth.ts'
import { createAdminCatalogRouter } from './catalog.ts'
import { createAdminContentRouter } from './content.ts'
import { createAdminCustomerRouter } from './customers.ts'
import { createAdminDeliveryRouter } from './delivery.ts'
import { createAdminEnquiryRouter } from './enquiries.ts'
import { createAdminOrderRouter } from './orders.ts'
import { createAdminPromotionRouter } from './promotions.ts'
import { createAdminReviewRouter } from './reviews.ts'
import { createAdminAnalyticsRouter, createAdminSystemRouter } from './system.ts'
import { createAdminUploadRouter } from './uploads.ts'

/** Every admin route requires an active OWNER. */
export function createAdminRouter(config: AppConfig): Router {
  const router = Router()

  router.use(requireAuth(config), requireRole('OWNER'))

  router.use('/', createAdminCatalogRouter())
  router.use('/orders', createAdminOrderRouter(config))
  router.use('/customers', createAdminCustomerRouter())
  router.use('/reviews', createAdminReviewRouter())
  router.use('/promotions', createAdminPromotionRouter())
  router.use('/content', createAdminContentRouter())
  router.use('/delivery-zones', createAdminDeliveryRouter())
  router.use('/enquiries', createAdminEnquiryRouter())
  router.use('/analytics', createAdminAnalyticsRouter())
  router.use('/uploads', createAdminUploadRouter(config))

  const system = createAdminSystemRouter()
  router.use('/', system)

  return router
}
