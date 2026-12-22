import type { PaginationMeta, ReviewStatus } from '@swarika/shared'
import { buildPaginationMeta, toPagination } from '@swarika/shared'
import { Types } from 'mongoose'
import { AppError } from '../http/errors.ts'
import { ProductModel } from '../models/catalog.ts'
import { OrderModel } from '../models/order.ts'
import { ReviewModel } from '../models/review.ts'

export interface PublicReview {
  id: string
  rating: number
  title: string | null
  body: string
  customerName: string
  createdAt: string
}

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0] ?? 'Customer'
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1]?.[0] ?? ''}.` : ''

  return `${first}${lastInitial}`
}

export async function listApprovedReviews(
  productId: string,
  page: number,
  limit: number,
): Promise<{ items: PublicReview[]; pagination: PaginationMeta }> {
  const { skip } = toPagination({ page, limit })
  const filter = { productId: new Types.ObjectId(productId), status: 'APPROVED' as const }
  const [total, documents] = await Promise.all([
    ReviewModel.countDocuments(filter as never),
    ReviewModel.find(filter as never)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ])

  return {
    items: documents.map((review) => ({
      id: review._id.toString(),
      rating: review.rating,
      title: review.title ?? null,
      body: review.body,
      customerName: maskName(review.customerName),
      createdAt: review.createdAt.toISOString(),
    })),
    pagination: buildPaginationMeta({ page, limit, total }),
  }
}

/** A review requires a delivered order containing the product. */
export async function hasPurchased(userId: string, productId: string): Promise<boolean> {
  const count = await OrderModel.countDocuments({
    userId: new Types.ObjectId(userId),
    status: 'DELIVERED',
    'items.productId': new Types.ObjectId(productId),
  })

  return count > 0
}

export interface ReviewInput {
  rating: number
  title?: string
  body: string
}

export async function submitReview(
  userId: string,
  customerName: string,
  productId: string,
  orderId: string,
  input: ReviewInput,
): Promise<void> {
  const existing = await ReviewModel.findOne({
    productId: new Types.ObjectId(productId),
    userId: new Types.ObjectId(userId),
  })

  if (existing === null) {
    await ReviewModel.create({
      productId,
      userId,
      orderId,
      customerName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      status: 'PENDING',
    })
    return
  }

  existing.rating = input.rating
  existing.title = input.title
  existing.body = input.body
  existing.orderId = new Types.ObjectId(orderId)
  existing.customerName = customerName
  existing.status = 'PENDING'
  existing.moderatedAt = undefined
  existing.moderatedBy = undefined
  await existing.save()
}

export async function moderateReview(
  reviewId: string,
  status: Exclude<ReviewStatus, 'PENDING'>,
  moderatorId: string,
  adminNote?: string,
): Promise<void> {
  const review = await ReviewModel.findById(reviewId)

  if (review === null) {
    throw AppError.notFound('Review not found.')
  }

  review.status = status
  review.adminNote = adminNote
  review.moderatedAt = new Date()
  review.moderatedBy = new Types.ObjectId(moderatorId)
  await review.save()

  await recomputeProductRating(review.productId.toString())
}

export async function recomputeProductRating(productId: string): Promise<void> {
  const [aggregate] = await ReviewModel.aggregate<{ average: number; count: number }>([
    { $match: { productId: new Types.ObjectId(productId), status: 'APPROVED' } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])

  await ProductModel.updateOne(
    { _id: productId },
    {
      $set: {
        ratingAverage: aggregate === undefined ? 0 : Math.round(aggregate.average * 10) / 10,
        ratingCount: aggregate?.count ?? 0,
      },
    },
  )
}

export async function listReviewsForAdmin(options: {
  status?: ReviewStatus
  productId?: string
  page: number
  limit: number
}): Promise<{ items: unknown[]; pagination: PaginationMeta }> {
  const { skip } = toPagination({ page: options.page, limit: options.limit })
  const filter: Record<string, unknown> = {}

  if (options.status !== undefined) {
    filter.status = options.status
  }

  if (options.productId !== undefined) {
    filter.productId = new Types.ObjectId(options.productId)
  }

  const [total, documents] = await Promise.all([
    ReviewModel.countDocuments(filter),
    ReviewModel.find(filter)
      .populate('productId', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(options.limit)
      .lean(),
  ])

  return {
    items: documents.map((review) => ({
      id: review._id.toString(),
      rating: review.rating,
      title: review.title ?? null,
      body: review.body,
      customerName: review.customerName,
      status: review.status,
      adminNote: review.adminNote ?? null,
      product:
        typeof review.productId === 'object' && review.productId !== null
          ? {
              id: (review.productId as { _id: Types.ObjectId })._id.toString(),
              name: (review.productId as { name?: string }).name ?? '',
              slug: (review.productId as { slug?: string }).slug ?? '',
            }
          : null,
      createdAt: review.createdAt.toISOString(),
    })),
    pagination: buildPaginationMeta({ page: options.page, limit: options.limit, total }),
  }
}
