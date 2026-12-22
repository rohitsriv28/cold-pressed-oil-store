import type { PaginationMeta } from './envelope.js'
import { z } from 'zod'
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './constants.js'

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
})

export type PaginationQuery = z.infer<typeof paginationQuerySchema>

export interface Pagination {
  page: number
  limit: number
  skip: number
}

export interface PaginationMetaInput {
  page: number
  limit: number
  total: number
}

export function toPagination(query: PaginationQuery): Pagination {
  return {
    page: query.page,
    limit: query.limit,
    skip: (query.page - 1) * query.limit,
  }
}

export function buildPaginationMeta({ page, limit, total }: PaginationMetaInput): PaginationMeta {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  }
}
