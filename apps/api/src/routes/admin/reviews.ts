import { REVIEW_STATUSES } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { currentUser } from '../../middleware/auth.ts'
import { recordAudit } from '../../services/audit.service.ts'
import { listReviewsForAdmin, moderateReview } from '../../services/review.service.ts'

export function createAdminReviewRouter(): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          status: z.enum(REVIEW_STATUSES).optional(),
          productId: z
            .string()
            .regex(/^[a-f\d]{24}$/i)
            .optional(),
        }),
        req.query,
      )

      const result = await listReviewsForAdmin(query)

      sendSuccess(res, result.items, { pagination: result.pagination })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const body = parse(
        z.object({
          status: z.enum(['APPROVED', 'REJECTED']),
          adminNote: z.string().trim().max(500).optional(),
        }),
        req.body,
      )
      const user = currentUser(res)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      await moderateReview(id, body.status, user.id, body.adminNote)

      await recordAudit(req, {
        action: 'REVIEW_MODERATED',
        entityType: 'Review',
        entityId: id,
        summary: `Review ${body.status.toLowerCase()}`,
      })

      sendSuccess(res, { message: `Review ${body.status.toLowerCase()}.` })
    } catch (error) {
      next(error)
    }
  })

  return router
}
