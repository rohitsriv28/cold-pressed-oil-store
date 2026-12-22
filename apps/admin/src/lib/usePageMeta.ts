import { useEffect } from 'react'

export function usePageMeta(title: string): void {
  useEffect(() => {
    document.title = `${title} | Swarika Admin`
  }, [title])
}
