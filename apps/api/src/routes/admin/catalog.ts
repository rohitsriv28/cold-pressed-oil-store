import type { PaginationMeta } from '@swarika/shared'
import { buildPaginationMeta, toPagination } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { currentUser } from '../../middleware/auth.ts'
import { CategoryModel, ProductModel } from '../../models/catalog.ts'
import { InventoryMovementModel } from '../../models/inventory.ts'
import { getSettings } from '../../models/settings.ts'
import { recordAudit } from '../../services/audit.service.ts'
import {
  escapeRegex,
  listProducts,
  refreshProductAvailability,
  serializeAdminProduct,
  slugify,
} from '../../services/catalog.service.ts'
import { adjustStock } from '../../services/inventory.service.ts'

const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  imageAlt: z.string().trim().max(200).optional(),
  displayOrder: z.coerce.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
})

const variantInputSchema = z.object({
  id: z
    .string()
    .regex(/^[a-f\d]{24}$/i)
    .optional(),
  sku: z.string().trim().min(2).max(60),
  label: z.string().trim().min(1).max(60),
  sizeMl: z.coerce.number().int().min(1).max(100_000),
  priceMinor: z.coerce.number().int().min(0).max(100_000_000),
  compareAtPriceMinor: z.coerce.number().int().min(0).max(100_000_000).optional(),
  onHand: z.coerce.number().int().min(0).max(1_000_000).optional(),
  isActive: z.boolean().optional(),
})

const imageSchema = z.object({
  url: z.string().trim().min(1).max(1000),
  alt: z.string().trim().min(1).max(200),
  displayOrder: z.coerce.number().int().min(0).optional(),
})

const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(120).optional(),
  shortDescription: z.string().trim().min(10).max(300),
  description: z.string().trim().min(20).max(10_000),
  categoryId: z.string().regex(/^[a-f\d]{24}$/i),
  images: z.array(imageSchema).max(8).default([]),
  variants: z.array(variantInputSchema).min(1).max(20),
  badges: z.array(z.string().trim().max(40)).max(10).default([]),
  ingredients: z.string().trim().max(2000).optional(),
  benefits: z.array(z.string().trim().max(200)).max(20).default([]),
  usage: z.string().trim().max(2000).optional(),
  storage: z.string().trim().max(1000).optional(),
  origin: z.string().trim().max(200).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
})

const productUpdateSchema = productSchema.partial().extend({
  archived: z.boolean().optional(),
})

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || 'item'
  let candidate = root
  let suffix = 2

  for (;;) {
    const clash = await ProductModel.findOne({ slug: candidate }).select('_id').lean()

    if (clash === null || clash._id.toString() === excludeId) {
      return candidate
    }

    candidate = `${root}-${suffix}`
    suffix += 1
  }
}

async function uniqueCategorySlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || 'category'
  let candidate = root
  let suffix = 2

  for (;;) {
    const clash = await CategoryModel.findOne({ slug: candidate }).select('_id').lean()

    if (clash === null || clash._id.toString() === excludeId) {
      return candidate
    }

    candidate = `${root}-${suffix}`
    suffix += 1
  }
}

export function createAdminCatalogRouter(): Router {
  const router = Router()

  router.get('/categories', async (_req, res, next) => {
    try {
      const categories = await CategoryModel.find().sort({ displayOrder: 1, name: 1 }).lean()
      const counts = await ProductModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      ])
      const countById = new Map(counts.map((entry) => [entry._id.toString(), entry.count]))

      sendSuccess(
        res,
        categories.map((category) => ({
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
          description: category.description ?? null,
          imageUrl: category.imageUrl ?? null,
          imageAlt: category.imageAlt ?? null,
          displayOrder: category.displayOrder,
          isActive: category.isActive,
          seoTitle: category.seoTitle ?? null,
          seoDescription: category.seoDescription ?? null,
          productCount: countById.get(category._id.toString()) ?? 0,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/categories', async (req, res, next) => {
    try {
      const body = parse(categorySchema, req.body)
      const slug = await uniqueCategorySlug(body.slug ?? body.name)
      const category = await CategoryModel.create({ ...body, slug })

      await recordAudit(req, {
        action: 'PRODUCT_UPDATED',
        entityType: 'Category',
        entityId: category.id,
        summary: `Category "${category.name}" created`,
      })

      sendSuccess(res, { id: category.id, slug: category.slug }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/categories/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const body = parse(categorySchema.partial(), req.body)
      const category = await CategoryModel.findById(id)

      if (category === null) {
        throw AppError.notFound('Category not found.')
      }

      if (body.name !== undefined && body.slug === undefined) {
        category.slug = await uniqueCategorySlug(body.name, id)
      } else if (body.slug !== undefined) {
        category.slug = await uniqueCategorySlug(body.slug, id)
      }

      Object.assign(category, { ...body, slug: category.slug })
      await category.save()

      sendSuccess(res, { id: category.id, slug: category.slug })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/categories/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const products = await ProductModel.countDocuments({ categoryId: id })

      if (products > 0) {
        throw AppError.conflict(
          'This category still contains products. Move or archive them before deleting it.',
        )
      }

      const category = await CategoryModel.findByIdAndDelete(id)

      if (category === null) {
        throw AppError.notFound('Category not found.')
      }

      sendSuccess(res, { message: 'Category deleted.' })
    } catch (error) {
      next(error)
    }
  })

  router.get('/products', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          search: z.string().trim().max(120).optional(),
          category: z.string().trim().max(120).optional(),
          sort: z.enum(['newest', 'price-asc', 'price-desc', 'name-asc']).optional(),
        }),
        req.query,
      )

      const result = await listProducts({ ...query, includeInactive: true })

      sendSuccess(res, result.items, { pagination: result.pagination })
    } catch (error) {
      next(error)
    }
  })

  router.post('/products', async (req, res, next) => {
    try {
      const body = parse(productSchema, req.body)
      const category = await CategoryModel.findById(body.categoryId)

      if (category === null) {
        throw AppError.badRequest('Choose an existing category.')
      }

      const slug = await uniqueSlug(body.slug ?? body.name)
      const product = await ProductModel.create({
        ...body,
        slug,
        variants: body.variants.map((variant) => ({
          sku: variant.sku.toUpperCase(),
          label: variant.label,
          sizeMl: variant.sizeMl,
          priceMinor: variant.priceMinor,
          compareAtPriceMinor: variant.compareAtPriceMinor,
          onHand: variant.onHand ?? 0,
          reserved: 0,
          isActive: variant.isActive ?? true,
        })),
      })

      await refreshProductAvailability(product.id)

      await recordAudit(req, {
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: product.id,
        summary: `Product "${product.name}" created`,
      })

      const populated = await ProductModel.findById(product.id)
        .populate('categoryId', 'name slug')
        .lean()

      sendSuccess(res, serializeAdminProduct(populated as never), { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.get('/products/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const product = await ProductModel.findById(id).populate('categoryId', 'name slug').lean()

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      sendSuccess(res, serializeAdminProduct(product as never))
    } catch (error) {
      next(error)
    }
  })

  router.patch('/products/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const body = parse(productUpdateSchema, req.body)
      const product = await ProductModel.findById(id)

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      if (body.description !== undefined) product.description = body.description
      if (body.shortDescription !== undefined) product.shortDescription = body.shortDescription
      if (body.name !== undefined) {
        product.name = body.name
        product.slug = await uniqueSlug(body.slug ?? body.name, id)
      } else if (body.slug !== undefined) {
        product.slug = await uniqueSlug(body.slug, id)
      }
      if (body.categoryId !== undefined) product.categoryId = body.categoryId as never
      if (body.images !== undefined) product.images = body.images as never
      if (body.badges !== undefined) product.badges = body.badges
      if (body.benefits !== undefined) product.benefits = body.benefits
      if (body.ingredients !== undefined) product.ingredients = body.ingredients
      if (body.usage !== undefined) product.usage = body.usage
      if (body.storage !== undefined) product.storage = body.storage
      if (body.origin !== undefined) product.origin = body.origin
      if (body.isFeatured !== undefined) product.isFeatured = body.isFeatured
      if (body.isActive !== undefined) product.isActive = body.isActive
      if (body.seoTitle !== undefined) product.seoTitle = body.seoTitle
      if (body.seoDescription !== undefined) product.seoDescription = body.seoDescription

      if (body.archived === true) {
        product.isActive = false
        product.archivedAt = new Date()
      }

      if (body.variants !== undefined) {
        const existingById = new Map(
          product.variants.map((variant) => [variant._id.toString(), variant]),
        )

        product.set(
          'variants',
          body.variants.map((variant) => {
            const existing = variant.id === undefined ? undefined : existingById.get(variant.id)

            return {
              ...(existing === undefined
                ? { reserved: 0, onHand: variant.onHand ?? 0 }
                : {
                    onHand: variant.onHand ?? existing.onHand,
                    reserved: existing.reserved,
                  }),
              sku: variant.sku.toUpperCase(),
              label: variant.label,
              sizeMl: variant.sizeMl,
              priceMinor: variant.priceMinor,
              compareAtPriceMinor: variant.compareAtPriceMinor,
              isActive: variant.isActive ?? true,
              ...(variant.id === undefined ? {} : { _id: variant.id }),
            }
          }),
        )
      }

      await product.save()
      await refreshProductAvailability(product.id)

      await recordAudit(req, {
        action: 'PRODUCT_UPDATED',
        entityType: 'Product',
        entityId: product.id,
        summary: `Product "${product.name}" updated`,
      })

      const populated = await ProductModel.findById(product.id)
        .populate('categoryId', 'name slug')
        .lean()

      sendSuccess(res, serializeAdminProduct(populated as never))
    } catch (error) {
      next(error)
    }
  })

  router.delete('/products/:id', async (req, res, next) => {
    try {
      const { id } = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }), req.params)
      const product = await ProductModel.findByIdAndUpdate(
        id,
        { isActive: false, archivedAt: new Date() },
        { returnDocument: 'after' },
      )

      if (product === null) {
        throw AppError.notFound('Product not found.')
      }

      await recordAudit(req, {
        action: 'PRODUCT_ARCHIVED',
        entityType: 'Product',
        entityId: id,
        summary: `Product "${product.name}" archived`,
      })

      sendSuccess(res, { message: 'Product archived.' })
    } catch (error) {
      next(error)
    }
  })

  router.get('/inventory', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          search: z.string().trim().max(120).optional(),
          lowStock: z
            .union([z.boolean(), z.enum(['true', 'false'])])
            .transform((value) => value === true || value === 'true')
            .optional(),
        }),
        req.query,
      )
      const settings = await getSettings()
      const { skip } = toPagination({ page: query.page, limit: query.limit })

      const filter: Record<string, unknown> = { isActive: true }

      if (query.search !== undefined && query.search.length > 0) {
        const pattern = new RegExp(escapeRegex(query.search), 'i')
        filter.$or = [{ name: pattern }, { 'variants.sku': pattern }]
      }

      const products = await ProductModel.find(filter).sort({ name: 1 }).lean()
      const rows = products.flatMap((product) =>
        product.variants
          .filter((variant) => variant.isActive)
          .map((variant) => ({
            productId: product._id.toString(),
            productName: product.name,
            variantId: variant._id.toString(),
            sku: variant.sku,
            label: variant.label,
            onHand: variant.onHand,
            reserved: variant.reserved,
            available: Math.max(variant.onHand - variant.reserved, 0),
            lowStock: variant.onHand - variant.reserved <= settings.lowStockThreshold,
            updatedAt: product.updatedAt.toISOString(),
          })),
      )

      const filtered = query.lowStock === true ? rows.filter((row) => row.lowStock) : rows
      const total = filtered.length
      const page = query.limit > 0 ? filtered.slice(skip, skip + query.limit) : []
      const pagination: PaginationMeta = buildPaginationMeta({
        page: query.page,
        limit: query.limit,
        total,
      })

      sendSuccess(
        res,
        { items: page, lowStockThreshold: settings.lowStockThreshold },
        { pagination },
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/inventory/:productId/:variantId/adjust', async (req, res, next) => {
    try {
      const params = parse(
        z.object({
          productId: z.string().regex(/^[a-f\d]{24}$/i),
          variantId: z.string().regex(/^[a-f\d]{24}$/i),
        }),
        req.params,
      )
      const body = parse(
        z.object({
          type: z.enum(['STOCK_RECEIVED', 'STOCK_ADJUSTED', 'WASTE']),
          quantity: z.coerce.number().int(),
          reason: z.string().trim().max(300).optional(),
        }),
        req.body,
      )
      const user = currentUser(res)

      await adjustStock({
        productId: params.productId,
        variantId: params.variantId,
        type: body.type,
        quantity: body.quantity,
        reason: body.reason,
        actorId: user?.id,
      })

      await refreshProductAvailability(params.productId)

      await recordAudit(req, {
        action: 'INVENTORY_ADJUSTED',
        entityType: 'Inventory',
        entityId: params.variantId,
        summary: `${body.type} ${body.quantity}`,
        metadata: { productId: params.productId, reason: body.reason },
      })

      sendSuccess(res, { message: 'Stock updated.' })
    } catch (error) {
      next(error)
    }
  })

  router.get('/inventory/:productId/:variantId/movements', async (req, res, next) => {
    try {
      const params = parse(
        z.object({
          productId: z.string().regex(/^[a-f\d]{24}$/i),
          variantId: z.string().regex(/^[a-f\d]{24}$/i),
        }),
        req.params,
      )
      const movements = await InventoryMovementModel.find({ variantId: params.variantId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean()

      sendSuccess(
        res,
        movements.map((movement) => ({
          id: movement._id.toString(),
          type: movement.type,
          quantity: movement.quantity,
          onHandAfter: movement.onHandAfter,
          reservedAfter: movement.reservedAfter,
          reason: movement.reason ?? null,
          createdAt: movement.createdAt.toISOString(),
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}
