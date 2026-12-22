import type { AppConfig } from '../config/env.ts'
import { normalizeNepalPhone } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import { currentUser, optionalAuth } from '../middleware/auth.ts'
import { authRateLimiter, lookupRateLimiter } from '../middleware/rate-limit.ts'
import { BulkEnquiryModel, ContactMessageModel } from '../models/enquiry.ts'
import { PromoCodeModel } from '../models/promotion.ts'

const promoValidateSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotalMinor: z.coerce.number().int().min(0),
})

export function createPromotionRouter(config: AppConfig): Router {
  const router = Router()

  router.post('/validate', optionalAuth(config), lookupRateLimiter, async (req, res, next) => {
    try {
      const body = parse(promoValidateSchema, req.body)
      const code = body.code.toUpperCase()
      const promo = await PromoCodeModel.findOne({ code, isActive: true })
      const now = new Date()

      if (promo === null) {
        throw AppError.badRequest('This promo code is not valid.', {
          code: ['This promo code is not valid.'],
        })
      }

      if (promo.startsAt > now) {
        throw AppError.badRequest('This promo code is not active yet.', {
          code: ['This promo code is not active yet.'],
        })
      }

      if (promo.endsAt !== null && promo.endsAt !== undefined && promo.endsAt < now) {
        throw AppError.badRequest('This promo code has expired.', {
          code: ['This promo code has expired.'],
        })
      }

      if (
        promo.usageLimit !== null &&
        promo.usageLimit !== undefined &&
        promo.usedCount >= promo.usageLimit
      ) {
        throw AppError.badRequest('This promo code has reached its usage limit.', {
          code: ['This promo code has reached its usage limit.'],
        })
      }

      if (body.subtotalMinor < promo.minSubtotalMinor) {
        throw AppError.badRequest('Your order does not meet the minimum for this code.', {
          code: ['Your order does not meet the minimum for this code.'],
        })
      }

      const user = currentUser(res)

      if (user !== undefined && promo.perCustomerLimit > 0) {
        const { OrderModel } = await import('../models/order.ts')
        const used = await OrderModel.countDocuments({
          userId: user.id,
          promoCode: code,
          status: { $nin: ['CANCELLED', 'RETURNED'] },
        })

        if (used >= promo.perCustomerLimit) {
          throw AppError.badRequest('You have already used this promo code.', {
            code: ['You have already used this promo code.'],
          })
        }
      }

      const rawDiscount =
        promo.discountType === 'PERCENTAGE'
          ? Math.round((body.subtotalMinor * promo.value) / 100)
          : promo.value
      const discountMinor = Math.min(
        rawDiscount,
        promo.maxDiscountMinor ?? Number.MAX_SAFE_INTEGER,
        body.subtotalMinor,
      )

      sendSuccess(res, {
        code: promo.code,
        description: promo.description ?? null,
        discountType: promo.discountType,
        discountMinor,
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}

const enquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .transform(normalizeNepalPhone)
    .refine((value) => /^\+9779[678]\d{8}$/.test(value), 'Enter a valid Nepal mobile number.'),
  email: z.email().optional(),
  organization: z.string().trim().max(160).optional(),
  productInterest: z.string().trim().max(200).optional(),
  estimatedQuantity: z.string().trim().max(120).optional(),
  message: z.string().trim().min(10).max(3000),
})

export function createEnquiryRouter(config: AppConfig): Router {
  const router = Router()

  router.post('/bulk', authRateLimiter, async (req, res, next) => {
    try {
      const body = parse(enquirySchema, req.body)

      await BulkEnquiryModel.create(body)

      sendSuccess(
        res,
        { message: 'Thank you. Our team will contact you within one business day.' },
        { status: 201 },
      )
    } catch (error) {
      next(error)
    }
  })

  const contactSchema = z.object({
    name: z.string().trim().min(2).max(120),
    phone: z
      .string()
      .trim()
      .transform(normalizeNepalPhone)
      .refine((value) => /^\+9779[678]\d{8}$/.test(value), 'Enter a valid Nepal mobile number.'),
    email: z.email().optional(),
    subject: z.string().trim().min(3).max(200),
    message: z.string().trim().min(10).max(3000),
  })

  router.post('/contact', authRateLimiter, optionalAuth(config), async (req, res, next) => {
    try {
      const body = parse(contactSchema, req.body)
      const user = currentUser(res)

      await ContactMessageModel.create({
        ...body,
        ...(user === undefined ? {} : { userId: user.id }),
      })

      sendSuccess(
        res,
        { message: 'Your message has been received. We will reply as soon as possible.' },
        { status: 201 },
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}
