import type { PaginationMeta } from '@swarika/shared'
import type { ApiError } from '@/lib/api'
import { useCallback, useEffect, useState } from 'react'
import { request } from '@/lib/api'

interface ApiState<T> {
  data: T | null
  meta: { requestId: string | null; pagination?: PaginationMeta } | undefined
  error: ApiError | null
  loading: boolean
  reload: () => void
}

/** Small fetch hook with cancellation and manual reload. */
export function useApi<T>(path: string | null, deps: readonly unknown[] = []): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [meta, setMeta] = useState<ApiState<T>['meta']>(undefined)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(path !== null)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => {
    setNonce((value) => value + 1)
  }, [])

  useEffect(() => {
    if (path === null) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void request<T>(path)
      .then((result) => {
        if (!cancelled) {
          setData(result.data)
          setMeta(result.meta)
          setError(null)
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught as ApiError)
          setData(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce, ...deps])

  return { data, meta, error, loading, reload }
}
