import type { ApiMeta, ErrorCode, ErrorFields, PaginationMeta } from '@swarika/shared'
import type { Response } from 'express'

export function requestIdOf(res: Response): string | null {
  const requestId: unknown = res.locals.requestId

  return typeof requestId === 'string' ? requestId : null
}

function buildMeta(res: Response, pagination?: PaginationMeta): ApiMeta {
  const meta: ApiMeta = { requestId: requestIdOf(res) }

  if (pagination !== undefined) {
    meta.pagination = pagination
  }

  return meta
}

export interface SuccessOptions {
  readonly status?: number
  readonly pagination?: PaginationMeta
}

/** TRD §6.3 success envelope. */
export function sendSuccess<T>(res: Response, data: T, options: SuccessOptions = {}): void {
  res.status(options.status ?? 200).json({
    success: true,
    data,
    meta: buildMeta(res, options.pagination),
  })
}

/** TRD §6.3 error envelope. */
export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  fields?: ErrorFields,
): void {
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(fields === undefined ? {} : { fields }),
    },
    meta: buildMeta(res),
  })
}
