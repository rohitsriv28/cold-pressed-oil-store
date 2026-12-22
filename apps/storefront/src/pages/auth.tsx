import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { FiArrowRight } from 'react-icons/fi'
import { Alert, Button, Field, Input } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { ApiError } from '@/lib/api'
import { usePageMeta } from '@/lib/usePageMeta'

function useRedirectTarget(): string {
  const [params] = useSearchParams()
  const redirect = params.get('redirect')

  return redirect !== null && redirect.startsWith('/') ? redirect : '/account'
}

export function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const { notify } = useToast()
  const target = useRedirectTarget()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)

  usePageMeta({ title: 'Sign in | Swarika', canonicalPath: '/login', noIndex: true })

  if (user !== null) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 sm:px-6">
        <Alert tone="success">
          You are signed in as {user.fullName}.{' '}
          <Link to={target} className="font-medium underline underline-offset-2">
            Continue
          </Link>
        </Alert>
      </div>
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await login(phone, password)
      notify('Welcome back.')
      navigate(target, { replace: true })
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl text-deep-forest">Sign in</h1>
      <p className="mt-2 text-sm text-muted-stone">
        Use the mobile number you ordered with. New here?{' '}
        <Link
          to={`/register?redirect=${encodeURIComponent(target)}`}
          className="font-medium text-botanical-olive underline underline-offset-2"
        >
          Create an account
        </Link>
        .
      </p>

      <form
        onSubmit={(event) => {
          void submit(event)
        }}
        className="mt-6 space-y-4 rounded-card border border-soft-border bg-white p-6"
      >
        <Field label="Mobile number" htmlFor="login-phone" required error={error?.fields?.phone}>
          <Input
            id="login-phone"
            value={phone}
            autoComplete="tel"
            inputMode="tel"
            placeholder="98XXXXXXXX"
            required
            onChange={(event) => {
              setPhone(event.target.value)
            }}
          />
        </Field>
        <Field label="Password" htmlFor="login-password" required error={error?.fields?.password}>
          <Input
            id="login-password"
            type="password"
            value={password}
            autoComplete="current-password"
            required
            onChange={(event) => {
              setPassword(event.target.value)
            }}
          />
        </Field>

        {error !== null ? <Alert tone="error">{error.message}</Alert> : null}

        <Button type="submit" loading={submitting} className="w-full">
          Sign in <FiArrowRight aria-hidden />
        </Button>

        <p className="text-center text-xs text-muted-stone">
          Forgot your password? Call the store and we will reset it for you.
        </p>
      </form>

      <p className="mt-5 text-center text-sm text-muted-stone">
        Prefer not to create an account?{' '}
        <Link
          to="/checkout"
          className="font-medium text-botanical-olive underline underline-offset-2"
        >
          Check out as a guest
        </Link>
      </p>
    </div>
  )
}

export function RegisterPage() {
  const { register, user } = useAuth()
  const { count } = useCart()
  const navigate = useNavigate()
  const { notify } = useToast()
  const target = useRedirectTarget()
  const [form, setForm] = useState({ fullName: '', phone: '', password: '', confirm: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)

  usePageMeta({ title: 'Create an account | Swarika', canonicalPath: '/register', noIndex: true })

  if (user !== null) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 sm:px-6">
        <Alert tone="success">
          You already have an account, {user.fullName}.{' '}
          <Link to={target} className="font-medium underline underline-offset-2">
            Continue
          </Link>
        </Alert>
      </div>
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()

    if (form.password !== form.confirm) {
      setError(
        new ApiError(400, 'VALIDATION_ERROR', 'The two passwords do not match.', {
          confirm: ['The two passwords do not match.'],
        }),
      )
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await register({ phone: form.phone, password: form.password, fullName: form.fullName })
      notify('Your account is ready.')
      navigate(count > 0 ? '/checkout' : target, { replace: true })
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl text-deep-forest">Create an account</h1>
      <p className="mt-2 text-sm text-muted-stone">
        Save addresses, see your orders and review the oils you have received. Already registered?{' '}
        <Link
          to={`/login?redirect=${encodeURIComponent(target)}`}
          className="font-medium text-botanical-olive underline underline-offset-2"
        >
          Sign in
        </Link>
        .
      </p>

      <form
        onSubmit={(event) => {
          void submit(event)
        }}
        className="mt-6 space-y-4 rounded-card border border-soft-border bg-white p-6"
      >
        <Field label="Full name" htmlFor="register-name" required error={error?.fields?.fullName}>
          <Input
            id="register-name"
            value={form.fullName}
            autoComplete="name"
            required
            onChange={(event) => {
              setForm((current) => ({ ...current, fullName: event.target.value }))
            }}
          />
        </Field>
        <Field
          label="Mobile number"
          htmlFor="register-phone"
          required
          hint="We use this to contact you about orders."
          error={error?.fields?.phone}
        >
          <Input
            id="register-phone"
            value={form.phone}
            autoComplete="tel"
            inputMode="tel"
            placeholder="98XXXXXXXX"
            required
            onChange={(event) => {
              setForm((current) => ({ ...current, phone: event.target.value }))
            }}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="register-password"
          required
          hint="At least 8 characters."
          error={error?.fields?.password}
        >
          <Input
            id="register-password"
            type="password"
            value={form.password}
            autoComplete="new-password"
            minLength={8}
            required
            onChange={(event) => {
              setForm((current) => ({ ...current, password: event.target.value }))
            }}
          />
        </Field>
        <Field
          label="Confirm password"
          htmlFor="register-confirm"
          required
          error={error?.fields?.confirm}
        >
          <Input
            id="register-confirm"
            type="password"
            value={form.confirm}
            autoComplete="new-password"
            minLength={8}
            required
            onChange={(event) => {
              setForm((current) => ({ ...current, confirm: event.target.value }))
            }}
          />
        </Field>

        {error !== null ? <Alert tone="error">{error.message}</Alert> : null}

        <Button type="submit" loading={submitting} className="w-full">
          Create account <FiArrowRight aria-hidden />
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-muted-stone">
        By creating an account you agree to our{' '}
        <Link to="/pages/terms" className="underline underline-offset-2">
          terms
        </Link>{' '}
        and{' '}
        <Link to="/pages/privacy-policy" className="underline underline-offset-2">
          privacy policy
        </Link>
        .
      </p>
    </div>
  )
}
