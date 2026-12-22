import type { AdminOrder, OrderListResponse } from '@/lib/types'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { FiDownload, FiExternalLink, FiSearch } from 'react-icons/fi'
import {
  Alert,
  Badge,
  Button,
  buttonStyles,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  PageSpinner,
  Pagination,
  Section,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, downloadInvoice, jsonBody, patchBody, request } from '@/lib/api'
import {
  formatBusinessDate,
  formatBusinessDateTime,
  formatNpr,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusTone,
} from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const STATUS_FILTERS = [
  'PLACED',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'DELIVERY_FAILED',
  'CANCELLED',
  'RETURNED',
]

const PAYMENT_FILTERS = ['PENDING', 'COLLECTED', 'FAILED', 'REFUNDED']

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const page = Number(params.get('page') ?? '1') || 1
  const status = params.get('status')
  const paymentStatus = params.get('paymentStatus')
  const sort = params.get('sort') ?? 'newest'
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''

  const query = new URLSearchParams({ page: String(page), limit: '20', sort })
  if (status !== null) query.set('status', status)
  if (paymentStatus !== null) query.set('paymentStatus', paymentStatus)
  if (search.length > 0) query.set('search', search)
  if (from.length > 0) query.set('from', new Date(from).toISOString())
  if (to.length > 0) query.set('to', new Date(to).toISOString())

  const orders = useApi<OrderListResponse>(`/admin/orders?${query.toString()}`)
  const totalPages = orders.meta?.pagination?.totalPages ?? 1
  const statusCounts = orders.data?.statusCounts ?? {}

  usePageMeta('Orders')

  function setParam(key: string, value: string | null): void {
    const next = new URLSearchParams(params)

    if (value === null || value.length === 0) {
      next.delete(key)
    } else {
      next.set(key, value)
    }

    if (key !== 'page') {
      next.delete('page')
    }

    setParams(next)
  }

  const totalCount = Object.values(statusCounts).reduce((total, count) => total + count, 0)

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Orders"
        description="Confirm, pack, ship and collect payment. Stock is reserved at checkout and consumed when an order ships."
        actions={
          <Link to="/analytics" className={buttonStyles('secondary')}>
            Sales analytics
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setParam('status', null)
          }}
          className={`rounded-full border px-3 py-1.5 text-xs ${status === null ? 'border-botanical-olive bg-botanical-olive text-white' : 'border-soft-border bg-white text-charcoal-ink hover:border-botanical-olive'}`}
        >
          All · {totalCount}
        </button>
        {STATUS_FILTERS.map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => {
              setParam('status', entry)
            }}
            className={`rounded-full border px-3 py-1.5 text-xs ${status === entry ? 'border-botanical-olive bg-botanical-olive text-white' : 'border-soft-border bg-white text-charcoal-ink hover:border-botanical-olive'}`}
          >
            {orderStatusLabel(entry)} · {statusCounts[entry] ?? 0}
          </button>
        ))}
      </div>

      <form
        className="mb-4 grid gap-3 rounded-card border border-soft-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(event) => {
          event.preventDefault()
          setParam('search', search.trim())
        }}
      >
        <div className="relative sm:col-span-2">
          <FiSearch
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
          />
          <Input
            value={search}
            placeholder="Order number, name or phone"
            className="pl-9"
            aria-label="Search orders"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </div>
        <Select
          aria-label="Payment status"
          value={paymentStatus ?? ''}
          onChange={(event) => {
            setParam('paymentStatus', event.target.value)
          }}
        >
          <option value="">Any payment</option>
          {PAYMENT_FILTERS.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </Select>
        <Input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(event) => {
            setParam('from', event.target.value)
          }}
        />
        <Input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(event) => {
            setParam('to', event.target.value)
          }}
        />
        <div className="flex gap-2">
          <Select
            aria-label="Sort orders"
            value={sort}
            onChange={(event) => {
              setParam('sort', event.target.value)
            }}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="total-desc">Highest total</option>
          </Select>
          <Button type="submit">Apply</Button>
        </div>
      </form>

      {orders.loading ? (
        <PageSpinner label="Loading orders" />
      ) : orders.error !== null ? (
        <Alert tone="error">{orders.error.message}</Alert>
      ) : (orders.data?.items ?? []).length === 0 ? (
        <EmptyState
          title="No orders match"
          description="Try another status, date range or search term."
        />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Placed</Th>
                <Th>Items</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
                <Th className="text-right">Total</Th>
              </tr>
            </thead>
            <tbody>
              {(orders.data?.items ?? []).map((order) => (
                <tr key={order.id} className="hover:bg-warm-ivory/60">
                  <Td>
                    <Link
                      to={`/orders/${order.id}`}
                      className="font-medium text-botanical-olive hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-muted-stone">{order.deliveryZoneName}</p>
                  </Td>
                  <Td>
                    <p>{order.customer.fullName}</p>
                    <p className="text-xs text-muted-stone">{order.customer.phone}</p>
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {formatBusinessDate(order.createdAt)}
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {order.items.reduce((total, item) => total + item.quantity, 0)} bottles
                  </Td>
                  <Td>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${orderStatusTone(order.status)}`}
                    >
                      {orderStatusLabel(order.status)}
                    </span>
                  </Td>
                  <Td>
                    <Badge tone={paymentStatusTone(order.paymentStatus)}>
                      {order.paymentStatus.toLowerCase()}
                    </Badge>
                  </Td>
                  <Td className="text-right font-medium">{formatNpr(order.totals.totalMinor)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-5">
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={(next) => {
                setParam('page', String(next))
              }}
            />
          </div>
        </>
      )}
    </div>
  )
}

interface OrderDetailResponse {
  order: AdminOrder
  allowedTransitions: string[]
}

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const detail = useApi<OrderDetailResponse>(id.length === 0 ? null : `/admin/orders/${id}`)
  const { notify } = useToast()
  const [status, setStatus] = useState('')
  const [note, setNote] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const [notes, setNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentNote, setPaymentNote] = useState('')
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [actionError, setActionError] = useState<ApiError | null>(null)

  usePageMeta(detail.data?.order.orderNumber ?? 'Order')

  useEffect(() => {
    if (detail.data !== null) {
      setNotes(detail.data.order.adminNotes ?? '')
    }
  }, [detail.data])

  if (detail.loading) {
    return <PageSpinner label="Loading order" />
  }

  if (detail.error !== null || detail.data === null) {
    return <Alert tone="error">{detail.error?.message ?? 'Order not found.'}</Alert>
  }

  const { order, allowedTransitions } = detail.data

  async function changeStatus(): Promise<void> {
    if (status.length === 0) {
      return
    }

    setSavingStatus(true)
    setActionError(null)

    try {
      await request(
        `/admin/orders/${order.id}/status`,
        patchBody({ status, ...(note.trim().length === 0 ? {} : { note: note.trim() }) }),
      )
      notify(`Order marked ${orderStatusLabel(status).toLowerCase()}.`)
      setStatus('')
      setNote('')
      detail.reload()
    } catch (caught) {
      setActionError(caught as ApiError)
    } finally {
      setSavingStatus(false)
    }
  }

  async function saveNotes(): Promise<void> {
    setSavingNotes(true)

    try {
      await request(`/admin/orders/${order.id}/notes`, patchBody({ adminNotes: notes }))
      notify('Internal notes saved.')
      detail.reload()
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'Notes could not be saved.', 'error')
    } finally {
      setSavingNotes(false)
    }
  }

  async function collectPayment(): Promise<void> {
    const amountMinor = Math.round(Number(paymentAmount) * 100)

    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setActionError(
        new ApiError(400, 'VALIDATION_ERROR', 'Enter an amount in NPR greater than zero.'),
      )
      return
    }

    setPaymentSaving(true)
    setActionError(null)

    try {
      await request(
        `/admin/orders/${order.id}/payment`,
        jsonBody({
          amountMinor,
          ...(paymentNote.trim().length === 0 ? {} : { note: paymentNote.trim() }),
        }),
      )
      notify('Payment recorded.')
      setPaymentOpen(false)
      setPaymentAmount('')
      setPaymentNote('')
      detail.reload()
    } catch (caught) {
      setActionError(caught as ApiError)
    } finally {
      setPaymentSaving(false)
    }
  }

  const remainingMinor = Math.max(order.totals.totalMinor - order.paymentCollectedMinor, 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/orders"
            className="text-xs text-muted-stone underline underline-offset-2 hover:text-botanical-olive"
          >
            ← All orders
          </Link>
          <h1 className="mt-1 font-display text-3xl text-deep-forest">{order.orderNumber}</h1>
          <p className="text-xs text-muted-stone">
            Placed {formatBusinessDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${orderStatusTone(order.status)}`}
          >
            {orderStatusLabel(order.status)}
          </span>
          <Badge tone={paymentStatusTone(order.paymentStatus)}>
            {order.paymentStatus.toLowerCase()}
          </Badge>
          {order.invoiceAvailable ? (
            <Button
              variant="secondary"
              onClick={() => {
                void downloadInvoice(order.id, order.orderNumber).catch((caught: unknown) => {
                  notify(
                    caught instanceof ApiError
                      ? caught.message
                      : 'Invoice could not be downloaded.',
                    'error',
                  )
                })
              }}
            >
              <FiDownload aria-hidden /> Invoice
            </Button>
          ) : null}
        </div>
      </div>

      {actionError !== null ? (
        <div className="mb-4">
          <Alert tone="error">{actionError.message}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.55fr]">
        <div className="space-y-6">
          <Section title="Items">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>SKU</Th>
                  <Th className="text-right">Unit</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Line total</Th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, index) => (
                  <tr key={`${item.sku}-${index}`}>
                    <Td>
                      <a
                        href={`/?product=${item.productSlug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-charcoal-ink hover:text-botanical-olive"
                      >
                        {item.productName} <FiExternalLink aria-hidden className="h-3 w-3" />
                      </a>
                      <p className="text-xs text-muted-stone">{item.variantLabel}</p>
                    </Td>
                    <Td className="text-xs text-muted-stone">{item.sku}</Td>
                    <Td className="text-right">{formatNpr(item.unitPriceMinor)}</Td>
                    <Td className="text-right">{item.quantity}</Td>
                    <Td className="text-right font-medium">{formatNpr(item.lineTotalMinor)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <dl className="mt-4 ml-auto max-w-sm space-y-1.5 text-sm">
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
                <dd>{formatNpr(order.totals.deliveryFeeMinor)}</dd>
              </div>
              <div className="flex justify-between border-t border-soft-border pt-1.5 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatNpr(order.totals.totalMinor)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Collected</dt>
                <dd>{formatNpr(order.paymentCollectedMinor)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Outstanding</dt>
                <dd className={remainingMinor > 0 ? 'text-warning' : 'text-success'}>
                  {formatNpr(remainingMinor)}
                </dd>
              </div>
            </dl>
          </Section>

          <Section title="Timeline" description="Every change is recorded against the order.">
            <ol className="space-y-3">
              {order.timeline.map((entry, index) => (
                <li key={`${entry.status}-${index}`} className="flex gap-3 text-sm">
                  <span
                    aria-hidden
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-botanical-olive"
                  />
                  <div>
                    <p className="font-medium text-charcoal-ink">
                      {orderStatusLabel(entry.status)}
                    </p>
                    <p className="text-xs text-muted-stone">
                      {formatBusinessDateTime(entry.at)}
                      {entry.note !== null ? ` · ${entry.note}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section
            title="Internal notes"
            description="Visible only in this admin panel."
            actions={
              <Button
                variant="secondary"
                loading={savingNotes}
                onClick={() => {
                  void saveNotes()
                }}
              >
                Save notes
              </Button>
            }
          >
            <Textarea
              value={notes}
              maxLength={2000}
              onChange={(event) => {
                setNotes(event.target.value)
              }}
            />
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Next step">
            {allowedTransitions.length === 0 ? (
              <p className="text-sm text-muted-stone">
                This order is closed. No further status changes are allowed.
              </p>
            ) : (
              <div className="space-y-3">
                <Field label="New status" htmlFor="next-status">
                  <Select
                    id="next-status"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value)
                    }}
                  >
                    <option value="">Choose a status…</option>
                    {allowedTransitions.map((entry) => (
                      <option key={entry} value={entry}>
                        {orderStatusLabel(entry)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Note (optional)" htmlFor="status-note">
                  <Textarea
                    id="status-note"
                    value={note}
                    className="min-h-16"
                    placeholder="Courier name, cancellation reason…"
                    onChange={(event) => {
                      setNote(event.target.value)
                    }}
                  />
                </Field>
                <Button
                  loading={savingStatus}
                  disabled={status.length === 0}
                  onClick={() => {
                    void changeStatus()
                  }}
                  className="w-full"
                >
                  Update status
                </Button>
                <p className="text-xs leading-relaxed text-muted-stone">
                  Marking an order SHIPPED consumes reserved stock. Cancelling or a failed delivery
                  releases it back to available stock.
                </p>
              </div>
            )}
          </Section>

          <Section
            title="Payment"
            actions={
              order.paymentStatus === 'COLLECTED' ? null : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPaymentOpen(true)
                  }}
                >
                  Record payment
                </Button>
              )
            }
          >
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-stone">Method</dt>
                <dd>Cash on delivery</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Collected</dt>
                <dd>{formatNpr(order.paymentCollectedMinor)}</dd>
              </div>
              {order.paymentCollectedAt !== null ? (
                <div className="flex justify-between">
                  <dt className="text-muted-stone">Recorded</dt>
                  <dd className="text-xs">{formatBusinessDateTime(order.paymentCollectedAt)}</dd>
                </div>
              ) : null}
              {order.cancelledReason !== null ? (
                <div className="rounded-control bg-error/5 p-2 text-xs text-error">
                  Cancelled: {order.cancelledReason}
                </div>
              ) : null}
            </dl>
          </Section>

          <Section title="Customer">
            <div className="space-y-1 text-sm">
              <p className="font-medium text-charcoal-ink">{order.customer.fullName}</p>
              <p className="text-xs text-muted-stone">{order.customer.phone}</p>
              {order.customer.email !== null ? (
                <p className="text-xs text-muted-stone">{order.customer.email}</p>
              ) : null}
              {order.userId !== null ? (
                <Link
                  to={`/customers/${order.userId}`}
                  className="mt-2 inline-block text-xs text-botanical-olive underline underline-offset-2"
                >
                  Open customer record
                </Link>
              ) : (
                <Badge tone="stone">Guest checkout</Badge>
              )}
            </div>
          </Section>

          <Section title="Delivery address">
            <address className="text-sm not-italic leading-relaxed text-charcoal-ink">
              {order.address.fullName}
              <br />
              {order.address.street}
              {order.address.landmark !== null ? (
                <>
                  <br />
                  {order.address.landmark}
                </>
              ) : null}
              <br />
              {order.address.area}, {order.address.city}
              <br />
              {order.address.district}, {order.address.province}
              <br />
              <span className="text-xs text-muted-stone">{order.address.phone}</span>
            </address>
            {order.customerNote !== null ? (
              <p className="mt-3 rounded-control bg-warm-ivory p-2 text-xs text-muted-stone">
                Customer note: {order.customerNote}
              </p>
            ) : null}
            {order.estimatedDeliveryDays !== null ? (
              <p className="mt-2 text-xs text-muted-stone">
                Estimate at checkout: {order.estimatedDeliveryDays} days
              </p>
            ) : null}
          </Section>
        </div>
      </div>

      <Modal
        open={paymentOpen}
        title="Record a cash payment"
        description={`Outstanding ${formatNpr(remainingMinor)}`}
        onClose={() => {
          setPaymentOpen(false)
        }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setPaymentOpen(false)
              }}
            >
              Cancel
            </Button>
            <Button
              loading={paymentSaving}
              onClick={() => {
                void collectPayment()
              }}
            >
              Record payment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Amount received (NPR)" htmlFor="payment-amount" required>
            <Input
              id="payment-amount"
              type="number"
              min="0"
              step="0.01"
              value={paymentAmount}
              placeholder={(remainingMinor / 100).toFixed(2)}
              onChange={(event) => {
                setPaymentAmount(event.target.value)
              }}
            />
          </Field>
          <Field label="Note (optional)" htmlFor="payment-note">
            <Input
              id="payment-note"
              value={paymentNote}
              placeholder="Receiver name, receipt number…"
              onChange={(event) => {
                setPaymentNote(event.target.value)
              }}
            />
          </Field>
          <p className="text-xs text-muted-stone">
            Recording a payment marks the order paid once the collected amount reaches the total.
            Negative or zero amounts are rejected.
          </p>
        </div>
      </Modal>
    </div>
  )
}
