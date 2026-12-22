import { buildPaginationMeta, BUSINESS_LOCALE, businessDateKey, TIME_ZONE } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { currentUser } from '../../middleware/auth.ts'
import { AuditLogModel } from '../../models/audit.ts'
import { ProductModel } from '../../models/catalog.ts'
import { OrderModel } from '../../models/order.ts'
import { ReviewModel } from '../../models/review.ts'
import { getSettings, SettingsModel } from '../../models/settings.ts'
import { UserModel } from '../../models/user.ts'
import { recordAudit } from '../../services/audit.service.ts'

const settingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  altPhone: z.string().trim().max(30).optional(),
  email: z.email().optional(),
  addressLine: z.string().trim().max(300).optional(),
  mapUrl: z.string().trim().max(500).optional(),
  socials: z
    .object({
      facebook: z.string().trim().max(300).optional(),
      instagram: z.string().trim().max(300).optional(),
      tiktok: z.string().trim().max(300).optional(),
      youtube: z.string().trim().max(300).optional(),
    })
    .optional(),
  maxCodMinor: z.coerce.number().int().min(0).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  invoicePrefix: z.string().trim().min(1).max(8).optional(),
  supportHours: z.string().trim().max(120).optional(),
  announcementFallback: z.string().trim().max(300).optional(),
  maintenanceMode: z.boolean().optional(),
})

export function createAdminSystemRouter(): Router {
  const router = Router()

  router.get('/settings', async (_req, res, next) => {
    try {
      const settings = await getSettings()

      sendSuccess(res, settings)
    } catch (error) {
      next(error)
    }
  })

  router.patch('/settings', async (req, res, next) => {
    try {
      const body = parse(settingsSchema, req.body)
      const user = currentUser(res)
      const updated = await SettingsModel.findByIdAndUpdate(
        'store',
        { ...body, updatedBy: user?.id },
        { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
      ).lean()

      await recordAudit(req, {
        action: 'SETTINGS_UPDATED',
        entityType: 'Settings',
        entityId: 'store',
        summary: 'Store settings updated',
        metadata: body,
      })

      sendSuccess(res, updated)
    } catch (error) {
      next(error)
    }
  })

  router.get('/audit-logs', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(30),
          action: z.string().trim().max(60).optional(),
        }),
        req.query,
      )
      const filter = (query.action === undefined ? {} : { action: query.action }) as Record<
        string,
        unknown
      >
      const [total, logs] = await Promise.all([
        AuditLogModel.countDocuments(filter as never),
        AuditLogModel.find(filter as never)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
      ])

      sendSuccess(
        res,
        logs.map((log) => ({
          id: log._id.toString(),
          actorName: log.actorName ?? null,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId ?? null,
          summary: log.summary ?? null,
          createdAt: log.createdAt.toISOString(),
        })),
        {
          pagination: buildPaginationMeta({ page: query.page, limit: query.limit, total }),
        },
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}

const rangeSchema = z.object({
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
})

function defaultRange(from?: string, to?: string): { start: Date; end: Date } {
  const end = to === undefined ? new Date() : new Date(to)
  const start =
    from === undefined ? new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000) : new Date(from)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    throw AppError.badRequest('Choose a valid date range.')
  }

  return { start, end }
}

const VALID_ORDER_MATCH = { status: { $nin: ['CANCELLED', 'RETURNED'] } }

export function createAdminAnalyticsRouter(): Router {
  const router = Router()

  router.get('/overview', async (_req, res, next) => {
    try {
      const now = new Date()
      const startOfToday = new Date(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: TIME_ZONE,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(now),
      )
      const start30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      const settings = await getSettings()

      const [today, last30, pending, pendingReviews, lowStock, customers] = await Promise.all([
        OrderModel.aggregate<{ orders: number; revenue: number }>([
          { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: startOfToday } } },
          { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$totals.totalMinor' } } },
        ]),
        OrderModel.aggregate<{ orders: number; revenue: number }>([
          { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start30 } } },
          { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$totals.totalMinor' } } },
        ]),
        OrderModel.countDocuments({
          status: { $in: ['PLACED', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'PACKED'] },
        }),
        ReviewModel.countDocuments({ status: 'PENDING' }),
        ProductModel.countDocuments({
          isActive: true,
          availableStock: { $lte: settings.lowStockThreshold },
        }),
        UserModel.countDocuments({ role: 'CUSTOMER', createdAt: { $gte: start30 } }),
      ])

      const todayStat = today[0]
      const monthStat = last30[0]

      sendSuccess(res, {
        today: {
          orders: todayStat?.orders ?? 0,
          revenueMinor: todayStat?.revenue ?? 0,
        },
        last30Days: {
          orders: monthStat?.orders ?? 0,
          revenueMinor: monthStat?.revenue ?? 0,
          averageOrderMinor:
            monthStat === undefined || monthStat.orders === 0
              ? 0
              : Math.round(monthStat.revenue / monthStat.orders),
        },
        pendingOrders: pending,
        pendingReviews,
        lowStockProducts: lowStock,
        newCustomers: customers,
        lowStockThreshold: settings.lowStockThreshold,
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/sales', async (req, res, next) => {
    try {
      const query = parse(rangeSchema, req.query)
      const { start, end } = defaultRange(query.from, query.to)

      const daily = await OrderModel.aggregate<{
        _id: string
        orders: number
        revenue: number
        units: number
      }>([
        { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TIME_ZONE },
            },
            orders: { $sum: 1 },
            revenue: { $sum: '$totals.totalMinor' },
            units: { $sum: { $sum: '$items.quantity' } },
          },
        },
        { $sort: { _id: 1 } },
      ])

      const monthly = new Map<string, { orders: number; revenueMinor: number; units: number }>()

      for (const day of daily) {
        const month = day._id.slice(0, 7)
        const entry = monthly.get(month) ?? { orders: 0, revenueMinor: 0, units: 0 }
        entry.orders += day.orders
        entry.revenueMinor += day.revenue
        entry.units += day.units
        monthly.set(month, entry)
      }

      sendSuccess(res, {
        daily: daily.map((day) => ({
          date: day._id,
          orders: day.orders,
          revenueMinor: day.revenue,
          units: day.units,
        })),
        monthly: [...monthly.entries()].map(([month, value]) => ({ month, ...value })),
        timeZone: TIME_ZONE,
        locale: BUSINESS_LOCALE,
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/products', async (req, res, next) => {
    try {
      const query = parse(rangeSchema, req.query)
      const { start, end } = defaultRange(query.from, query.to)

      const products = await OrderModel.aggregate<{
        _id: unknown
        name: string
        slug: string
        units: number
        revenue: number
        orders: number
      }>([
        { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start, $lte: end } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.productName' },
            slug: { $first: '$items.productSlug' },
            units: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotalMinor' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 50 },
      ])

      sendSuccess(
        res,
        products.map((product) => ({
          productId: String(product._id),
          name: product.name,
          slug: product.slug,
          units: product.units,
          revenueMinor: product.revenue,
          orders: product.orders,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/geography', async (req, res, next) => {
    try {
      const query = parse(rangeSchema, req.query)
      const { start, end } = defaultRange(query.from, query.to)

      const districts = await OrderModel.aggregate<{
        _id: string
        orders: number
        revenue: number
      }>([
        { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: '$address.district',
            orders: { $sum: 1 },
            revenue: { $sum: '$totals.totalMinor' },
          },
        },
        { $sort: { revenue: -1 } },
      ])

      const zones = await OrderModel.aggregate<{
        _id: string
        orders: number
        revenue: number
      }>([
        { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: '$deliveryZoneName',
            orders: { $sum: 1 },
            revenue: { $sum: '$totals.totalMinor' },
          },
        },
        { $sort: { revenue: -1 } },
      ])

      sendSuccess(res, {
        districts: districts.map((entry) => ({
          district: entry._id,
          orders: entry.orders,
          revenueMinor: entry.revenue,
        })),
        zones: zones.map((entry) => ({
          zone: entry._id,
          orders: entry.orders,
          revenueMinor: entry.revenue,
        })),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/customers', async (req, res, next) => {
    try {
      const query = parse(rangeSchema, req.query)
      const { start, end } = defaultRange(query.from, query.to)

      const [totals, repeat, top] = await Promise.all([
        UserModel.countDocuments({ role: 'CUSTOMER' }),
        OrderModel.aggregate<{ repeat: number }>([
          {
            $match: {
              ...VALID_ORDER_MATCH,
              createdAt: { $gte: start, $lte: end },
              userId: { $ne: null },
            },
          },
          { $group: { _id: '$userId', orders: { $sum: 1 } } },
          { $match: { orders: { $gte: 2 } } },
          { $count: 'repeat' },
        ]),
        OrderModel.aggregate<{
          _id: unknown
          name: string
          phone: string
          orders: number
          revenue: number
        }>([
          { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start, $lte: end } } },
          {
            $group: {
              _id: '$customer.phone',
              name: { $first: '$customer.fullName' },
              phone: { $first: '$customer.phone' },
              orders: { $sum: 1 },
              revenue: { $sum: '$totals.totalMinor' },
            },
          },
          { $sort: { revenue: -1 } },
          { $limit: 20 },
        ]),
      ])

      const activeInRange = await OrderModel.distinct('customer.phone', {
        ...VALID_ORDER_MATCH,
        createdAt: { $gte: start, $lte: end },
      } as never)

      sendSuccess(res, {
        totalCustomers: totals,
        activeCustomers: activeInRange.length,
        repeatCustomers: repeat[0]?.repeat ?? 0,
        repeatRate:
          activeInRange.length === 0
            ? 0
            : Math.round(((repeat[0]?.repeat ?? 0) / activeInRange.length) * 1000) / 10,
        topCustomers: top.map((entry) => ({
          name: entry.name,
          phone: entry.phone,
          orders: entry.orders,
          revenueMinor: entry.revenue,
        })),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/export', async (req, res, next) => {
    try {
      const query = parse(rangeSchema, req.query)
      const { start, end } = defaultRange(query.from, query.to)
      const orders = await OrderModel.find({
        createdAt: { $gte: start, $lte: end },
      } as never)
        .sort({ createdAt: -1 })
        .lean()

      const header = [
        'order_number',
        'created_at',
        'status',
        'payment_status',
        'customer',
        'phone',
        'district',
        'delivery_zone',
        'items',
        'subtotal_npr',
        'discount_npr',
        'delivery_npr',
        'total_npr',
      ]

      const escape = (value: string): string => `"${value.replace(/"/g, '""')}"`
      const rows = orders.map((order) =>
        [
          order.orderNumber,
          businessDateKey(order.createdAt),
          order.status,
          order.paymentStatus,
          order.customer.fullName,
          order.customer.phone,
          order.address.district,
          order.deliveryZoneName,
          String(order.items.reduce((total, item) => total + item.quantity, 0)),
          (order.totals.subtotalMinor / 100).toFixed(2),
          (order.totals.discountMinor / 100).toFixed(2),
          (order.totals.deliveryFeeMinor / 100).toFixed(2),
          (order.totals.totalMinor / 100).toFixed(2),
        ]
          .map((value) => escape(String(value)))
          .join(','),
      )

      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="swarika-orders-${businessDateKey(start)}-to-${businessDateKey(end)}.csv"`,
      )
      res.send(`\uFEFF${[header.join(','), ...rows].join('\r\n')}`)
    } catch (error) {
      next(error)
    }
  })

  return router
}
