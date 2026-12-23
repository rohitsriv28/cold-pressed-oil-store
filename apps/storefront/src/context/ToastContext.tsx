import type { ReactNode } from 'react'
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { FiCheckCircle, FiInfo, FiX, FiXCircle } from 'react-icons/fi'

type ToastTone = 'success' | 'error' | 'info'

interface Toast {
  id: number
  tone: ToastTone
  message: string
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const ICONS = {
  success: FiCheckCircle,
  error: FiXCircle,
  info: FiInfo,
}

const TONES: Record<ToastTone, string> = {
  success: 'border-success/30 text-success',
  error: 'border-error/30 text-error',
  info: 'border-info/30 text-info',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = nextId.current
      nextId.current += 1

      setToasts((current) => [...current, { id, tone, message }])
      window.setTimeout(() => {
        dismiss(id)
      }, 4500)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => {
          const Icon = ICONS[toast.tone]

          return (
            <div
              key={toast.id}
              className={`animate-menu pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border bg-paper px-4 py-3 text-sm shadow-[0_8px_24px_rgba(38,43,39,0.10)] ${TONES[toast.tone]}`}
              role="status"
            >
              <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="flex-1 leading-relaxed text-charcoal-ink">{toast.message}</p>
              <button
                type="button"
                onClick={() => {
                  dismiss(toast.id)
                }}
                className="rounded-control p-1 text-muted-stone transition-colors duration-150 ease-out-soft hover:text-charcoal-ink"
                aria-label="Dismiss notification"
              >
                <FiX aria-hidden className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)

  if (context === undefined) {
    throw new Error('useToast must be used inside ToastProvider')
  }

  return context
}
