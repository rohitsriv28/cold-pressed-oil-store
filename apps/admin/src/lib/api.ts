import type { PaginationMeta } from '@swarika/shared'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly fields: Record<string, string[]> | undefined

  constructor(status: number, code: string, message: string, fields?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

interface Envelope<T> {
  success: boolean
  data?: T
  error?: { code: string; message: string; fields?: Record<string, string[]> }
  meta?: { requestId: string | null; pagination?: PaginationMeta }
}

const BASE_URL = '/api/v1'

let accessToken: string | null = null
let refreshPromise: Promise<boolean> | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

async function parseResponse<T>(
  response: Response,
): Promise<{ data: T; meta?: Envelope<T>['meta'] }> {
  const payload = (await response.json().catch(() => null)) as Envelope<T> | null

  if (!response.ok || payload === null || payload.success !== true) {
    const error = payload?.error

    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'Something went wrong. Please try again.',
      error?.fields,
    )
  }

  return { data: payload.data as T, meta: payload.meta }
}

async function rawRequest<T>(
  path: string,
  init: RequestInit,
): Promise<{ data: T; meta?: Envelope<T>['meta'] }> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(accessToken === null ? {} : { Authorization: `Bearer ${accessToken}` }),
      ...init.headers,
    },
  })

  return parseResponse<T>(response)
}

export async function refreshSession(): Promise<boolean> {
  if (refreshPromise !== null) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        setAccessToken(null)
        return false
      }

      const payload = (await response.json()) as Envelope<{ accessToken: string }>

      if (payload.success !== true || payload.data === undefined) {
        setAccessToken(null)
        return false
      }

      setAccessToken(payload.data.accessToken)
      return true
    } catch {
      setAccessToken(null)
      return false
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
  options: { retryOnUnauthorized?: boolean } = {},
): Promise<{ data: T; meta?: Envelope<T>['meta'] }> {
  try {
    return await rawRequest<T>(path, init)
  } catch (error) {
    const shouldRetry =
      error instanceof ApiError &&
      error.status === 401 &&
      options.retryOnUnauthorized !== false &&
      !path.startsWith('/auth/')

    if (!shouldRetry) {
      throw error
    }

    const refreshed = await refreshSession()

    if (!refreshed) {
      throw error
    }

    return rawRequest<T>(path, init)
  }
}

export function jsonBody(value: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(value) }
}

export function patchBody(value: unknown): RequestInit {
  return { method: 'PATCH', body: JSON.stringify(value) }
}

async function download(path: string, fallbackName: string): Promise<void> {
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    headers: accessToken === null ? {} : { Authorization: `Bearer ${accessToken}` },
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as Envelope<unknown> | null
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'INTERNAL_ERROR',
      payload?.error?.message ?? 'The file could not be downloaded.',
    )
  }

  const disposition = response.headers.get('content-disposition') ?? ''
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = match?.[1] ?? fallbackName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function downloadInvoice(orderId: string, orderNumber: string): Promise<void> {
  return download(`/admin/orders/${orderId}/invoice`, `Swarika-${orderNumber}.pdf`)
}

export function downloadSalesCsv(from: string, to: string): Promise<void> {
  return download(
    `/admin/analytics/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    'swarika-orders.csv',
  )
}

export async function uploadImage(
  dataUrl: string,
  alt?: string,
): Promise<{ url: string; publicId: string | null }> {
  const { data } = await request<{ url: string; publicId: string | null }>('/admin/uploads', {
    method: 'POST',
    body: JSON.stringify({ dataUrl, ...(alt === undefined ? {} : { alt }) }),
  })

  return data
}
