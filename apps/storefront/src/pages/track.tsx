import type { Order } from '@/lib/types'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FiSearch } from 'react-icons/fi'
import { OrderSummary } from '@/components/order'
import { Alert, Button, buttonStyles, Field, Input } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { ApiError, request } from '@/lib/api'
import { usePageMeta } from '@/lib/usePageMeta'

export function TrackOrderPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [orderNumber, setOrderNumber] = useState(params.get('order') ?? '')
  const [phone, setPhone] = useState(user?.phone.replace(/^\+977/, '') ?? '')
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(false)

  usePageMeta({
    title: 'Track your order | Swarika',
    description: 'Look up a Swarika order with your order number and mobile number.',
    canonicalPath: '/track',
  })

  useEffect(() => {
    if (user !== null && phone.length === 0) {
      setPhone(user.phone.replace(/^\+977/, ''))
    }
  }, [user, phone])

  async function lookup(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setLoading(true)
    setError(null)
    setOrder(null)

    try {
      const { data } = await request<{ order: Order }>('/orders/lookup', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: orderNumber.trim().toUpperCase(), phone }),
      })

      setOrder(data.order)
      setParams({ order: data.order.orderNumber }, { replace: true })
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
        Order tracking
      </p>
      <h1 className="mt-1 font-display text-4xl text-deep-forest">Where is my oil?</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-stone">
        Enter the order number from your confirmation and the mobile number used at checkout. We
        match both before showing any details.
      </p>

      <form
        onSubmit={(event) => {
          void lookup(event)
        }}
        className="mt-6 rounded-card border border-soft-border bg-white p-5"
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field
            label="Order number"
            htmlFor="orderNumber"
            required
            error={error?.fields?.orderNumber}
          >
            <Input
              id="orderNumber"
              value={orderNumber}
              placeholder="SW-20260101-0001"
              required
              onChange={(event) => {
                setOrderNumber(event.target.value)
              }}
            />
          </Field>
          <Field label="Mobile number" htmlFor="trackPhone" required error={error?.fields?.phone}>
            <Input
              id="trackPhone"
              value={phone}
              inputMode="tel"
              placeholder="98XXXXXXXX"
              required
              onChange={(event) => {
                setPhone(event.target.value)
              }}
            />
          </Field>
          <Button type="submit" loading={loading}>
            <FiSearch aria-hidden /> Track
          </Button>
        </div>
      </form>

      {error !== null ? (
        <div className="mt-4">
          <Alert tone="error">{error.message}</Alert>
        </div>
      ) : null}

      {order !== null ? (
        <div className="mt-8 rounded-panel border border-soft-border bg-white/60 p-5 sm:p-6">
          <OrderSummary order={order} allowActions={false} />
          {user !== null ? (
            <p className="mt-4 text-xs text-muted-stone">
              This order is also available in{' '}
              <Link to="/account" className={buttonStyles('ghost', '!px-0 !py-0 text-xs')}>
                your account
              </Link>
              .
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-8 rounded-card border border-dashed border-soft-border bg-white/50 p-5 text-sm text-muted-stone">
          <p className="font-medium text-charcoal-ink">Lost your order number?</p>
          <p className="mt-1">
            It is in the confirmation shown after checkout and in the invoice attached to your
            delivery. If you cannot find it,{' '}
            <Link
              to="/contact"
              className="font-medium text-botanical-olive underline underline-offset-2"
            >
              contact us
            </Link>{' '}
            with the phone number you ordered with.
          </p>
        </div>
      )}
    </div>
  )
}
