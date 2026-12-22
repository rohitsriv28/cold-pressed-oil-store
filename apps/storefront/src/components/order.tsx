import type { Order } from '@/lib/types'
import { useState } from 'react'
import { Link } from 'react-router'
import { FiDownload, FiMapPin, FiPhone, FiXCircle } from 'react-icons/fi'
import { Alert, Badge, Button, Field, Textarea } from '@/components/ui'
import { ApiError, downloadInvoice, patchBody, request } from '@/lib/api'
import { formatBusinessDateTime, formatNpr, orderStatusLabel, orderStatusTone } from '@/lib/format'

const CANCELLABLE = new Set(['PLACED', 'AWAITING_CONFIRMATION', 'CONFIRMED'])

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${orderStatusTone(status)}`}
    >
      {orderStatusLabel(status)}
    </span>
  )
}

export function OrderSummary({
  order,
  allowActions = true,
}: {
  order: Order
  allowActions?: boolean
}) {
  const [showCancel, setShowCancel] = useState(false)
  const [reason, setReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<ApiError | null>(null)
  const [cancelled, setCancelled] = useState(order.status === 'CANCELLED')

  async function cancelOrder(): Promise<void> {
    setCancelling(true)
    setCancelError(null)

    try {
      await request(`/orders/${order.orderNumber}/cancel`, patchBody({ reason }))
      setCancelled(true)
      setShowCancel(false)
    } catch (caught) {
      setCancelError(caught as ApiError)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-stone">Order</p>
          <h2 className="font-display text-2xl text-deep-forest">{order.orderNumber}</h2>
          <p className="text-xs text-muted-stone">
            Placed {formatBusinessDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={cancelled ? 'CANCELLED' : order.status} />
          <Badge tone={order.paymentStatus === 'COLLECTED' ? 'success' : 'amber'}>
            Payment: {order.paymentStatus.replace('_', ' ').toLowerCase()}
          </Badge>
        </div>
      </div>

      {!cancelled && order.status !== 'CANCELLED' && allowActions ? (
        <div className="flex flex-wrap gap-2">
          {order.invoiceAvailable ? (
            <Button
              variant="secondary"
              onClick={() => {
                void downloadInvoice(order.orderNumber)
              }}
            >
              <FiDownload aria-hidden /> Download invoice
            </Button>
          ) : null}
          {CANCELLABLE.has(order.status) ? (
            <Button
              variant="ghost"
              onClick={() => {
                setShowCancel((value) => !value)
              }}
            >
              <FiXCircle aria-hidden /> Cancel order
            </Button>
          ) : null}
        </div>
      ) : null}

      {showCancel ? (
        <div className="rounded-card border border-error/20 bg-error/5 p-4">
          <Field
            label="Why are you cancelling?"
            htmlFor="cancel-reason"
            required
            error={cancelError?.fields?.reason}
          >
            <Textarea
              id="cancel-reason"
              value={reason}
              minLength={5}
              maxLength={500}
              className="min-h-20 bg-white"
              onChange={(event) => {
                setReason(event.target.value)
              }}
            />
          </Field>
          {cancelError !== null ? (
            <p className="mt-2 text-xs text-error">{cancelError.message}</p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button
              variant="danger"
              loading={cancelling}
              onClick={() => {
                void cancelOrder()
              }}
            >
              Confirm cancellation
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setShowCancel(false)
              }}
            >
              Keep order
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-6">
          <section className="rounded-card border border-soft-border bg-white">
            <h3 className="border-b border-soft-border px-5 py-3 text-sm font-semibold text-charcoal-ink">
              Items
            </h3>
            <ul className="divide-y divide-soft-border">
              {order.items.map((item, index) => (
                <li
                  key={`${item.sku}-${index}`}
                  className="flex items-start justify-between gap-4 px-5 py-3 text-sm"
                >
                  <div>
                    <Link
                      to={`/products/${item.productSlug}`}
                      className="font-medium text-charcoal-ink hover:text-botanical-olive"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs text-muted-stone">
                      {item.variantLabel} · {item.sku} · {formatNpr(item.unitPriceMinor)} ×{' '}
                      {item.quantity}
                    </p>
                  </div>
                  <p className="font-medium text-charcoal-ink">{formatNpr(item.lineTotalMinor)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-soft-border px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-stone">Subtotal</dt>
                <dd>{formatNpr(order.totals.subtotalMinor)}</dd>
              </div>
              {order.totals.discountMinor > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-muted-stone">
                    Discount {order.promoCode !== null ? `(${order.promoCode})` : ''}
                  </dt>
                  <dd className="text-success">−{formatNpr(order.totals.discountMinor)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-muted-stone">Delivery · {order.deliveryZoneName}</dt>
                <dd>
                  {order.totals.deliveryFeeMinor === 0
                    ? 'Free'
                    : formatNpr(order.totals.deliveryFeeMinor)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-soft-border pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatNpr(order.totals.totalMinor)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-soft-border bg-white p-5">
            <h3 className="text-sm font-semibold text-charcoal-ink">Progress</h3>
            {cancelled || order.status === 'CANCELLED' ? (
              <Alert tone="error">
                This order was cancelled. Reserved stock has been released.
              </Alert>
            ) : (
              <ol className="mt-3 space-y-3">
                {order.timeline.map((entry, index) => (
                  <li key={`${entry.status}-${entry.at}-${index}`} className="flex gap-3 text-sm">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-botanical-olive"
                      aria-hidden
                    />
                    <div>
                      <p className="font-medium text-charcoal-ink">
                        {orderStatusLabel(entry.status)}
                      </p>
                      <p className="text-xs text-muted-stone">{formatBusinessDateTime(entry.at)}</p>
                      {entry.note !== null ? (
                        <p className="text-xs text-muted-stone">{entry.note}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-card border border-soft-border bg-white p-5 text-sm">
            <h3 className="text-sm font-semibold text-charcoal-ink">Delivering to</h3>
            <p className="mt-2 font-medium text-charcoal-ink">{order.address.fullName}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-stone">
              <FiPhone aria-hidden /> {order.address.phone}
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-stone">
              <FiMapPin aria-hidden className="mt-0.5 shrink-0" />
              <span>
                {order.address.street}
                {order.address.landmark !== null ? `, ${order.address.landmark}` : ''}
                <br />
                {order.address.area}, {order.address.city}
                <br />
                {order.address.district}, {order.address.province}
              </span>
            </p>
            {order.estimatedDeliveryDays !== null ? (
              <p className="mt-2 text-xs text-muted-stone">
                Estimated delivery: {order.estimatedDeliveryDays} days
              </p>
            ) : null}
            {order.customerNote !== null ? (
              <p className="mt-2 rounded-control bg-warm-ivory p-2 text-xs text-muted-stone">
                “{order.customerNote}”
              </p>
            ) : null}
          </div>

          <div className="rounded-card border border-soft-border bg-white/60 p-4 text-xs leading-relaxed text-muted-stone">
            <p className="font-medium text-charcoal-ink">Need to change something?</p>
            <p className="mt-1">
              Call us with your order number before it is packed. Once shipped, changes depend on
              the courier.
            </p>
            <Link
              to="/contact"
              className="mt-2 inline-block font-medium text-botanical-olive underline underline-offset-2"
            >
              Contact the store
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
