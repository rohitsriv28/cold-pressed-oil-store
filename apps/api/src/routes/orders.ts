import type { AppConfig } from '../config/env.ts'
import type { PaginationMeta } from '@swarika/shared'
import { buildPaginationMeta, normalizeNepalPhone } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import { currentUser, optionalAuth, requireAuth } from '../middleware/auth.ts'
import { authRateLimiter, lookupRateLimiter } from '../middleware/rate-limit.ts'
import { IdempotencyModel } from '../models/idempotency.ts'
import { OrderModel } from '../models/order.ts'
import { getSettings } from '../models/settings.ts'
import { generateInvoicePdf } from '../services/invoice.service.ts'
import { cancelOrder, hashRequest, placeOrder, serializeOrder } from '../services/order.service.ts'

const phoneField = z
  .string()
  .trim()
  .transform(normalizeNepalPhone)
  .refine((value) => /^\+9779[678]\d{8}$/.test(value), 'Enter a valid Nepal mobile number.')

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the recipient name.').max(120),
  phone: phoneField,
  email: z.email('Enter a valid email address.').optional(),
  province: z.enum([
    'Koshi',
    'Madhesh',
    'Bagmati',
    'Gandaki',
    'Lumbini',
    'Karnali',
    'Sudurpashchim',
  ]),
  district: z.string().trim().min(2, 'Enter the district.').max(80),
  city: z.string().trim().min(2, 'Enter the city or municipality.').max(80),
  area: z.string().trim().min(2, 'Enter the area or ward.').max(120),
  street: z.string().trim().min(3, 'Enter the street address.').max(200),
  landmark: z.string().trim().max(200).optional(),
})

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item.'),
        quantity: z.coerce.number().int().min(1).max(20),
      }),
    )
    .min(1, 'Your cart is empty.')
    .max(50),
  address: addressSchema,
  promoCode: z.string().trim().max(40).optional(),
  customerNote: z.string().trim().max(500).optional(),
})

const lookupSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .regex(/^SW-\d{8}-\d{4,}$/, 'Enter a valid order number.'),
  phone: phoneField,
})

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

const orderNumberSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .regex(/^SW-\d{8}-\d{4,}$/),
})

function scopeOf(userId: string | undefined, phone: string): string {
  return userId === undefined ? `guest:${phone}` : `user:${userId}`
}

export function createOrderRouter(config: AppConfig): Router {
  const router = Router()

  router.post('/', optionalAuth(config), lookupRateLimiter, async (req, res, next) => {
    try {
      const body = parse(checkoutSchema, req.body)
      const user = currentUser(res)
      const idempotencyKey = req.get('idempotency-key')
      const scope = scopeOf(user?.id, body.address.phone)
      const requestHash = hashRequest(body)

      if (idempotencyKey !== undefined) {
        const existing = await IdempotencyModel.findOne({
          key: `${scope}:${idempotencyKey}`,
        }).lean()

        if (existing !== null) {
          if (existing.requestHash !== requestHash) {
            throw AppError.idempotencyConflict(
              'This request key was already used with different order details.',
            )
          }

          sendSuccess(res, existing.responseBody, { status: existing.status })
          return
        }
      }

      const order = await placeOrder(body, {
        userId: user?.id,
        ...(idempotencyKey === undefined ? {} : { idempotencyKey }),
      })
      const payload = { order: serializeOrder(order) }

      if (idempotencyKey !== undefined) {
        await IdempotencyModel.create({
          key: `${scope}:${idempotencyKey}`,
          scope,
          requestHash,
          status: 201,
          responseBody: payload,
        })
      }

      sendSuccess(res, payload, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.post('/lookup', lookupRateLimiter, async (req, res, next) => {
    try {
      const body = parse(lookupSchema, req.body)
      const order = await OrderModel.findOne({
        orderNumber: body.orderNumber,
        'customer.phone': body.phone,
      })

      if (order === null) {
        throw AppError.notFound(
          'No order matches that number and phone. Check the details and try again.',
        )
      }

      sendSuccess(res, { order: serializeOrder(order) })
    } catch (error) {
      next(error)
    }
  })

  router.get('/', requireAuth(config), async (req, res, next) => {
    try {
      const user = currentUser(res)
      const query = parse(listQuerySchema, req.query)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const filter = { userId: user.id }
      const [total, orders] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
      ])

      const pagination: PaginationMeta = buildPaginationMeta({
        page: query.page,
        limit: query.limit,
        total,
      })

      sendSuccess(res, orders.map(serializeOrder), { pagination })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:orderNumber', requireAuth(config), async (req, res, next) => {
    try {
      const user = currentUser(res)
      const { orderNumber } = parse(orderNumberSchema, req.params)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const order = await OrderModel.findOne({ orderNumber, userId: user.id })

      if (order === null) {
        throw AppError.notFound('Order not found.')
      }

      sendSuccess(res, { order: serializeOrder(order) })
    } catch (error) {
      next(error)
    }
  })

  router.post(
    '/:orderNumber/cancel',
    requireAuth(config),
    authRateLimiter,
    async (req, res, next) => {
      try {
        const user = currentUser(res)
        const { orderNumber } = parse(orderNumberSchema, req.params)
        const body = parse(
          z.object({
            reason: z.string().trim().min(5, 'Tell us why you are cancelling.').max(500),
          }),
          req.body,
        )

        if (user === undefined) {
          throw AppError.unauthenticated()
        }

        const order = await OrderModel.findOne({ orderNumber, userId: user.id })

        if (order === null) {
          throw AppError.notFound('Order not found.')
        }

        const cancelled = await cancelOrder(order.id, user.id, body.reason)

        sendSuccess(res, { order: serializeOrder(cancelled) })
      } catch (error) {
        next(error)
      }
    },
  )

  router.get('/:orderNumber/invoice', requireAuth(config), async (req, res, next) => {
    try {
      const user = currentUser(res)
      const { orderNumber } = parse(orderNumberSchema, req.params)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const order = await OrderModel.findOne({ orderNumber, userId: user.id })

      if (order === null) {
        throw AppError.notFound('Order not found.')
      }

      if (order.status === 'CANCELLED') {
        throw AppError.badRequest('Invoices are not available for cancelled orders.')
      }

      const settings = await getSettings()
      const invoice = await generateInvoicePdf(order, settings, config.invoiceDir)

      res.download(invoice.path, `Swarika-${order.orderNumber}.pdf`)
    } catch (error) {
      next(error)
    }
  })

  return router
}
