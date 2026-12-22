import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { FiLock, FiPhone } from 'react-icons/fi'
import { Alert, Button, Field, Input, PageSpinner } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/lib/api'
import { usePageMeta } from '@/lib/usePageMeta'

export function LoginPage() {
  const { owner, initialising, login } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  usePageMeta('Sign in')

  if (initialising) {
    return <PageSpinner label="Checking your session" />
  }

  if (owner !== null) {
    return <Navigate to="/" replace />
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await login(phone, password)
      navigate('/', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : 'Sign in failed.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-deep-forest px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="font-display text-3xl text-warm-ivory">Swarika</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.26em] text-soft-sage">
            Store administration
          </p>
        </div>

        <form
          onSubmit={(event) => {
            void submit(event)
          }}
          className="rounded-panel border border-white/10 bg-warm-ivory p-6 shadow-2xl"
        >
          <h1 className="font-display text-2xl text-deep-forest">Owner sign in</h1>
          <p className="mt-1 text-xs text-muted-stone">
            This panel is limited to the store owner. Customer accounts cannot sign in here.
          </p>

          <div className="mt-5 space-y-4">
            <Field label="Mobile number" htmlFor="owner-phone" required>
              <div className="relative">
                <FiPhone
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
                />
                <Input
                  id="owner-phone"
                  value={phone}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="98XXXXXXXX"
                  className="pl-9"
                  required
                  onChange={(event) => {
                    setPhone(event.target.value)
                  }}
                />
              </div>
            </Field>
            <Field label="Password" htmlFor="owner-password" required>
              <div className="relative">
                <FiLock
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
                />
                <Input
                  id="owner-password"
                  type="password"
                  value={password}
                  autoComplete="current-password"
                  className="pl-9"
                  required
                  onChange={(event) => {
                    setPassword(event.target.value)
                  }}
                />
              </div>
            </Field>
          </div>

          {error !== null ? (
            <div className="mt-4">
              <Alert tone="error">{error}</Alert>
            </div>
          ) : null}

          <Button type="submit" loading={submitting} className="mt-5 w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-warm-ivory/50">
          Owner credentials are created with the seed script. Contact your developer if you are
          locked out.
        </p>
      </div>
    </div>
  )
}
