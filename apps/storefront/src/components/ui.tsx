import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { FiChevronLeft, FiChevronRight, FiInbox } from 'react-icons/fi'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'highlight'

const DISABLED =
  'disabled:pointer-events-none disabled:border-soft-border disabled:bg-warm-ivory disabled:text-muted-stone'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: `border-botanical-olive bg-botanical-olive text-warm-ivory hover:border-deep-forest hover:bg-deep-forest ${DISABLED}`,
  secondary: `border-botanical-olive/25 text-botanical-olive hover:border-botanical-olive hover:bg-botanical-olive/5 ${DISABLED}`,
  ghost:
    'border-transparent text-botanical-olive hover:bg-botanical-olive/5 disabled:pointer-events-none disabled:border-transparent disabled:bg-transparent disabled:text-muted-stone',
  danger: `border-error bg-error text-white hover:border-error/90 hover:bg-error/90 ${DISABLED}`,
  highlight: `border-harvest-amber bg-harvest-amber text-deep-forest hover:border-harvest-amber/90 hover:bg-harvest-amber/90 ${DISABLED}`,
}

export function buttonStyles(variant: ButtonVariant = 'primary', extra = ''): string {
  return `inline-flex min-h-10 items-center justify-center gap-2 rounded-control border px-5 py-2 text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out-soft enabled:active:scale-[0.98] disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${extra}`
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

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin motion-reduce:animate-none ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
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
    <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-muted-stone">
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
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium text-charcoal-ink">
        {label}
        {required === true ? <span className="ml-0.5 text-error">*</span> : null}
      </label>
      {children}
      {hint !== undefined && error === undefined ? (
        <p className="text-xs leading-relaxed text-muted-stone">{hint}</p>
      ) : null}
      {error !== undefined ? (
        <p className="text-xs leading-relaxed text-error">{error.join(' ')}</p>
      ) : null}
    </div>
  )
}

const CONTROL =
  'min-h-10 w-full rounded-control border border-soft-border bg-paper px-3.5 py-2 text-sm text-charcoal-ink transition-colors duration-150 ease-out-soft placeholder:text-muted-stone/70 focus:border-botanical-olive focus:outline-none focus:ring-2 focus:ring-botanical-olive/20 disabled:bg-warm-ivory disabled:text-muted-stone'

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
  return <textarea className={`${CONTROL} min-h-28 ${className}`} {...props} />
}

export function Alert({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning'
  children: ReactNode
}) {
  const tones = {
    info: 'border-info/25 bg-info/5 text-info',
    success: 'border-success/25 bg-success/5 text-success',
    error: 'border-error/25 bg-error/5 text-error',
    warning: 'border-warning/25 bg-warning/5 text-warning',
  }

  return (
    <div
      className={`rounded-control border px-4 py-3 text-sm leading-relaxed ${tones[tone]}`}
      role="alert"
    >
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
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-soft-border bg-paper px-6 py-14 text-center">
      <FiInbox aria-hidden className="h-5 w-5 text-muted-stone" />
      <h2 className="font-display text-xl text-deep-forest">{title}</h2>
      {description !== undefined ? (
        <p className="max-w-md text-sm leading-relaxed text-muted-stone">{description}</p>
      ) : null}
      {action !== undefined ? <div className="mt-2">{action}</div> : null}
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
      className={`inline-flex items-center rounded-[4px] px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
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

  const controlClass =
    'inline-flex h-10 w-10 items-center justify-center rounded-control border border-soft-border bg-paper text-charcoal-ink transition-colors duration-150 ease-out-soft hover:border-botanical-olive hover:text-botanical-olive disabled:cursor-not-allowed disabled:text-muted-stone/50'

  return (
    <nav className="flex items-center justify-center gap-3" aria-label="Pagination">
      <button
        type="button"
        className={controlClass}
        onClick={() => {
          onChange(page - 1)
        }}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <FiChevronLeft aria-hidden className="h-4 w-4" />
      </button>
      <span className="text-sm tabular-nums text-muted-stone">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        className={controlClass}
        onClick={() => {
          onChange(page + 1)
        }}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <FiChevronRight aria-hidden className="h-4 w-4" />
      </button>
    </nav>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
}: {
  eyebrow?: string
  title: string
  description?: string
  align?: 'left' | 'center'
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow !== undefined ? (
        <p className="text-sm font-medium text-botanical-olive">{eyebrow}</p>
      ) : null}
      <h2 className="font-display text-3xl leading-tight text-deep-forest sm:text-4xl">{title}</h2>
      {description !== undefined ? (
        <p className="mt-3 text-sm leading-relaxed text-muted-stone sm:text-base">{description}</p>
      ) : null}
    </div>
  )
}

export function SignatureMark({ className = '' }: { className?: string }) {
  return (
    <p
      className={`inline-flex flex-col gap-2 text-xs font-medium leading-none text-botanical-olive ${className}`}
    >
      <span aria-hidden className="block h-1 w-10 border-y border-botanical-olive/60" />
      <span>Pressed in Birgunj</span>
    </p>
  )
}
