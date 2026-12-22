import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { useEffect } from 'react'
import { FiChevronLeft, FiChevronRight, FiInbox, FiX } from 'react-icons/fi'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-botanical-olive text-white hover:bg-deep-forest disabled:bg-soft-sage',
  secondary:
    'border border-botanical-olive/30 bg-white text-botanical-olive hover:border-botanical-olive hover:bg-botanical-olive/5',
  ghost: 'text-botanical-olive hover:bg-botanical-olive/5',
  danger: 'bg-error text-white hover:bg-error/90',
}

export function buttonStyles(variant: ButtonVariant = 'primary', extra = ''): string {
  return `inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 ${BUTTON_STYLES[variant]} ${extra}`
}

export function Button({
  variant = 'primary',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  return (
    <button
      className={buttonStyles(variant, className)}
      disabled={disabled === true || loading}
      {...props}
    >
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  )
}

export function Spinner({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function PageSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-muted-stone">
      <Spinner />
      <p className="text-sm">{label}</p>
    </div>
  )
}

interface FieldProps {
  label: string
  htmlFor?: string
  error?: string[] | undefined
  hint?: string
  required?: boolean
  children: ReactNode
}

export function Field({ label, htmlFor, error, hint, required, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold uppercase tracking-wide text-muted-stone"
      >
        {label}
        {required === true ? <span className="ml-0.5 text-error">*</span> : null}
      </label>
      {children}
      {hint !== undefined && error === undefined ? (
        <p className="text-xs text-muted-stone">{hint}</p>
      ) : null}
      {error !== undefined ? <p className="text-xs text-error">{error.join(' ')}</p> : null}
    </div>
  )
}

const CONTROL =
  'w-full rounded-control border border-soft-border bg-white px-3 py-2 text-sm text-charcoal-ink placeholder:text-muted-stone/70 focus:border-botanical-olive focus:outline-2 focus:outline-offset-0 focus:outline-botanical-olive/30 disabled:bg-warm-ivory disabled:text-muted-stone'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${CONTROL} ${className}`} {...props} />
}

export function Select({
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${CONTROL} ${className}`} {...props}>
      {children}
    </select>
  )
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${CONTROL} min-h-24 ${className}`} {...props} />
}

export function Alert({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning'
  children: ReactNode
}) {
  const tones = {
    info: 'border-info/20 bg-info/5 text-info',
    success: 'border-success/20 bg-success/5 text-success',
    error: 'border-error/20 bg-error/5 text-error',
    warning: 'border-warning/20 bg-warning/5 text-warning',
  }

  return (
    <div className={`rounded-control border px-4 py-3 text-sm ${tones[tone]}`} role="alert">
      {children}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-soft-border bg-white/60 px-6 py-14 text-center">
      <FiInbox aria-hidden className="h-7 w-7 text-soft-sage" />
      <h2 className="font-display text-lg text-deep-forest">{title}</h2>
      {description !== undefined ? (
        <p className="max-w-md text-sm text-muted-stone">{description}</p>
      ) : null}
      {action}
    </div>
  )
}

export function Badge({
  children,
  tone = 'olive',
}: {
  children: ReactNode
  tone?: 'olive' | 'amber' | 'stone' | 'error' | 'success' | 'info'
}) {
  const tones = {
    olive: 'bg-botanical-olive/10 text-botanical-olive',
    amber: 'bg-harvest-amber/15 text-warning',
    stone: 'bg-soft-border/60 text-muted-stone',
    error: 'bg-error/10 text-error',
    success: 'bg-success/10 text-success',
    info: 'bg-info/10 text-info',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number
  totalPages: number
  onChange: (page: number) => void
}) {
  if (totalPages <= 1) {
    return null
  }

  return (
    <nav className="flex items-center justify-center gap-2" aria-label="Pagination">
      <button
        type="button"
        className={buttonStyles('secondary', 'px-3 py-1.5')}
        onClick={() => {
          onChange(page - 1)
        }}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <FiChevronLeft aria-hidden />
      </button>
      <span className="px-2 text-xs text-muted-stone">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        className={buttonStyles('secondary', 'px-3 py-1.5')}
        onClick={() => {
          onChange(page + 1)
        }}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <FiChevronRight aria-hidden />
      </button>
    </nav>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow !== undefined ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-harvest-amber">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1 font-display text-3xl text-deep-forest">{title}</h1>
        {description !== undefined ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-stone">{description}</p>
        ) : null}
      </div>
      {actions !== undefined ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'warning' | 'success'
}) {
  const tones = {
    default: 'text-deep-forest',
    warning: 'text-warning',
    success: 'text-success',
  }

  return (
    <div className="rounded-card border border-soft-border bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-muted-stone">{label}</p>
      <p className={`mt-1.5 font-display text-2xl ${tones[tone]}`}>{value}</p>
      {hint !== undefined ? <p className="mt-1 text-xs text-muted-stone">{hint}</p> : null}
    </div>
  )
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) {
      return
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) {
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-charcoal-ink/40 p-4 sm:p-8">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`my-auto w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-panel border border-soft-border bg-warm-ivory shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-soft-border px-5 py-4">
          <div>
            <h2 className="font-display text-xl text-deep-forest">{title}</h2>
            {description !== undefined ? (
              <p className="mt-0.5 text-xs text-muted-stone">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-muted-stone hover:text-charcoal-ink"
            aria-label="Close"
          >
            <FiX aria-hidden className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer !== undefined ? (
          <div className="flex justify-end gap-2 border-t border-soft-border px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card border border-soft-border bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  )
}

export function Th({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={`whitespace-nowrap border-b border-soft-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-stone ${className}`}
    >
      {children}
    </th>
  )
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <td className={`border-b border-soft-border/70 px-4 py-3 align-top ${className}`}>
      {children}
    </td>
  )
}

export function Section({
  title,
  description,
  actions,
  children,
}: {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-card border border-soft-border bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-soft-border px-5 py-3.5">
        <div>
          <h2 className="font-display text-lg text-deep-forest">{title}</h2>
          {description !== undefined ? (
            <p className="text-xs text-muted-stone">{description}</p>
          ) : null}
        </div>
        {actions !== undefined ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}
