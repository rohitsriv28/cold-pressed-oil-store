import { buildPaginationMeta } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { generateTemporaryPassword, hashPassword } from '../../lib/crypto.ts'
import { AddressModel } from '../../models/address.ts'
import { OrderModel } from '../../models/order.ts'
import { UserModel } from '../../models/user.ts'
import { recordAudit } from '../../services/audit.service.ts'
import { toPublicUser } from '../../services/auth.service.ts'
import { escapeRegex } from '../../services/catalog.service.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

export function createAdminCustomerRouter(): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          search: z.string().trim().max(120).optional(),
          status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
        }),
        req.query,
      )

      const filter: Record<string, unknown> = { role: 'CUSTOMER' }

      if (query.status !== undefined) filter.status = query.status

      if (query.search !== undefined && query.search.length > 0) {
        const pattern = new RegExp(escapeRegex(query.search), 'i')
        filter.$or = [{ fullName: pattern }, { phone: pattern }, { email: pattern }]
      }

      const [total, customers] = await Promise.all([
        UserModel.countDocuments(filter),
        UserModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
      ])

      const ids = customers.map((customer) => customer._id)
      const stats = await OrderModel.aggregate<{
        _id: unknown
        orders: number
        spent: number
      }>([
        { $match: { userId: { $in: ids }, status: { $ne: 'CANCELLED' } } },
        { $group: { _id: '$userId', orders: { $sum: 1 }, spent: { $sum: '$totals.totalMinor' } } },
      ])
      const statsById = new Map(stats.map((stat) => [String(stat._id), stat]))

      sendSuccess(
        res,
        customers.map((customer) => {
          const stat = statsById.get(customer._id.toString())

          return {
            id: customer._id.toString(),
            fullName: customer.fullName,
            phone: customer.phone,
            email: customer.email ?? null,
            status: customer.status,
            createdAt: customer.createdAt.toISOString(),
            lastLoginAt: customer.lastLoginAt?.toISOString() ?? null,
            orderCount: stat?.orders ?? 0,
            lifetimeValueMinor: stat?.spent ?? 0,
          }
        }),
        {
          pagination: buildPaginationMeta({
            page: query.page,
            limit: query.limit,
            total,
          }),
        },
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const customer = await UserModel.findOne({ _id: id, role: 'CUSTOMER' })

      if (customer === null) {
        throw AppError.notFound('Customer not found.')
      }

      const [orders, addresses, aggregate] = await Promise.all([
        OrderModel.find({ userId: id }).sort({ createdAt: -1 }).limit(20),
        AddressModel.find({ userId: id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
        OrderModel.aggregate<{ orders: number; spent: number; last: Date | null }>([
          { $match: { userId: customer._id, status: { $nin: ['CANCELLED', 'RETURNED'] } } },
          {
            $group: {
              _id: null,
              orders: { $sum: 1 },
              spent: { $sum: '$totals.totalMinor' },
              last: { $max: '$createdAt' },
            },
          },
        ]),
      ])

      const stat = aggregate[0]

      sendSuccess(res, {
        customer: {
          ...toPublicUser(customer),
          lastLoginAt: customer.lastLoginAt?.toISOString() ?? null,
          resetByOwnerAt: customer.resetByOwnerAt?.toISOString() ?? null,
          orderCount: stat?.orders ?? 0,
          lifetimeValueMinor: stat?.spent ?? 0,
          lastOrderAt: stat?.last?.toISOString() ?? null,
        },
        addresses: addresses.map((address) => ({
          id: address._id.toString(),
          label: address.label,
          fullName: address.fullName,
          phone: address.phone,
          district: address.district,
          city: address.city,
          area: address.area,
          street: address.street,
          isDefault: address.isDefault,
        })),
        orders: orders.map((order) => ({
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          totalMinor: order.totals.totalMinor,
          createdAt: order.createdAt.toISOString(),
        })),
      })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }), req.body)
      const customer = await UserModel.findOneAndUpdate(
        { _id: id, role: 'CUSTOMER' },
        { status: body.status },
        { returnDocument: 'after' },
      )

      if (customer === null) {
        throw AppError.notFound('Customer not found.')
      }

      await recordAudit(req, {
        action: body.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        entityType: 'User',
        entityId: id,
        summary: `${customer.fullName} ${body.status.toLowerCase()}`,
      })

      sendSuccess(res, { customer: toPublicUser(customer) })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:id/reset-password', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(z.object({ newPassword: z.string().min(8).max(72).optional() }), req.body)
      const customer = await UserModel.findOne({ _id: id, role: 'CUSTOMER' })

      if (customer === null) {
        throw AppError.notFound('Customer not found.')
      }

      const temporaryPassword = body.newPassword ?? generateTemporaryPassword()
      customer.passwordHash = await hashPassword(temporaryPassword)
      customer.passwordChangedAt = new Date()
      customer.resetByOwnerAt = new Date()
      await customer.save()

      const { revokeAllSessions } = await import('../../services/auth.service.ts')
      await revokeAllSessions(id)

      await recordAudit(req, {
        action: 'PASSWORD_RESET',
        entityType: 'User',
        entityId: id,
        summary: `Password reset for ${customer.fullName}`,
      })

      sendSuccess(res, {
        temporaryPassword: body.newPassword === undefined ? temporaryPassword : null,
        message:
          body.newPassword === undefined
            ? 'Share this temporary password with the customer. They can change it after signing in.'
            : 'Password updated.',
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:id/orders', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const orders = await OrderModel.find({ userId: id }).sort({ createdAt: -1 }).limit(100)

      sendSuccess(
        res,
        orders.map((order) => ({
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          totalMinor: order.totals.totalMinor,
          createdAt: order.createdAt.toISOString(),
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}
