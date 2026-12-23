import type { Address, Order } from '@/lib/types'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { FiEdit2, FiLogOut, FiMapPin, FiPlus, FiTrash2 } from 'react-icons/fi'
import { OrderStatusBadge, OrderSummary } from '@/components/order'
import {
  Alert,
  Badge,
  Button,
  buttonStyles,
  EmptyState,
  Field,
  Input,
  PageSpinner,
  Pagination,
  Select,
} from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { ApiError, patchBody, request } from '@/lib/api'
import { formatBusinessDate, formatNpr } from '@/lib/format'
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

type Tab = 'profile' | 'orders' | 'addresses' | 'security'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'profile', label: 'Profile' },
  { id: 'orders', label: 'Orders' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'security', label: 'Password' },
]

interface AddressForm {
  label: string
  fullName: string
  phone: string
  province: string
  district: string
  city: string
  area: string
  street: string
  landmark: string
  isDefault: boolean
}

const EMPTY_ADDRESS: AddressForm = {
  label: 'Home',
  fullName: '',
  phone: '',
  province: 'Bagmati',
  district: '',
  city: '',
  area: '',
  street: '',
  landmark: '',
  isDefault: false,
}

function ProfileTab() {
  const { user, updateProfile } = useAuth()
  const { notify } = useToast()
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      await updateProfile({ fullName, email: email.trim().length === 0 ? null : email.trim() })
      notify('Profile updated.')
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        void save(event)
      }}
      className="max-w-lg space-y-4 rounded-card border border-soft-border bg-paper p-5 sm:p-6"
    >
      <h2 className="font-display text-xl leading-snug text-deep-forest">Your details</h2>
      <Field label="Full name" htmlFor="profile-name" required error={error?.fields?.fullName}>
        <Input
          id="profile-name"
          value={fullName}
          required
          onChange={(event) => {
            setFullName(event.target.value)
          }}
        />
      </Field>
      <Field
        label="Mobile number"
        htmlFor="profile-phone"
        hint="Contact the store if your number changes."
      >
        <Input id="profile-phone" value={user?.phone ?? ''} disabled />
      </Field>
      <Field label="Email (optional)" htmlFor="profile-email" error={error?.fields?.email}>
        <Input
          id="profile-email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
          }}
        />
      </Field>
      {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
      <Button type="submit" loading={saving}>
        Save changes
      </Button>
    </form>
  )
}

function OrdersTab() {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') ?? '1') || 1
  const orders = useApi<Order[]>(`/orders?page=${page}&limit=10`)
  const totalPages = orders.meta?.pagination?.totalPages ?? 1

  return (
    <div>
      <h2 className="font-display text-xl leading-snug text-deep-forest">Your orders</h2>
      {orders.loading ? (
        <PageSpinner label="Loading orders" />
      ) : orders.error !== null ? (
        <Alert tone="error">{orders.error.message}</Alert>
      ) : (orders.data ?? []).length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="When you place an order it will appear here with its invoice and status."
          action={
            <Link to="/shop" className={buttonStyles('primary')}>
              Start shopping
            </Link>
          }
        />
      ) : (
        <>
          <ul className="mt-4 space-y-3">
            {(orders.data ?? []).map((order) => (
              <li key={order.id} className="rounded-card border border-soft-border bg-paper p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/account/orders/${order.orderNumber}`}
                      className="font-medium tabular-nums text-charcoal-ink transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-muted-stone">
                      {formatBusinessDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-medium tabular-nums text-charcoal-ink">
                      {formatNpr(order.totals.totalMinor)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-stone">
                  {order.items
                    .map((item) => `${item.productName} (${item.variantLabel}) × ${item.quantity}`)
                    .join(', ')}
                </p>
                <div className="mt-3 flex items-center gap-4">
                  <Link
                    to={`/account/orders/${order.orderNumber}`}
                    className={buttonStyles('secondary')}
                  >
                    View details
                  </Link>
                  {order.invoiceAvailable ? (
                    <Link
                      to={`/account/orders/${order.orderNumber}`}
                      className="text-xs text-muted-stone underline underline-offset-2 transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
                    >
                      Invoice
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={(next) => {
                setParams(next === 1 ? {} : { page: String(next) })
              }}
            />
          </div>
        </>
      )}
    </div>
  )
}

function AddressesTab() {
  const addresses = useApi<Address[]>('/account/addresses')
  const { notify } = useToast()
  const [form, setForm] = useState<AddressForm | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  function startAdd(): void {
    setEditingId(null)
    setForm({ ...EMPTY_ADDRESS })
    setError(null)
  }

  function startEdit(address: Address): void {
    setEditingId(address.id)
    setForm({
      label: address.label,
      fullName: address.fullName,
      phone: address.phone.replace(/^\+977/, ''),
      province: address.province,
      district: address.district,
      city: address.city,
      area: address.area,
      street: address.street,
      landmark: address.landmark ?? '',
      isDefault: address.isDefault,
    })
    setError(null)
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()

    if (form === null) {
      return
    }

    setSaving(true)
    setError(null)

    const payload = {
      label: form.label,
      fullName: form.fullName,
      phone: form.phone,
      province: form.province,
      district: form.district,
      city: form.city,
      area: form.area,
      street: form.street,
      ...(form.landmark.trim().length === 0 ? {} : { landmark: form.landmark }),
      isDefault: form.isDefault,
    }

    try {
      if (editingId === null) {
        await request('/account/addresses', { method: 'POST', body: JSON.stringify(payload) })
        notify('Address added.')
      } else {
        await request(`/account/addresses/${editingId}`, patchBody(payload))
        notify('Address updated.')
      }

      setForm(null)
      setEditingId(null)
      addresses.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(address: Address): Promise<void> {
    if (!window.confirm(`Remove the “${address.label || address.fullName}” address?`)) {
      return
    }

    try {
      await request(`/account/addresses/${address.id}`, { method: 'DELETE' })
      notify('Address removed.')
      addresses.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The address could not be removed.',
        'error',
      )
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl leading-snug text-deep-forest">Saved addresses</h2>
        {form === null ? (
          <Button variant="secondary" onClick={startAdd}>
            <FiPlus aria-hidden className="h-4 w-4" /> Add address
          </Button>
        ) : null}
      </div>

      {form !== null ? (
        <form
          onSubmit={(event) => {
            void save(event)
          }}
          className="mt-4 space-y-4 rounded-card border border-soft-border bg-paper p-5 sm:p-6"
        >
          <h3 className="font-display text-xl leading-snug text-deep-forest">
            {editingId === null ? 'New address' : 'Edit address'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" htmlFor="address-label">
              <Input
                id="address-label"
                value={form.label}
                maxLength={40}
                onChange={(event) => {
                  setForm({ ...form, label: event.target.value })
                }}
              />
            </Field>
            <Field
              label="Recipient name"
              htmlFor="address-name"
              required
              error={error?.fields?.fullName}
            >
              <Input
                id="address-name"
                value={form.fullName}
                required
                onChange={(event) => {
                  setForm({ ...form, fullName: event.target.value })
                }}
              />
            </Field>
            <Field
              label="Mobile number"
              htmlFor="address-phone"
              required
              error={error?.fields?.phone}
            >
              <Input
                id="address-phone"
                value={form.phone}
                inputMode="tel"
                required
                onChange={(event) => {
                  setForm({ ...form, phone: event.target.value })
                }}
              />
            </Field>
            <Field label="Province" htmlFor="address-province" required>
              <Select
                id="address-province"
                value={form.province}
                onChange={(event) => {
                  setForm({ ...form, province: event.target.value })
                }}
              >
                {PROVINCES.map((province) => (
                  <option key={province} value={province}>
                    {province}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="District"
              htmlFor="address-district"
              required
              error={error?.fields?.district}
            >
              <Input
                id="address-district"
                value={form.district}
                required
                onChange={(event) => {
                  setForm({ ...form, district: event.target.value })
                }}
              />
            </Field>
            <Field
              label="City or municipality"
              htmlFor="address-city"
              required
              error={error?.fields?.city}
            >
              <Input
                id="address-city"
                value={form.city}
                required
                onChange={(event) => {
                  setForm({ ...form, city: event.target.value })
                }}
              />
            </Field>
            <Field label="Area or ward" htmlFor="address-area" required error={error?.fields?.area}>
              <Input
                id="address-area"
                value={form.area}
                required
                onChange={(event) => {
                  setForm({ ...form, area: event.target.value })
                }}
              />
            </Field>
            <Field
              label="Street address"
              htmlFor="address-street"
              required
              error={error?.fields?.street}
            >
              <Input
                id="address-street"
                value={form.street}
                required
                onChange={(event) => {
                  setForm({ ...form, street: event.target.value })
                }}
              />
            </Field>
            <Field label="Landmark (optional)" htmlFor="address-landmark">
              <Input
                id="address-landmark"
                value={form.landmark}
                onChange={(event) => {
                  setForm({ ...form, landmark: event.target.value })
                }}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => {
                  setForm({ ...form, isDefault: event.target.checked })
                }}
                className="accent-botanical-olive"
              />
              Use as my default address
            </label>
          </div>
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <div className="flex gap-2">
            <Button type="submit" loading={saving}>
              Save address
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setForm(null)
                setEditingId(null)
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        {addresses.loading ? (
          <PageSpinner label="Loading addresses" />
        ) : (addresses.data ?? []).length === 0 ? (
          form === null ? (
            <EmptyState
              title="No saved addresses"
              description="Save an address to check out faster next time."
              action={<Button onClick={startAdd}>Add your first address</Button>}
            />
          ) : null
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {(addresses.data ?? []).map((address) => (
              <li
                key={address.id}
                className="rounded-card border border-soft-border bg-paper p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-charcoal-ink">
                    {address.label || address.fullName}
                    {address.isDefault ? (
                      <span className="ml-2">
                        <Badge tone="olive">Default</Badge>
                      </span>
                    ) : null}
                  </p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        startEdit(address)
                      }}
                      className="rounded-control p-2 text-muted-stone transition-colors duration-150 ease-out-soft hover:bg-botanical-olive/5 hover:text-botanical-olive"
                      aria-label={`Edit ${address.label || address.fullName}`}
                    >
                      <FiEdit2 aria-hidden className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void remove(address)
                      }}
                      className="rounded-control p-2 text-muted-stone transition-colors duration-150 ease-out-soft hover:bg-error/5 hover:text-error"
                      aria-label={`Remove ${address.label || address.fullName}`}
                    >
                      <FiTrash2 aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-xs tabular-nums text-muted-stone">
                  {address.fullName} · {address.phone}
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-muted-stone">
                  <FiMapPin aria-hidden className="mt-0.5 shrink-0" />
                  <span>
                    {address.street}
                    {address.landmark !== null ? `, ${address.landmark}` : ''}
                    <br />
                    {address.area}, {address.city}, {address.district}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function SecurityTab() {
  const { changePassword } = useAuth()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()

    if (form.newPassword !== form.confirm) {
      setError(
        new ApiError(400, 'VALIDATION_ERROR', 'The new passwords do not match.', {
          confirm: ['The new passwords do not match.'],
        }),
      )
      return
    }

    setSaving(true)
    setError(null)

    try {
      await changePassword(form.currentPassword, form.newPassword)
      notify('Password updated. Please sign in again.')
      navigate('/login', { replace: true })
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        void save(event)
      }}
      className="max-w-lg space-y-4 rounded-card border border-soft-border bg-paper p-5 sm:p-6"
    >
      <h2 className="font-display text-xl leading-snug text-deep-forest">Change password</h2>
      <p className="text-xs text-muted-stone">
        Changing your password signs you out on every device.
      </p>
      <Field
        label="Current password"
        htmlFor="current-password"
        required
        error={error?.fields?.currentPassword}
      >
        <Input
          id="current-password"
          type="password"
          value={form.currentPassword}
          autoComplete="current-password"
          required
          onChange={(event) => {
            setForm({ ...form, currentPassword: event.target.value })
          }}
        />
      </Field>
      <Field
        label="New password"
        htmlFor="new-password"
        required
        hint="At least 8 characters."
        error={error?.fields?.newPassword}
      >
        <Input
          id="new-password"
          type="password"
          value={form.newPassword}
          autoComplete="new-password"
          minLength={8}
          required
          onChange={(event) => {
            setForm({ ...form, newPassword: event.target.value })
          }}
        />
      </Field>
      <Field
        label="Confirm new password"
        htmlFor="confirm-password"
        required
        error={error?.fields?.confirm}
      >
        <Input
          id="confirm-password"
          type="password"
          value={form.confirm}
          autoComplete="new-password"
          minLength={8}
          required
          onChange={(event) => {
            setForm({ ...form, confirm: event.target.value })
          }}
        />
      </Field>
      {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
      <Button type="submit" loading={saving}>
        Update password
      </Button>
    </form>
  )
}

export function AccountPage() {
  const { user, initialising, logout } = useAuth()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const tab = (params.get('tab') ?? 'profile') as Tab

  usePageMeta({ title: 'Your account | Swarika', canonicalPath: '/account', noIndex: true })

  if (initialising) {
    return <PageSpinner label="Loading your account" />
  }

  if (user === null) {
    return <Navigate to="/login?redirect=/account" replace />
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl leading-tight text-deep-forest">{user.fullName}</h1>
          <p className="mt-1 text-sm tabular-nums text-muted-stone">{user.phone}</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            // Leave the guarded page before clearing the session, otherwise the
            // route guard redirects to /login while the request is in flight.
            navigate('/', { replace: true })
            void logout()
          }}
        >
          <FiLogOut aria-hidden /> Sign out
        </Button>
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[200px_1fr]">
        <nav
          aria-label="Account sections"
          className="h-fit rounded-card border border-soft-border bg-paper p-2"
        >
          <ul className="space-y-0.5">
            {TABS.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    setParams(entry.id === 'profile' ? {} : { tab: entry.id })
                  }}
                  className={`flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm transition-colors duration-150 ease-out-soft ${
                    tab === entry.id
                      ? 'bg-botanical-olive/10 font-medium text-botanical-olive'
                      : 'text-charcoal-ink hover:bg-botanical-olive/5'
                  }`}
                  aria-current={tab === entry.id ? 'page' : undefined}
                >
                  {entry.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section>
          {tab === 'profile' ? <ProfileTab /> : null}
          {tab === 'orders' ? <OrdersTab /> : null}
          {tab === 'addresses' ? <AddressesTab /> : null}
          {tab === 'security' ? <SecurityTab /> : null}
          {!['profile', 'orders', 'addresses', 'security'].includes(tab) ? <ProfileTab /> : null}
        </section>
      </div>
    </div>
  )
}

export function AccountOrderPage() {
  const { user, initialising } = useAuth()
  const { orderNumber = '' } = useParams()
  const order = useApi<{ order: Order }>(
    user === null || orderNumber.length === 0 ? null : `/orders/${orderNumber}`,
    [user?.id, orderNumber],
  )

  usePageMeta({
    title: 'Order details | Swarika',
    canonicalPath: `/account/orders/${orderNumber}`,
    noIndex: true,
  })

  if (initialising) {
    return <PageSpinner label="Loading order" />
  }

  if (user === null) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(`/account/orders/${orderNumber}`)}`}
        replace
      />
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/account?tab=orders"
        className="text-xs text-muted-stone underline underline-offset-2 transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
      >
        ← Back to your orders
      </Link>
      <div className="mt-4">
        {order.loading ? (
          <PageSpinner label="Loading order" />
        ) : order.error !== null ? (
          <Alert tone="error">{order.error.message}</Alert>
        ) : order.data !== null ? (
          <div className="rounded-panel border border-soft-border bg-paper p-5 sm:p-6">
            <OrderSummary order={order.data.order} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
