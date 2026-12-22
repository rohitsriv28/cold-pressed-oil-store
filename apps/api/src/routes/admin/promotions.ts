import { buildPaginationMeta } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { currentUser } from '../../middleware/auth.ts'
import { PromoCodeModel } from '../../models/promotion.ts'
import { recordAudit } from '../../services/audit.service.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

const promoBodySchema = z.object({
  code: z.string().trim().min(2).max(40),
  description: z.string().trim().max(300).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  value: z.coerce.number().int().min(0),
  minSubtotalMinor: z.coerce.number().int().min(0).optional(),
  maxDiscountMinor: z.coerce.number().int().min(0).optional(),
  startsAt: z.iso.datetime({ offset: true }).optional(),
  endsAt: z.iso.datetime({ offset: true }).optional(),
  usageLimit: z.coerce.number().int().min(1).optional(),
  perCustomerLimit: z.coerce.number().int().min(1).optional(),
  isActive: z.boolean().optional(),
})

function serializePromo(promo: {
  _id: { toString(): string }
  code: string
  description?: string | null
  discountType: string
  value: number
  minSubtotalMinor: number
  maxDiscountMinor?: number | null
  startsAt: Date
  endsAt?: Date | null
  usageLimit?: number | null
  perCustomerLimit: number
  usedCount: number
  isActive: boolean
}): Record<string, unknown> {
  return {
    id: promo._id.toString(),
    code: promo.code,
    description: promo.description ?? null,
    discountType: promo.discountType,
    value: promo.value,
    minSubtotalMinor: promo.minSubtotalMinor,
    maxDiscountMinor: promo.maxDiscountMinor ?? null,
    startsAt: promo.startsAt.toISOString(),
    endsAt: promo.endsAt?.toISOString() ?? null,
    usageLimit: promo.usageLimit ?? null,
    perCustomerLimit: promo.perCustomerLimit,
    usedCount: promo.usedCount,
    isActive: promo.isActive,
  }
}

export function createAdminPromotionRouter(): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(50),
        }),
        req.query,
      )
      const [total, promos] = await Promise.all([
        PromoCodeModel.countDocuments(),
        PromoCodeModel.find()
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
      ])

      sendSuccess(res, promos.map(serializePromo), {
        pagination: buildPaginationMeta({ page: query.page, limit: query.limit, total }),
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/', async (req, res, next) => {
    try {
      const body = parse(promoBodySchema, req.body)
      const user = currentUser(res)
      const code = body.code.toUpperCase()

      if (body.discountType === 'PERCENTAGE' && body.value > 100) {
        throw AppError.badRequest('A percentage discount cannot exceed 100%.')
      }

      if ((await PromoCodeModel.exists({ code })) !== null) {
        throw AppError.conflict('A promo code with this name already exists.')
      }

      const promo = await PromoCodeModel.create({
        ...body,
        code,
        startsAt: body.startsAt === undefined ? new Date() : new Date(body.startsAt),
        endsAt: body.endsAt === undefined ? undefined : new Date(body.endsAt),
        createdBy: user?.id,
      })

      await recordAudit(req, {
        action: 'PROMO_CREATED',
        entityType: 'PromoCode',
        entityId: promo.id,
        summary: `Promo ${promo.code} created`,
      })

      sendSuccess(res, serializePromo(promo), { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(promoBodySchema.partial(), req.body)
      const promo = await PromoCodeModel.findById(id)

      if (promo === null) {
        throw AppError.notFound('Promo code not found.')
      }

      if (body.discountType === 'PERCENTAGE' && body.value !== undefined && body.value > 100) {
        throw AppError.badRequest('A percentage discount cannot exceed 100%.')
      }

      if (body.code !== undefined) {
        const code = body.code.toUpperCase()
        const clash = await PromoCodeModel.findOne({ code, _id: { $ne: id } })
          .select('_id')
          .lean()

        if (clash !== null) {
          throw AppError.conflict('A promo code with this name already exists.')
        }

        promo.code = code
      }

      if (body.description !== undefined) promo.description = body.description
      if (body.discountType !== undefined) promo.discountType = body.discountType
      if (body.value !== undefined) promo.value = body.value
      if (body.minSubtotalMinor !== undefined) promo.minSubtotalMinor = body.minSubtotalMinor
      if (body.maxDiscountMinor !== undefined) promo.maxDiscountMinor = body.maxDiscountMinor
      if (body.startsAt !== undefined) promo.startsAt = new Date(body.startsAt)
      if (body.endsAt !== undefined) promo.endsAt = new Date(body.endsAt)
      if (body.usageLimit !== undefined) promo.usageLimit = body.usageLimit
      if (body.perCustomerLimit !== undefined) promo.perCustomerLimit = body.perCustomerLimit
      if (body.isActive !== undefined) promo.isActive = body.isActive

      await promo.save()

      await recordAudit(req, {
        action: 'PROMO_UPDATED',
        entityType: 'PromoCode',
        entityId: id,
        summary: `Promo ${promo.code} updated`,
      })

      sendSuccess(res, serializePromo(promo))
    } catch (error) {
      next(error)
    }
  })

  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const promo = await PromoCodeModel.findByIdAndUpdate(
        id,
        { isActive: false },
        { returnDocument: 'after' },
      )

      if (promo === null) {
        throw AppError.notFound('Promo code not found.')
      }

      sendSuccess(res, { message: 'Promo code deactivated.' })
    } catch (error) {
      next(error)
    }
  })

  return router
}
