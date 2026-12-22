import type { AppConfig } from '../../config/env.ts'
import type { OrderStatus } from '@swarika/shared'
import { buildPaginationMeta, ORDER_STATUSES, PAYMENT_STATUSES } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { currentUser } from '../../middleware/auth.ts'
import { OrderModel } from '../../models/order.ts'
import { getSettings } from '../../models/settings.ts'
import { recordAudit } from '../../services/audit.service.ts'
import { escapeRegex } from '../../services/catalog.service.ts'
import { generateInvoicePdf } from '../../services/invoice.service.ts'
import {
  allowedTransitions,
  changeOrderStatus,
  collectPayment,
  serializeAdminOrder,
} from '../../services/order.service.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

export function createAdminOrderRouter(config: AppConfig): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          status: z.enum(ORDER_STATUSES).optional(),
          paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
          search: z.string().trim().max(120).optional(),
          from: z.iso.datetime({ offset: true }).optional(),
          to: z.iso.datetime({ offset: true }).optional(),
          sort: z.enum(['newest', 'oldest', 'total-desc']).optional(),
        }),
        req.query,
      )

      const filter: Record<string, unknown> = {}

      if (query.status !== undefined) filter.status = query.status
      if (query.paymentStatus !== undefined) filter.paymentStatus = query.paymentStatus

      if (query.search !== undefined && query.search.length > 0) {
        const pattern = new RegExp(escapeRegex(query.search), 'i')
        filter.$or = [
          { orderNumber: pattern },
          { 'customer.fullName': pattern },
          { 'customer.phone': pattern },
        ]
      }

      if (query.from !== undefined || query.to !== undefined) {
        filter.createdAt = {
          ...(query.from === undefined ? {} : { $gte: new Date(query.from) }),
          ...(query.to === undefined ? {} : { $lte: new Date(query.to) }),
        }
      }

      const sort: Record<string, 1 | -1> =
        query.sort === 'oldest'
          ? { createdAt: 1 }
          : query.sort === 'total-desc'
            ? { 'totals.totalMinor': -1 }
            : { createdAt: -1 }

      const [total, orders, statusCounts] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort(sort)
          .skip((query.page - 1) * query.limit)
          .limit(query.limit),
        OrderModel.aggregate<{ _id: string; count: number }>([
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
      ])

      sendSuccess(
        res,
        {
          items: orders.map(serializeAdminOrder),
          statusCounts: Object.fromEntries(statusCounts.map((entry) => [entry._id, entry.count])),
        },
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
      const order = await OrderModel.findById(id)

      if (order === null) {
        throw AppError.notFound('Order not found.')
      }

      sendSuccess(res, {
        order: serializeAdminOrder(order),
        allowedTransitions: allowedTransitions(order.status as OrderStatus),
      })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(
        z.object({
          status: z.enum(ORDER_STATUSES),
          note: z.string().trim().max(500).optional(),
        }),
        req.body,
      )
      const user = currentUser(res)

      if (body.status === 'CANCELLED') {
        const reason = body.note ?? 'Cancelled by store'
        const order = await OrderModel.findById(id)

        if (order === null) {
          throw AppError.notFound('Order not found.')
        }

        order.cancelledReason = reason
        await order.save()
      }

      const updated = await changeOrderStatus(id, body.status, user?.id, body.note)

      await recordAudit(req, {
        action: 'ORDER_STATUS_CHANGED',
        entityType: 'Order',
        entityId: id,
        summary: `${updated.orderNumber} -> ${body.status}`,
        metadata: { note: body.note },
      })

      sendSuccess(res, { order: serializeAdminOrder(updated) })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id/notes', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(z.object({ adminNotes: z.string().trim().max(2000) }), req.body)
      const order = await OrderModel.findByIdAndUpdate(
        id,
        { adminNotes: body.adminNotes },
        { returnDocument: 'after' },
      )

      if (order === null) {
        throw AppError.notFound('Order not found.')
      }

      sendSuccess(res, { order: serializeAdminOrder(order) })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:id/payment', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(
        z.object({
          amountMinor: z.coerce.number().int().min(1),
          note: z.string().trim().max(500).optional(),
        }),
        req.body,
      )
      const user = currentUser(res)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const order = await collectPayment(id, body.amountMinor, user.id, body.note)

      await recordAudit(req, {
        action: 'COD_COLLECTED',
        entityType: 'Order',
        entityId: id,
        summary: `${order.orderNumber} collected NPR ${(order.paymentCollectedMinor / 100).toFixed(2)}`,
      })

      sendSuccess(res, { order: serializeAdminOrder(order) })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:id/invoice', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const order = await OrderModel.findById(id)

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
