import type { AppConfig } from '../config/env.ts'
import { normalizeNepalPhone } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import { currentUser, requireAuth } from '../middleware/auth.ts'
import { AddressModel } from '../models/address.ts'

const addressBodySchema = z.object({
  label: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .transform(normalizeNepalPhone)
    .refine((value) => /^\+9779[678]\d{8}$/.test(value), 'Enter a valid Nepal mobile number.'),
  province: z.enum([
    'Koshi',
    'Madhesh',
    'Bagmati',
    'Gandaki',
    'Lumbini',
    'Karnali',
    'Sudurpashchim',
  ]),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(120),
  street: z.string().trim().min(3).max(200),
  landmark: z.string().trim().max(200).optional(),
  isDefault: z.boolean().optional(),
})

function serializeAddress(address: {
  id: string
  label: string
  fullName: string
  phone: string
  province: string
  district: string
  city: string
  area: string
  street: string
  landmark?: string | null
  isDefault: boolean
}): Record<string, unknown> {
  return {
    id: address.id,
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    province: address.province,
    district: address.district,
    city: address.city,
    area: address.area,
    street: address.street,
    landmark: address.landmark ?? null,
    isDefault: address.isDefault,
  }
}

export function createAccountRouter(config: AppConfig): Router {
  const router = Router()

  router.use(requireAuth(config))

  router.get('/addresses', async (_req, res, next) => {
    try {
      const user = currentUser(res)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const addresses = await AddressModel.find({ userId: user.id })
        .sort({ isDefault: -1, createdAt: -1 })
        .lean()

      sendSuccess(
        res,
        addresses.map((address) => serializeAddress({ ...address, id: address._id.toString() })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/addresses', async (req, res, next) => {
    try {
      const user = currentUser(res)
      const body = parse(addressBodySchema, req.body)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const count = await AddressModel.countDocuments({ userId: user.id })

      if (count >= 10) {
        throw AppError.badRequest('You can save up to 10 addresses. Delete one to add another.')
      }

      if (body.isDefault === true) {
        await AddressModel.updateMany({ userId: user.id }, { $set: { isDefault: false } })
      }

      const isFirst = count === 0
      const address = await AddressModel.create({
        ...body,
        userId: user.id,
        isDefault: body.isDefault === true || isFirst,
      })

      sendSuccess(res, serializeAddress({ ...address.toObject(), id: address.id }), {
        status: 201,
      })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/addresses/:id', async (req, res, next) => {
    try {
      const user = currentUser(res)
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const body = parse(addressBodySchema.partial(), req.body)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const address = await AddressModel.findOne({ _id: id, userId: user.id })

      if (address === null) {
        throw AppError.notFound('Address not found.')
      }

      if (body.isDefault === true) {
        await AddressModel.updateMany({ userId: user.id }, { $set: { isDefault: false } })
      }

      Object.assign(address, body)
      await address.save()

      sendSuccess(res, serializeAddress({ ...address.toObject(), id: address.id }))
    } catch (error) {
      next(error)
    }
  })

  router.delete('/addresses/:id', async (req, res, next) => {
    try {
      const user = currentUser(res)
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const address = await AddressModel.findOneAndDelete({ _id: id, userId: user.id })

      if (address === null) {
        throw AppError.notFound('Address not found.')
      }

      if (address.isDefault) {
        const next = await AddressModel.findOne({ userId: user.id }).sort({ createdAt: -1 })

        if (next !== null) {
          next.isDefault = true
          await next.save()
        }
      }

      sendSuccess(res, { message: 'Address removed.' })
    } catch (error) {
      next(error)
    }
  })

  router.post('/recent-delivery', async (req, res, next) => {
    try {
      const user = currentUser(res)
      const { district } = parse(z.object({ district: z.string().trim().min(2).max(80) }), req.body)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const { OrderModel } = await import('../models/order.ts')
      const order = await OrderModel.findOne({ userId: user.id, 'address.district': district })
        .sort({ createdAt: -1 })
        .lean()

      sendSuccess(res, { address: order?.address ?? null })
    } catch (error) {
      next(error)
    }
  })

  return router
}
