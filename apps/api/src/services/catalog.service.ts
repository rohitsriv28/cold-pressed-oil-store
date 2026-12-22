import type { PaginationMeta } from '@swarika/shared'
import type { QueryFilter, SortOrder } from 'mongoose'
import { buildPaginationMeta, toPagination } from '@swarika/shared'
import { Types } from 'mongoose'
import { CategoryModel, ProductModel } from '../models/catalog.ts'

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

type LeanProduct = Record<string, unknown> & {
  _id: Types.ObjectId
  name: string
  slug: string
  shortDescription: string
  description: string
  categoryId: unknown
  images: Array<{ url: string; alt: string; displayOrder?: number }>
  variants: Array<{
    _id: Types.ObjectId
    sku: string
    label: string
    sizeMl: number
    priceMinor: number
    compareAtPriceMinor?: number | null
    onHand: number
    reserved: number
    isActive: boolean
  }>
  badges: string[]
  benefits: string[]
  ingredients?: string | null
  usage?: string | null
  storage?: string | null
  origin?: string | null
  isFeatured: boolean
  isActive: boolean
  ratingAverage: number
  ratingCount: number
  soldCount: number
  priceFromMinor: number
  availableStock: number
  seoTitle?: string | null
  seoDescription?: string | null
  createdAt: Date
  updatedAt: Date
  archivedAt?: Date | null
}

interface CategorySummary {
  id: string
  name: string
  slug: string
}

function readCategory(value: unknown): CategorySummary | null {
  if (value === null || value === undefined || typeof value !== 'object') {
    return null
  }

  const category = value as { _id?: Types.ObjectId; id?: string; name?: string; slug?: string }

  if (category.name === undefined || category.slug === undefined) {
    return null
  }

  return {
    id: category._id?.toString() ?? category.id ?? '',
    name: category.name,
    slug: category.slug,
  }
}

export interface PublicVariant {
  id: string
  sku: string
  label: string
  sizeMl: number
  priceMinor: number
  compareAtPriceMinor: number | null
  available: number
  inStock: boolean
}

export interface AdminVariant extends PublicVariant {
  onHand: number
  reserved: number
  isActive: boolean
}

export interface PublicProduct {
  id: string
  name: string
  slug: string
  shortDescription: string
  description: string
  category: CategorySummary | null
  images: Array<{ url: string; alt: string }>
  badges: string[]
  benefits: string[]
  ingredients: string | null
  usage: string | null
  storage: string | null
  origin: string | null
  isFeatured: boolean
  ratingAverage: number
  ratingCount: number
  soldCount: number
  priceFromMinor: number
  availableStock: number
  inStock: boolean
  variants: PublicVariant[]
  seoTitle: string | null
  seoDescription: string | null
}

export interface AdminProduct extends PublicProduct {
  isActive: boolean
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  variants: AdminVariant[]
}

function variantsOf(product: LeanProduct): LeanProduct['variants'] {
  return [...product.variants].sort((left, right) => left.sizeMl - right.sizeMl)
}

export function serializeProduct(product: LeanProduct): PublicProduct {
  const variants = variantsOf(product)
  const active = variants.filter((variant) => variant.isActive)

  return {
    id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    category: readCategory(product.categoryId),
    images: product.images
      .slice()
      .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
      .map((image) => ({ url: image.url, alt: image.alt })),
    badges: product.badges,
    benefits: product.benefits,
    ingredients: product.ingredients ?? null,
    usage: product.usage ?? null,
    storage: product.storage ?? null,
    origin: product.origin ?? null,
    isFeatured: product.isFeatured,
    ratingAverage: product.ratingAverage,
    ratingCount: product.ratingCount,
    soldCount: product.soldCount,
    priceFromMinor: product.priceFromMinor,
    availableStock: product.availableStock,
    inStock: active.some((variant) =>
      variant.isActive ? variant.onHand - variant.reserved > 0 : false,
    ),
    variants: active.map((variant) => ({
      id: variant._id.toString(),
      sku: variant.sku,
      label: variant.label,
      sizeMl: variant.sizeMl,
      priceMinor: variant.priceMinor,
      compareAtPriceMinor: variant.compareAtPriceMinor ?? null,
      available: Math.max(variant.onHand - variant.reserved, 0),
      inStock: variant.onHand - variant.reserved > 0,
    })),
    seoTitle: product.seoTitle ?? null,
    seoDescription: product.seoDescription ?? null,
  }
}

export function serializeAdminProduct(product: LeanProduct): AdminProduct {
  const publicShape = serializeProduct(product)

  return {
    ...publicShape,
    isActive: product.isActive,
    archivedAt: product.archivedAt?.toISOString() ?? null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    variants: variantsOf(product).map((variant) => ({
      id: variant._id.toString(),
      sku: variant.sku,
      label: variant.label,
      sizeMl: variant.sizeMl,
      priceMinor: variant.priceMinor,
      compareAtPriceMinor: variant.compareAtPriceMinor ?? null,
      available: Math.max(variant.onHand - variant.reserved, 0),
      inStock: variant.onHand - variant.reserved > 0,
      onHand: variant.onHand,
      reserved: variant.reserved,
      isActive: variant.isActive,
    })),
  }
}

export interface ProductListQuery {
  page: number
  limit: number
  search?: string
  category?: string
  minPrice?: number
  maxPrice?: number
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'name-asc' | 'rating'
  featured?: boolean
  inStock?: boolean
  includeInactive?: boolean
}

const SORT_MAP: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  'price-asc': { priceFromMinor: 1 },
  'price-desc': { priceFromMinor: -1 },
  'name-asc': { name: 1 },
  rating: { ratingAverage: -1, ratingCount: -1 },
}

export async function listProducts(query: ProductListQuery): Promise<{
  items: PublicProduct[] | AdminProduct[]
  pagination: PaginationMeta
}> {
  const { page, limit, skip } = toPagination({ page: query.page, limit: query.limit })
  const filter: QueryFilter<LeanProduct> = {}

  if (query.includeInactive !== true) {
    filter.isActive = true
  }

  if (query.category !== undefined && query.category.length > 0) {
    const category = await CategoryModel.findOne({ slug: query.category }).select('_id').lean()

    if (category === null) {
      return {
        items: [],
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      }
    }

    filter.categoryId = category._id
  }

  if (query.search !== undefined && query.search.trim().length > 0) {
    const pattern = new RegExp(escapeRegex(query.search.trim()), 'i')
    filter.$or = [
      { name: pattern },
      { shortDescription: pattern },
      { badges: pattern },
      { 'variants.sku': pattern },
    ]
  }

  if (query.featured === true) {
    filter.isFeatured = true
  }

  if (query.inStock === true) {
    filter.availableStock = { $gt: 0 }
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.priceFromMinor = {
      ...(query.minPrice === undefined ? {} : { $gte: query.minPrice }),
      ...(query.maxPrice === undefined ? {} : { $lte: query.maxPrice }),
    }
  }

  const [total, documents] = await Promise.all([
    ProductModel.countDocuments(filter),
    ProductModel.find(filter)
      .populate('categoryId', 'name slug')
      .sort(SORT_MAP[query.sort ?? 'newest'] ?? SORT_MAP.newest)
      .skip(skip)
      .limit(limit)
      .lean(),
  ])

  const items = documents.map((document) =>
    query.includeInactive === true
      ? serializeAdminProduct(document as unknown as LeanProduct)
      : serializeProduct(document as unknown as LeanProduct),
  )

  return { items, pagination: buildPaginationMeta({ page, limit, total }) }
}

export async function findProductBySlug(slug: string): Promise<LeanProduct | null> {
  const product = await ProductModel.findOne({ slug, isActive: true })
    .populate('categoryId', 'name slug')
    .lean()

  return product === null ? null : (product as unknown as LeanProduct)
}

export async function findProductById(id: string): Promise<LeanProduct | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null
  }

  const product = await ProductModel.findById(id).populate('categoryId', 'name slug').lean()

  return product === null ? null : (product as unknown as LeanProduct)
}

/** Recomputes derived sort/filter fields after variants change. */
export async function refreshProductAvailability(
  productId: Types.ObjectId | string,
): Promise<void> {
  await ProductModel.updateOne(
    { _id: productId },
    [
      {
        $set: {
          availableStock: {
            $sum: {
              $map: {
                input: '$variants',
                as: 'variant',
                in: { $max: [{ $subtract: ['$$variant.onHand', '$$variant.reserved'] }, 0] },
              },
            },
          },
          priceFromMinor: {
            $ifNull: [
              {
                $min: {
                  $map: {
                    input: {
                      $filter: {
                        input: '$variants',
                        as: 'variant',
                        cond: '$$variant.isActive',
                      },
                    },
                    as: 'variant',
                    in: '$$variant.priceMinor',
                  },
                },
              },
              0,
            ],
          },
        },
      },
    ],
    { updatePipeline: true },
  )
}

export async function findVariant(
  productId: Types.ObjectId | string,
  variantId: Types.ObjectId | string,
): Promise<{
  product: LeanProduct
  variant: LeanProduct['variants'][number]
} | null> {
  const product = await ProductModel.findById(productId).lean()

  if (product === null) {
    return null
  }

  const lean = product as unknown as LeanProduct
  const variant = lean.variants.find((entry) => entry._id.toString() === variantId.toString())

  return variant === undefined ? null : { product: lean, variant }
}
