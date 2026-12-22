import type { Customer, CustomerDetail } from '@/lib/types'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { FiArrowLeft, FiKey, FiSearch, FiUserCheck, FiUserX } from 'react-icons/fi'
import {
  Alert,
  Badge,
  Button,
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
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request } from '@/lib/api'
import {
  formatBusinessDate,
  formatBusinessDateTime,
  formatNpr,
  orderStatusLabel,
} from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

export function CustomersPage() {
  const [search, setSearch] = useState('')
  const [querySearch, setQuerySearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (querySearch.length > 0) query.set('search', querySearch)
  if (status.length > 0) query.set('status', status)
  const customers = useApi<Customer[]>(`/admin/customers?${query.toString()}`)
  const totalPages = customers.meta?.pagination?.totalPages ?? 1

  usePageMeta('Customers')

  return (
    <div>
      <PageHeader
        eyebrow="Relationships"
        title="Customers"
        description="Customer accounts, order history and password support. Guest orders appear in Orders but are not listed here."
      />

      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
          setQuerySearch(search.trim())
        }}
      >
        <label className="relative flex-1">
          <span className="sr-only">Search customers</span>
          <FiSearch
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
          />
          <Input
            value={search}
            className="pl-9"
            placeholder="Name, phone or email"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </label>
        <Select
          aria-label="Filter by status"
          value={status}
          className="sm:w-48"
          onChange={(event) => {
            setPage(1)
            setStatus(event.target.value)
          }}
        >
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {customers.loading ? (
        <PageSpinner label="Loading customers" />
      ) : customers.error !== null ? (
        <Alert tone="error">{customers.error.message}</Alert>
      ) : (customers.data ?? []).length === 0 ? (
        <EmptyState title="No customers match" description="Try another search term or status." />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Customer</Th>
                <Th>Joined</Th>
                <Th>Last sign-in</Th>
                <Th className="text-right">Orders</Th>
                <Th className="text-right">Lifetime value</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {(customers.data ?? []).map((customer) => (
                <tr key={customer.id} className="hover:bg-warm-ivory/60">
                  <Td>
                    <Link
                      to={`/customers/${customer.id}`}
                      className="font-medium text-botanical-olive hover:underline"
                    >
                      {customer.fullName}
                    </Link>
                    <p className="text-xs text-muted-stone">
                      {customer.phone}
                      {customer.email !== null ? ` · ${customer.email}` : ''}
                    </p>
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {formatBusinessDate(customer.createdAt)}
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {customer.lastLoginAt === null
                      ? 'Never'
                      : formatBusinessDate(customer.lastLoginAt)}
                  </Td>
                  <Td className="text-right">{customer.orderCount}</Td>
                  <Td className="text-right font-medium">
                    {formatNpr(customer.lifetimeValueMinor)}
                  </Td>
                  <Td>
                    <Badge tone={customer.status === 'ACTIVE' ? 'success' : 'error'}>
                      {customer.status.toLowerCase()}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-5">
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  )
}

export function CustomerDetailPage() {
  const { id = '' } = useParams()
  const detail = useApi<CustomerDetail>(id.length === 0 ? null : `/admin/customers/${id}`)
  const { notify } = useToast()
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null)

  usePageMeta(detail.data?.customer.fullName ?? 'Customer')

  if (detail.loading) {
    return <PageSpinner label="Loading customer" />
  }

  if (detail.error !== null || detail.data === null) {
    return <Alert tone="error">{detail.error?.message ?? 'Customer not found.'}</Alert>
  }

  const { customer, addresses, orders } = detail.data

  async function toggleStatus(): Promise<void> {
    const next = customer.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'

    if (
      next === 'SUSPENDED' &&
      !window.confirm(
        `Suspend ${customer.fullName}? They will be signed out and blocked from signing in.`,
      )
    ) {
      return
    }

    setSaving(true)
    setError(null)

    try {
      await request(`/admin/customers/${customer.id}/status`, patchBody({ status: next }))
      notify(next === 'ACTIVE' ? 'Customer reactivated.' : 'Customer suspended.')
      detail.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function resetPassword(): Promise<void> {
    setSaving(true)
    setError(null)

    try {
      const { data } = await request<{ temporaryPassword: string | null; message: string }>(
        `/admin/customers/${customer.id}/reset-password`,
        jsonBody(newPassword.trim().length === 0 ? {} : { newPassword: newPassword.trim() }),
      )
      setTemporaryPassword(data.temporaryPassword)
      notify(
        newPassword.trim().length === 0 ? 'Temporary password generated.' : 'Password updated.',
      )
      detail.reload()

      if (newPassword.trim().length > 0) {
        setResetOpen(false)
        setNewPassword('')
      }
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/customers"
            className="inline-flex items-center gap-1 text-xs text-muted-stone underline underline-offset-2 hover:text-botanical-olive"
          >
            <FiArrowLeft aria-hidden /> All customers
          </Link>
          <h1 className="mt-1 font-display text-3xl text-deep-forest">{customer.fullName}</h1>
          <p className="text-xs text-muted-stone">
            {customer.phone}
            {customer.email !== undefined && customer.email !== null ? ` · ${customer.email}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={customer.status === 'ACTIVE' ? 'success' : 'error'}>
            {customer.status.toLowerCase()}
          </Badge>
          <Button
            variant="secondary"
            loading={saving}
            onClick={() => {
              void toggleStatus()
            }}
          >
            {customer.status === 'ACTIVE' ? <FiUserX aria-hidden /> : <FiUserCheck aria-hidden />}
            {customer.status === 'ACTIVE' ? 'Suspend account' : 'Reactivate account'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setResetOpen(true)
              setTemporaryPassword(null)
            }}
          >
            <FiKey aria-hidden /> Reset password
          </Button>
        </div>
      </div>

      {error !== null ? (
        <div className="mb-4">
          <Alert tone="error">{error.message}</Alert>
        </div>
      ) : null}
      {temporaryPassword !== null ? (
        <div className="mb-4">
          <Alert tone="success">
            Temporary password: <strong className="font-mono">{temporaryPassword}</strong>. Share it
            securely; the customer can change it after signing in.
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-6">
          <Section title="Orders" description="Most recent 20 orders.">
            {orders.length === 0 ? (
              <p className="text-sm text-muted-stone">This customer has not ordered yet.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Order</Th>
                    <Th>Placed</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-warm-ivory/60">
                      <Td>
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-medium text-botanical-olive hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </Td>
                      <Td className="text-xs text-muted-stone">
                        {formatBusinessDateTime(order.createdAt)}
                      </Td>
                      <Td className="text-xs">{orderStatusLabel(order.status)}</Td>
                      <Td className="text-right font-medium">{formatNpr(order.totalMinor)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Section>

          <Section title="Saved addresses">
            {addresses.length === 0 ? (
              <p className="text-sm text-muted-stone">No saved addresses.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => (
                  <li
                    key={address.id}
                    className="rounded-control border border-soft-border p-3 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-charcoal-ink">{address.label}</p>
                      {address.isDefault ? <Badge tone="olive">Default</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-stone">
                      {address.fullName} · {address.phone}
                      <br />
                      {address.street}, {address.area}
                      <br />
                      {address.city}, {address.district}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Summary">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-stone">Orders</dt>
                <dd>{customer.orderCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Lifetime value</dt>
                <dd className="font-medium">{formatNpr(customer.lifetimeValueMinor)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Last order</dt>
                <dd>
                  {customer.lastOrderAt === null ? '—' : formatBusinessDate(customer.lastOrderAt)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Joined</dt>
                <dd>{formatBusinessDate(customer.createdAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Last sign-in</dt>
                <dd>
                  {customer.lastLoginAt === null
                    ? 'Never'
                    : formatBusinessDate(customer.lastLoginAt)}
                </dd>
              </div>
              {customer.resetByOwnerAt !== null ? (
                <div className="flex justify-between">
                  <dt className="text-muted-stone">Password reset</dt>
                  <dd>{formatBusinessDate(customer.resetByOwnerAt)}</dd>
                </div>
              ) : null}
            </dl>
          </Section>
        </div>
      </div>

      <Modal
        open={resetOpen}
        title="Reset customer password"
        description="Leave the field blank to generate a temporary password, or set one yourself."
        onClose={() => {
          setResetOpen(false)
        }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setResetOpen(false)
              }}
            >
              Cancel
            </Button>
            <Button
              loading={saving}
              onClick={() => {
                void resetPassword()
              }}
            >
              {newPassword.trim().length === 0 ? 'Generate temporary password' : 'Set password'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field
            label="New password (optional)"
            htmlFor="reset-password"
            hint="At least 8 characters. Blank generates a temporary password."
          >
            <Input
              id="reset-password"
              type="text"
              value={newPassword}
              autoComplete="new-password"
              onChange={(event) => {
                setNewPassword(event.target.value)
              }}
            />
          </Field>
          <p className="text-xs text-muted-stone">
            Resetting the password signs the customer out of every device immediately.
          </p>
        </div>
      </Modal>
    </div>
  )
}
