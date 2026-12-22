import type { Order } from '@/lib/types'
import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { FiCheckCircle, FiCopy, FiPackage } from 'react-icons/fi'
import { OrderStatusBadge } from '@/components/order'
import { buttonStyles } from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { formatNpr } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'

interface ConfirmationState {
  order?: Order
}

export function OrderConfirmationPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { notify } = useToast()
  const order = (location.state as ConfirmationState | null)?.order

  usePageMeta({
    title: 'Order confirmed | Swarika',
    canonicalPath: '/order-confirmation',
    noIndex: true,
  })

  useEffect(() => {
    if (order === undefined) {
      navigate('/track', { replace: true })
    }
  }, [order, navigate])

  if (order === undefined) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
      <div className="rounded-panel border border-success/20 bg-white p-6 text-center sm:p-10">
        <FiCheckCircle aria-hidden className="mx-auto h-12 w-12 text-success" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
          Order placed
        </p>
        <h1 className="mt-2 font-display text-4xl text-deep-forest">
          Thank you, {order.address.fullName.split(' ')[0]}.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-stone">
          We have your order and will call {order.address.phone} to confirm before dispatch. Keep
          the cash ready when the courier arrives.
        </p>

        <div className="mx-auto mt-6 max-w-sm rounded-card border border-soft-border bg-warm-ivory px-5 py-4">
          <p className="text-xs uppercase tracking-wide text-muted-stone">Order number</p>
          <div className="mt-1 flex items-center justify-center gap-2">
            <p className="font-display text-2xl text-deep-forest">{order.orderNumber}</p>
            <button
              type="button"
              className="rounded p-1 text-muted-stone hover:text-botanical-olive"
              aria-label="Copy order number"
              onClick={() => {
                void navigator.clipboard.writeText(order.orderNumber).then(() => {
                  notify('Order number copied.')
                })
              }}
            >
              <FiCopy aria-hidden className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-muted-stone">Save this number to track your order.</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <OrderStatusBadge status={order.status} />
          <span className="text-sm text-muted-stone">
            Total{' '}
            <strong className="text-charcoal-ink">{formatNpr(order.totals.totalMinor)}</strong> ·
            cash on delivery
          </span>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to={`/track?order=${order.orderNumber}`} className={buttonStyles('primary')}>
            <FiPackage aria-hidden /> Track this order
          </Link>
          <Link to="/shop" className={buttonStyles('secondary')}>
            Continue shopping
          </Link>
        </div>

        <p className="mt-6 text-xs text-muted-stone">
          A confirmation is shown here only. We do not send email or SMS, so please keep your order
          number safe.
        </p>
      </div>
    </div>
  )
}
