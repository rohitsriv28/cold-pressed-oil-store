import type { ReactNode } from 'react'
import type { PublicUser, SessionPayload } from '@/lib/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { refreshSession, request, setAccessToken } from '@/lib/api'

interface AuthContextValue {
  user: PublicUser | null
  initialising: boolean
  login: (phone: string, password: string) => Promise<void>
  register: (input: {
    phone: string
    password: string
    fullName: string
    email?: string
  }) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (input: { fullName?: string; email?: string | null }) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  reload: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [initialising, setInitialising] = useState(true)

  const loadUser = useCallback(async () => {
    const refreshed = await refreshSession()

    if (!refreshed) {
      setUser(null)
      return
    }

    try {
      const { data } = await request<{ user: PublicUser }>('/auth/me')
      setUser(data.user)
    } catch {
      setUser(null)
      setAccessToken(null)
    }
  }, [])

  useEffect(() => {
    void loadUser().finally(() => {
      setInitialising(false)
    })
  }, [loadUser])

  const login = useCallback(async (phone: string, password: string) => {
    const { data } = await request<SessionPayload>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ phone, password }) },
      { retryOnUnauthorized: false },
    )

    setAccessToken(data.accessToken)
    setUser(data.user)
  }, [])

  const register = useCallback(
    async (input: { phone: string; password: string; fullName: string; email?: string }) => {
      const { data } = await request<SessionPayload>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(input) },
        { retryOnUnauthorized: false },
      )

      setAccessToken(data.accessToken)
      setUser(data.user)
    },
    [],
  )

  const logout = useCallback(async () => {
    await request('/auth/logout', { method: 'POST' }, { retryOnUnauthorized: false }).catch(
      () => undefined,
    )
    setAccessToken(null)
    setUser(null)
  }, [])

  const updateProfile = useCallback(async (input: { fullName?: string; email?: string | null }) => {
    const { data } = await request<{ user: PublicUser }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(input),
    })

    setUser(data.user)
  }, [])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    setAccessToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      initialising,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      reload: loadUser,
    }),
    [user, initialising, login, register, logout, updateProfile, changePassword, loadUser],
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
