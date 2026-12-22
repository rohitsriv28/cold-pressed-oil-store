import type { AppConfig } from '../config/env.ts'
import { DEFAULT_PAGE_SIZE } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import { currentUser, optionalAuth, requireAuth } from '../middleware/auth.ts'
import { authRateLimiter } from '../middleware/rate-limit.ts'
import { CategoryModel } from '../models/catalog.ts'
import { OrderModel } from '../models/order.ts'
import { findProductBySlug, listProducts, serializeProduct } from '../services/catalog.service.ts'
import { hasPurchased, listApprovedReviews, submitReview } from '../services/review.service.ts'

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'name-asc', 'rating']).optional(),
  featured: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((value) => value === true || value === 'true')
    .optional(),
  inStock: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((value) => value === true || value === 'true')
    .optional(),
})

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10, 'Write at least 10 characters.').max(2000),
})

export function createProductRouter(config: AppConfig): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const query = parse(listQuerySchema, req.query)
      const result = await listProducts(query)

      sendSuccess(res, result.items, { pagination: result.pagination })
    } catch (error) {
      next(error)
    }
  })

  router.get('/featured', async (_req, res, next) => {
    try {
      const result = await listProducts({ page: 1, limit: 8, featured: true, sort: 'newest' })

      sendSuccess(res, result.items)
    } catch (error) {
      next(error)
    }
  })

  router.get('/filters', async (_req, res, next) => {
    try {
      const categories = await CategoryModel.find({ isActive: true })
        .sort({ displayOrder: 1, name: 1 })
        .lean()

      const bounds = await listProducts({ page: 1, limit: 1, includeInactive: false })

      sendSuccess(res, {
        categories: categories.map((category) => ({
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
        })),
        priceBounds: {
          min: 0,
          max: Math.max(
            100_000,
            ...bounds.items.map((item) => ('priceFromMinor' in item ? item.priceFromMinor : 0)),
          ),
        },
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:slug', async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const product = await findProductBySlug(slug)

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      const related = await listProducts({
        page: 1,
        limit: 4,
        category: (product.categoryId as { slug?: string } | null)?.slug ?? undefined,
      })

      sendSuccess(res, {
        product: serializeProduct(product),
        related: related.items.filter((item) => item.slug !== slug).slice(0, 4),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:slug/reviews', async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const page = Number(req.query.page ?? 1) || 1
      const limit = Math.min(Number(req.query.limit ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE, 50)
      const product = await findProductBySlug(slug)

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      const result = await listApprovedReviews(product._id.toString(), page, limit)

      sendSuccess(res, result.items, { pagination: result.pagination })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:slug/review-eligibility', optionalAuth(config), async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const user = currentUser(res)

      if (user === undefined) {
        sendSuccess(res, { eligible: false, reason: 'SIGN_IN_REQUIRED' })
        return
      }

      const product = await findProductBySlug(slug)

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      const order = await OrderModel.findOne({
        userId: user.id,
        status: 'DELIVERED',
        'items.productId': product._id,
      })
        .sort({ createdAt: -1 })
        .select('_id')
        .lean()

      sendSuccess(res, {
        eligible: order !== null && (await hasPurchased(user.id, product._id.toString())),
        reason: order === null ? 'PURCHASE_REQUIRED' : null,
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:slug/reviews', requireAuth(config), authRateLimiter, async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const body = parse(reviewSchema, req.body)
      const user = currentUser(res)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const product = await findProductBySlug(slug)

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      const order = await OrderModel.findOne({
        userId: user.id,
        status: 'DELIVERED',
        'items.productId': product._id,
      })
        .sort({ createdAt: -1 })
        .select('_id')
        .lean()

      if (order === null) {
        throw AppError.forbidden('Only customers with a delivered order can review this product.')
      }

      await submitReview(user.id, user.fullName, product._id.toString(), order._id.toString(), body)

      sendSuccess(
        res,
        { message: 'Thank you. Your review is awaiting moderation.' },
        { status: 201 },
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}

export function createCategoryRouter(): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      const categories = await CategoryModel.find({ isActive: true })
        .sort({ displayOrder: 1, name: 1 })
        .lean()

      sendSuccess(
        res,
        categories.map((category) => ({
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
          description: category.description ?? null,
          imageUrl: category.imageUrl ?? null,
          imageAlt: category.imageAlt ?? null,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/:slug', async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const category = await CategoryModel.findOne({ slug, isActive: true }).lean()

      if (category === null) {
        throw AppError.notFound('Category not found.')
      }

      const result = await listProducts({ page: 1, limit: 12, category: slug })

      sendSuccess(res, {
        category: {
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
          description: category.description ?? null,
          imageUrl: category.imageUrl ?? null,
        },
        products: result.items,
        pagination: result.pagination,
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}
