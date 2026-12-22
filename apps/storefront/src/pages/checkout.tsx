import type { Address, Announcement, DeliveryZone, Order } from '@/lib/types'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FiCheck, FiInfo, FiTag } from 'react-icons/fi'
import { Alert, Button, Field, Input, Select, Textarea } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { ApiError, request } from '@/lib/api'
import { formatNpr } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const PROVINCES = [
  'Koshi',
  'Madhesh',
  'Bagmati',
  'Gandaki',
  'Lumbini',
  'Karnali',
  'Sudurpashchim',
] as const

type Province = (typeof PROVINCES)[number]

interface CheckoutForm {
  fullName: string
  phone: string
  email: string
  province: Province
  district: string
  city: string
  area: string
  street: string
  landmark: string
  customerNote: string
}

const EMPTY_FORM: CheckoutForm = {
  fullName: '',
  phone: '',
  email: '',
  province: 'Bagmati',
  district: '',
  city: '',
  area: '',
  street: '',
  landmark: '',
  customerNote: '',
}

interface PromoResult {
  code: string
  description: string | null
  discountType: 'PERCENTAGE' | 'FIXED'
  discountMinor: number
}

function AddressChoice({
  address,
  onSelect,
}: {
  address: Address
  onSelect: (address: Address) => void
}) {
  return (
    <button
      type="button"
      onClick={() => {
        onSelect(address)
      }}
      className="w-full rounded-control border border-soft-border bg-white p-3 text-left text-xs hover:border-botanical-olive"
    >
      <span className="block font-medium text-charcoal-ink">
        {address.label || address.fullName}
        {address.isDefault ? (
          <span className="ml-2 rounded-full bg-botanical-olive/10 px-2 py-0.5 text-[10px] text-botanical-olive">
            Default
          </span>
        ) : null}
      </span>
      <span className="mt-0.5 block text-muted-stone">
        {address.street}, {address.area}, {address.city}, {address.district}
      </span>
    </button>
  )
}

export function CheckoutPage() {
  const { lines, subtotalMinor, clear } = useCart()
  const { user } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const zones = useApi<DeliveryZone[]>('/delivery/zones')
  const addresses = useApi<Address[]>(user === null ? null : '/account/addresses', [user?.id])
  const announcements = useApi<Announcement[]>('/content/announcements?placement=CHECKOUT')
  const [form, setForm] = useState<CheckoutForm>(EMPTY_FORM)
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<PromoResult | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
  const [applyingPromo, setApplyingPromo] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const idempotencyKey = useRef<string>(
    typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `checkout-${Date.now()}`,
  )

  usePageMeta({
    title: 'Checkout | Swarika',
    description: 'Confirm your delivery details and place a cash-on-delivery order.',
    canonicalPath: '/checkout',
    noIndex: true,
  })

  useEffect(() => {
    if (user === null) {
      return
    }

    setForm((current) => ({
      ...current,
      fullName: current.fullName.length === 0 ? user.fullName : current.fullName,
      phone: current.phone.length === 0 ? user.phone.replace(/^\+977/, '') : current.phone,
      email: current.email.length === 0 ? (user.email ?? '') : current.email,
    }))
  }, [user])

  useEffect(() => {
    const preferred = addresses.data?.find((address) => address.isDefault)

    if (preferred !== undefined) {
      setForm((current) =>
        current.district.length > 0
          ? current
          : {
              ...current,
              fullName: preferred.fullName,
              phone: preferred.phone.replace(/^\+977/, ''),
              province: preferred.province as Province,
              district: preferred.district,
              city: preferred.city,
              area: preferred.area,
              street: preferred.street,
              landmark: preferred.landmark ?? '',
            },
      )
    }
  }, [addresses.data])

  const districts = useMemo(
    () => [...new Set((zones.data ?? []).flatMap((zone) => zone.districts))].sort(),
    [zones.data],
  )

  const zone = useMemo(() => {
    const district = form.district.trim().toLowerCase()

    if (district.length === 0) {
      return null
    }

    return (
      (zones.data ?? []).find((entry) =>
        entry.districts.some((name) => name.toLowerCase() === district),
      ) ?? null
    )
  }, [form.district, zones.data])

  const deliveryFeeMinor =
    zone === null
      ? null
      : zone.freeDeliveryThresholdMinor !== null && subtotalMinor >= zone.freeDeliveryThresholdMinor
        ? 0
        : zone.feeMinor
  const discountMinor = promo?.discountMinor ?? 0
  const totalMinor = Math.max(subtotalMinor - discountMinor, 0) + (deliveryFeeMinor ?? 0)

  function update<K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function applyAddress(address: Address): void {
    setForm((current) => ({
      ...current,
      fullName: address.fullName,
      phone: address.phone.replace(/^\+977/, ''),
      province: address.province as Province,
      district: address.district,
      city: address.city,
      area: address.area,
      street: address.street,
      landmark: address.landmark ?? '',
    }))
  }

  async function applyPromo(): Promise<void> {
    const code = promoInput.trim()

    if (code.length === 0) {
      return
    }

    setApplyingPromo(true)
    setPromoError(null)

    try {
      const { data } = await request<PromoResult>('/promotions/validate', {
        method: 'POST',
        body: JSON.stringify({ code, subtotalMinor }),
      })

      setPromo(data)
      notify(`Promo ${data.code} applied.`)
    } catch (caught) {
      setPromo(null)
      setPromoError(caught instanceof ApiError ? caught.message : 'This code could not be applied.')
    } finally {
      setApplyingPromo(false)
    }
  }

  async function placeOrder(): Promise<void> {
    if (lines.length === 0) {
      return
    }

    if (zone === null) {
      setError(
        new ApiError(
          400,
          'NOT_SERVICEABLE',
          'We do not deliver to that district yet. Choose another district or contact us.',
        ),
      )
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const { data } = await request<{ order: Order }>(
        '/orders',
        {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey.current },
          body: JSON.stringify({
            items: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
            address: {
              fullName: form.fullName,
              phone: form.phone,
              ...(form.email.trim().length === 0 ? {} : { email: form.email.trim() }),
              province: form.province,
              district: form.district,
              city: form.city,
              area: form.area,
              street: form.street,
              ...(form.landmark.trim().length === 0 ? {} : { landmark: form.landmark.trim() }),
            },
            ...(promo === null ? {} : { promoCode: promo.code }),
            ...(form.customerNote.trim().length === 0
              ? {}
              : { customerNote: form.customerNote.trim() }),
          }),
        },
        { retryOnUnauthorized: true },
      )

      clear()
      navigate('/order-confirmation', { replace: true, state: { order: data.order } })
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught)

        if (caught.code === 'IDEMPOTENCY_CONFLICT') {
          idempotencyKey.current =
            typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `checkout-${Date.now()}`
        }
      } else {
        setError(
          new ApiError(500, 'INTERNAL_ERROR', 'Your order could not be placed. Please try again.'),
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (lines.length === 0 && !submitting) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <Alert tone="info">
          Your cart is empty.{' '}
          <Link to="/shop" className="font-medium underline underline-offset-2">
            Browse the oils
          </Link>{' '}
          before checking out.
        </Alert>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl text-deep-forest">Checkout</h1>
      <p className="mt-1 text-sm text-muted-stone">
        Cash on delivery across Nepal. No account needed, but signing in keeps your order history
        together.
      </p>

      {user === null ? (
        <p className="mt-3 text-sm text-muted-stone">
          <Link
            to="/login?redirect=/checkout"
            className="font-medium text-botanical-olive underline underline-offset-2"
          >
            Sign in
          </Link>{' '}
          to use saved addresses, or continue as a guest.
        </p>
      ) : null}

      {(announcements.data ?? []).map((announcement) => (
        <div key={announcement.id} className="mt-4">
          <Alert tone={announcement.type === 'WARNING' ? 'warning' : 'info'}>
            {announcement.message}
          </Alert>
        </div>
      ))}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          {user !== null && (addresses.data ?? []).length > 0 ? (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-stone">
                Saved addresses
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(addresses.data ?? []).map((address) => (
                  <AddressChoice key={address.id} address={address} onSelect={applyAddress} />
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <h2 className="font-display text-2xl text-deep-forest">Delivery details</h2>
            <p className="mt-1 text-sm text-muted-stone">
              We call before dispatch to confirm the address.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field
                label="Recipient name"
                htmlFor="fullName"
                required
                error={error?.fields?.fullName}
              >
                <Input
                  id="fullName"
                  value={form.fullName}
                  autoComplete="name"
                  required
                  onChange={(event) => {
                    update('fullName', event.target.value)
                  }}
                />
              </Field>

              <Field
                label="Mobile number"
                htmlFor="phone"
                required
                hint="Nepal mobile number, 10 digits"
                error={error?.fields?.phone}
              >
                <Input
                  id="phone"
                  value={form.phone}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="98XXXXXXXX"
                  required
                  onChange={(event) => {
                    update('phone', event.target.value)
                  }}
                />
              </Field>

              <Field label="Email (optional)" htmlFor="email" error={error?.fields?.email}>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  autoComplete="email"
                  onChange={(event) => {
                    update('email', event.target.value)
                  }}
                />
              </Field>

              <Field label="Province" htmlFor="province" required error={error?.fields?.province}>
                <Select
                  id="province"
                  value={form.province}
                  onChange={(event) => {
                    update('province', event.target.value as Province)
                  }}
                >
                  {PROVINCES.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="District" htmlFor="district" required error={error?.fields?.district}>
                <Input
                  id="district"
                  list="district-options"
                  value={form.district}
                  placeholder="Start typing, e.g. Kathmandu"
                  autoComplete="address-level2"
                  required
                  onChange={(event) => {
                    update('district', event.target.value)
                  }}
                />
                <datalist id="district-options">
                  {districts.map((district) => (
                    <option key={district} value={district} />
                  ))}
                </datalist>
              </Field>

              <Field
                label="City or municipality"
                htmlFor="city"
                required
                error={error?.fields?.city}
              >
                <Input
                  id="city"
                  value={form.city}
                  autoComplete="address-level1"
                  required
                  onChange={(event) => {
                    update('city', event.target.value)
                  }}
                />
              </Field>

              <Field label="Area or ward" htmlFor="area" required error={error?.fields?.area}>
                <Input
                  id="area"
                  value={form.area}
                  required
                  onChange={(event) => {
                    update('area', event.target.value)
                  }}
                />
              </Field>

              <Field label="Street address" htmlFor="street" required error={error?.fields?.street}>
                <Input
                  id="street"
                  value={form.street}
                  autoComplete="street-address"
                  required
                  onChange={(event) => {
                    update('street', event.target.value)
                  }}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field
                  label="Landmark (optional)"
                  htmlFor="landmark"
                  error={error?.fields?.landmark}
                >
                  <Input
                    id="landmark"
                    value={form.landmark}
                    placeholder="Near the school, opposite the temple..."
                    onChange={(event) => {
                      update('landmark', event.target.value)
                    }}
                  />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field
                  label="Order note (optional)"
                  htmlFor="customerNote"
                  hint="Delivery instructions or a preferred time"
                  error={error?.fields?.customerNote}
                >
                  <Textarea
                    id="customerNote"
                    value={form.customerNote}
                    maxLength={500}
                    className="min-h-20"
                    onChange={(event) => {
                      update('customerNote', event.target.value)
                    }}
                  />
                </Field>
              </div>
            </div>

            {form.district.trim().length > 0 ? (
              <div className="mt-4">
                {zones.loading ? (
                  <p className="text-xs text-muted-stone">Checking delivery availability…</p>
                ) : zone === null ? (
                  <Alert tone="warning">
                    We do not deliver to “{form.district}” yet. Choose another district or{' '}
                    <Link to="/contact" className="font-medium underline underline-offset-2">
                      contact us
                    </Link>
                    .
                  </Alert>
                ) : (
                  <Alert tone="success">
                    {zone.name} · {zone.estimatedDays} days ·{' '}
                    {deliveryFeeMinor === 0 ? 'Free delivery' : formatNpr(zone.feeMinor)}
                  </Alert>
                )}
              </div>
            ) : null}
          </section>

          <section className="rounded-card border border-soft-border bg-white p-5">
            <h2 className="font-display text-xl text-deep-forest">Payment</h2>
            <div className="mt-3 flex items-start gap-3 rounded-control border border-botanical-olive/20 bg-botanical-olive/5 p-4">
              <FiCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-botanical-olive" />
              <div>
                <p className="text-sm font-medium text-charcoal-ink">Cash on delivery</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-stone">
                  Keep the exact amount ready for the courier. For orders above{' '}
                  {formatNpr(1_000_000)} we may request a partial advance by phone.
                </p>
              </div>
            </div>
            {error?.code === 'COD_LIMIT_EXCEEDED' ? (
              <Alert tone="error">{error.message}</Alert>
            ) : null}
          </section>
        </div>

        <aside className="h-fit space-y-4">
          <div className="rounded-card border border-soft-border bg-white p-5">
            <h2 className="font-display text-xl text-deep-forest">Your order</h2>
            <ul className="mt-3 divide-y divide-soft-border">
              {lines.map((line) => (
                <li
                  key={line.variantId}
                  className="flex items-start justify-between gap-3 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-charcoal-ink">{line.productName}</p>
                    <p className="text-xs text-muted-stone">
                      {line.variantLabel} × {line.quantity}
                    </p>
                  </div>
                  <p className="text-charcoal-ink">{formatNpr(line.priceMinor * line.quantity)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-4 border-t border-soft-border pt-4">
              <label
                htmlFor="promo"
                className="text-xs font-semibold uppercase tracking-wide text-muted-stone"
              >
                Promo code
              </label>
              {promo === null ? (
                <div className="mt-1.5 flex gap-2">
                  <Input
                    id="promo"
                    value={promoInput}
                    placeholder="Enter code"
                    onChange={(event) => {
                      setPromoInput(event.target.value.toUpperCase())
                    }}
                  />
                  <Button
                    variant="secondary"
                    loading={applyingPromo}
                    onClick={() => {
                      void applyPromo()
                    }}
                  >
                    Apply
                  </Button>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center justify-between rounded-control border border-success/30 bg-success/5 px-3 py-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-success">
                    <FiTag aria-hidden /> {promo.code} applied
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPromo(null)
                      setPromoInput('')
                    }}
                    className="text-xs text-muted-stone underline underline-offset-2 hover:text-error"
                  >
                    Remove
                  </button>
                </div>
              )}
              {promoError !== null ? (
                <p className="mt-1.5 text-xs text-error">{promoError}</p>
              ) : null}
            </div>

            <dl className="mt-4 space-y-2 border-t border-soft-border pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-stone">Subtotal</dt>
                <dd className="text-charcoal-ink">{formatNpr(subtotalMinor)}</dd>
              </div>
              {promo !== null ? (
                <div className="flex justify-between">
                  <dt className="text-muted-stone">Discount</dt>
                  <dd className="text-success">−{formatNpr(discountMinor)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-muted-stone">Delivery</dt>
                <dd className="text-charcoal-ink">
                  {deliveryFeeMinor === null
                    ? 'Enter district'
                    : deliveryFeeMinor === 0
                      ? 'Free'
                      : formatNpr(deliveryFeeMinor)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-soft-border pt-2 text-base">
                <dt className="font-medium text-charcoal-ink">Total</dt>
                <dd className="font-semibold text-charcoal-ink">{formatNpr(totalMinor)}</dd>
              </div>
            </dl>

            {error !== null ? (
              <div className="mt-4">
                <Alert tone="error">{error.message}</Alert>
              </div>
            ) : null}

            <Button
              className="mt-5 w-full"
              loading={submitting}
              disabled={zone === null}
              onClick={() => {
                void placeOrder()
              }}
            >
              Place order · {formatNpr(totalMinor)}
            </Button>
            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted-stone">
              <FiInfo aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              By placing this order you agree to our{' '}
              <Link to="/pages/terms" className="underline underline-offset-2">
                terms
              </Link>{' '}
              and{' '}
              <Link to="/pages/return-policy" className="underline underline-offset-2">
                return policy
              </Link>
              .
            </p>
          </div>

          <div className="rounded-card border border-soft-border bg-white/60 p-4 text-xs leading-relaxed text-muted-stone">
            <p className="font-medium text-charcoal-ink">What happens next?</p>
            <p className="mt-1">
              We confirm by phone, pack your bottles and hand them to the courier. You pay when they
              arrive.
            </p>
            <Link
              to="/track"
              className="mt-2 inline-block font-medium text-botanical-olive underline underline-offset-2"
            >
              Track an existing order
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
