import type { ReactNode } from 'react'
import type { Announcement, StoreSettings } from '@/lib/types'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { request } from '@/lib/api'

interface SettingsContextValue {
  settings: StoreSettings | null
  announcement: Announcement | null
  loading: boolean
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings | null>(null)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [settingsResult, announcementResult] = await Promise.all([
          request<StoreSettings>('/settings'),
          request<Announcement[]>('/content/announcements?placement=HEADER'),
        ])

        if (!cancelled) {
          setSettings(settingsResult.data)
          setAnnouncement(announcementResult.data[0] ?? null)
        }
      } catch {
        if (!cancelled) {
          setSettings(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo(
    () => ({ settings, announcement, loading }),
    [settings, announcement, loading],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext)

  if (context === undefined) {
    throw new Error('useSettings must be used inside SettingsProvider')
  }

  return context
}
