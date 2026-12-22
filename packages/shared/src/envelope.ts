import type { ErrorCode, ErrorFields } from './errors.js'

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface ApiMeta {
  requestId: string | null
  pagination?: PaginationMeta
}

export interface ApiSuccess<T> {
  success: true
  data: T
  meta: ApiMeta
}

export interface ApiError {
  success: false
  error: {
    code: ErrorCode
    message: string
    fields?: ErrorFields
  }
  meta: ApiMeta
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError
