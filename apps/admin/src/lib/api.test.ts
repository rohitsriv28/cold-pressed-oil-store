import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, getAccessToken, request, setAccessToken } from './api'

function jsonResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as unknown as Response
}

function envelope<T>(data: T): { success: true; data: T } {
  return { success: true, data }
}

describe('admin API client', () => {
  beforeEach(() => {
    setAccessToken(null)
    vi.unstubAllGlobals()
  })

  it('unwraps the response envelope and sends the bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(envelope({ id: 'order-1' })))
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken('token-abc')

    const result = await request<{ id: string }>('/admin/orders/order-1')

    expect(result.data.id).toBe('order-1')

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/admin/orders/order-1')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-abc')
  })

  it('raises a typed error carrying server validation fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Please check the highlighted fields.',
              fields: { phone: ['Enter a valid Nepalese mobile number.'] },
            },
          },
          422,
        ),
      ),
    )

    await expect(request('/admin/customers')).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
      fields: { phone: ['Enter a valid Nepalese mobile number.'] },
    })
  })

  it('refreshes once on a 401 and retries the original request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401),
      )
      .mockResolvedValueOnce(jsonResponse(envelope({ accessToken: 'fresh-token' })))
      .mockResolvedValueOnce(jsonResponse(envelope({ items: [] })))

    vi.stubGlobal('fetch', fetchMock)

    const result = await request<{ items: unknown[] }>('/admin/orders')

    expect(result.data.items).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(getAccessToken()).toBe('fresh-token')

    const lastInit = fetchMock.mock.calls[2]?.[1] as RequestInit
    expect((lastInit.headers as Record<string, string>).Authorization).toBe('Bearer fresh-token')
  })

  it('propagates the original failure when the refresh cannot recover', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401),
      )
      .mockResolvedValueOnce(jsonResponse({ success: false }, 401))

    vi.stubGlobal('fetch', fetchMock)

    await expect(request('/admin/orders')).rejects.toBeInstanceOf(ApiError)
    expect(getAccessToken()).toBeNull()
  })
})
