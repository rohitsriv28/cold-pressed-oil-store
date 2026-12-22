import type { ReactNode } from 'react'
import type { Owner } from '@/lib/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { refreshSession, request, setAccessToken } from '@/lib/api'

interface AuthContextValue {
  owner: Owner | null
  initialising: boolean
  login: (phone: string, password: string) => Promise<void>
  logout: () => Promise<void>
  reload: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [owner, setOwner] = useState<Owner | null>(null)
  const [initialising, setInitialising] = useState(true)

  const loadOwner = useCallback(async () => {
    const refreshed = await refreshSession()

    if (!refreshed) {
      setOwner(null)
      return
    }

    try {
      const { data } = await request<{ user: Owner }>('/auth/me')

      if (data.user.role !== 'OWNER' || data.user.status !== 'ACTIVE') {
        setOwner(null)
        setAccessToken(null)
        return
      }

      setOwner(data.user)
    } catch {
      setOwner(null)
      setAccessToken(null)
    }
  }, [])

  useEffect(() => {
    void loadOwner().finally(() => {
      setInitialising(false)
    })
  }, [loadOwner])

  const login = useCallback(async (phone: string, password: string) => {
    const { data } = await request<{ user: Owner; accessToken: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ phone, password }) },
      { retryOnUnauthorized: false },
    )

    if (data.user.role !== 'OWNER') {
      setAccessToken(null)
      throw new Error('This account does not have store-owner access.')
    }

    setAccessToken(data.accessToken)
    setOwner(data.user)
  }, [])

  const logout = useCallback(async () => {
    await request('/auth/logout', { method: 'POST' }, { retryOnUnauthorized: false }).catch(
      () => undefined,
    )
    setAccessToken(null)
    setOwner(null)
  }, [])

  const value = useMemo(
    () => ({ owner, initialising, login, logout, reload: loadOwner }),
    [owner, initialising, login, logout, loadOwner],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
