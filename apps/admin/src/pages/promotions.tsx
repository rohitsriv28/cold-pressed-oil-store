import type { Promotion } from '@/lib/types'
import { useState } from 'react'
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi'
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
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request } from '@/lib/api'
import { formatBusinessDate, formatNpr, fromDateTimeLocal, toDateTimeLocal } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

interface PromoForm {
  code: string
  description: string
  discountType: 'PERCENTAGE' | 'FIXED'
  value: string
  minSubtotal: string
  maxDiscount: string
  startsAt: string
  endsAt: string
  usageLimit: string
  perCustomerLimit: string
  isActive: boolean
}

const EMPTY: PromoForm = {
  code: '',
  description: '',
  discountType: 'PERCENTAGE',
  value: '',
  minSubtotal: '',
  maxDiscount: '',
  startsAt: '',
  endsAt: '',
  usageLimit: '',
  perCustomerLimit: '1',
  isActive: true,
}

function toForm(promo: Promotion): PromoForm {
  return {
    code: promo.code,
    description: promo.description ?? '',
    discountType: promo.discountType,
    value:
      promo.discountType === 'PERCENTAGE' ? String(promo.value) : (promo.value / 100).toFixed(2),
    minSubtotal: promo.minSubtotalMinor === 0 ? '' : (promo.minSubtotalMinor / 100).toFixed(2),
    maxDiscount: promo.maxDiscountMinor === null ? '' : (promo.maxDiscountMinor / 100).toFixed(2),
    startsAt: toDateTimeLocal(promo.startsAt),
    endsAt: toDateTimeLocal(promo.endsAt),
    usageLimit: promo.usageLimit === null ? '' : String(promo.usageLimit),
    perCustomerLimit: String(promo.perCustomerLimit),
    isActive: promo.isActive,
  }
}

export function PromotionsPage() {
  const promos = useApi<Promotion[]>('/admin/promotions?limit=100')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Promotion | null>(null)
  const [form, setForm] = useState<PromoForm>(EMPTY)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  usePageMeta('Promotions')

  function openCreate(): void {
    setEditing(null)
    setForm(EMPTY)
    setError(null)
    setOpen(true)
  }

  function openEdit(promo: Promotion): void {
    setEditing(promo)
    setForm(toForm(promo))
    setError(null)
    setOpen(true)
  }

  function update<K extends keyof PromoForm>(key: K, value: PromoForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const numericValue = Number(form.value)
    const value =
      form.discountType === 'PERCENTAGE' ? Math.round(numericValue) : Math.round(numericValue * 100)
    const payload = {
      code: form.code.trim().toUpperCase(),
      ...(form.description.trim().length === 0 ? {} : { description: form.description.trim() }),
      discountType: form.discountType,
      value,
      minSubtotalMinor:
        form.minSubtotal.trim().length === 0 ? 0 : Math.round(Number(form.minSubtotal) * 100),
      ...(form.maxDiscount.trim().length === 0
        ? {}
        : { maxDiscountMinor: Math.round(Number(form.maxDiscount) * 100) }),
      ...(form.startsAt.length === 0 ? {} : { startsAt: fromDateTimeLocal(form.startsAt) }),
      ...(form.endsAt.length === 0 ? {} : { endsAt: fromDateTimeLocal(form.endsAt) }),
      ...(form.usageLimit.trim().length === 0 ? {} : { usageLimit: Number(form.usageLimit) }),
      perCustomerLimit: Number(form.perCustomerLimit || '1'),
      isActive: form.isActive,
    }

    try {
      if (editing === null) {
        await request('/admin/promotions', jsonBody(payload))
        notify('Promo code created.')
      } else {
        await request(`/admin/promotions/${editing.id}`, patchBody(payload))
        notify('Promo code updated.')
      }
      setOpen(false)
      promos.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function deactivate(promo: Promotion): Promise<void> {
    if (!window.confirm(`Deactivate ${promo.code}?`)) {
      return
    }

    try {
      await request(`/admin/promotions/${promo.id}`, { method: 'DELETE' })
      notify('Promo code deactivated.')
      promos.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The promo could not be deactivated.',
        'error',
      )
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Marketing"
        title="Promotions"
        description="Percentage or fixed discounts with minimum spend, usage limits and a date window. Codes are applied at checkout."
        actions={
          <Button onClick={openCreate}>
            <FiPlus aria-hidden /> New promo code
          </Button>
        }
      />

      {promos.loading ? (
        <PageSpinner label="Loading promotions" />
      ) : promos.error !== null ? (
        <Alert tone="error">{promos.error.message}</Alert>
      ) : (promos.data ?? []).length === 0 ? (
        <EmptyState
          title="No promo codes yet"
          description="Create a code for a festival offer or a first-order discount."
          action={<Button onClick={openCreate}>New promo code</Button>}
        />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Discount</Th>
                <Th>Minimum spend</Th>
                <Th>Window</Th>
                <Th className="text-right">Used</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {(promos.data ?? []).map((promo) => {
                const expired = promo.endsAt !== null && new Date(promo.endsAt) < new Date()

                return (
                  <tr key={promo.id} className="hover:bg-warm-ivory/60">
                    <Td>
                      <p className="font-mono font-medium text-charcoal-ink">{promo.code}</p>
                      {promo.description !== null ? (
                        <p className="text-xs text-muted-stone">{promo.description}</p>
                      ) : null}
                    </Td>
                    <Td>
                      {promo.discountType === 'PERCENTAGE'
                        ? `${promo.value}%`
                        : formatNpr(promo.value)}
                      {promo.maxDiscountMinor !== null ? (
                        <p className="text-xs text-muted-stone">
                          Max {formatNpr(promo.maxDiscountMinor)}
                        </p>
                      ) : null}
                    </Td>
                    <Td className="text-xs">
                      {promo.minSubtotalMinor === 0 ? 'None' : formatNpr(promo.minSubtotalMinor)}
                    </Td>
                    <Td className="text-xs text-muted-stone">
                      {formatBusinessDate(promo.startsAt)}
                      {promo.endsAt !== null
                        ? ` → ${formatBusinessDate(promo.endsAt)}`
                        : ' → no end'}
                    </Td>
                    <Td className="text-right text-xs">
                      {promo.usedCount}
                      {promo.usageLimit !== null ? ` / ${promo.usageLimit}` : ''}
                    </Td>
                    <Td>
                      <Badge tone={!promo.isActive ? 'stone' : expired ? 'amber' : 'success'}>
                        {!promo.isActive ? 'inactive' : expired ? 'expired' : 'active'}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            openEdit(promo)
                          }}
                          className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                          aria-label={`Edit ${promo.code}`}
                        >
                          <FiEdit2 aria-hidden className="h-4 w-4" />
                        </button>
                        {promo.isActive ? (
                          <button
                            type="button"
                            onClick={() => {
                              void deactivate(promo)
                            }}
                            className="rounded p-1.5 text-muted-stone hover:text-error"
                            aria-label={`Deactivate ${promo.code}`}
                          >
                            <FiTrash2 aria-hidden className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
          <div className="mt-5">
            <Pagination page={1} totalPages={1} onChange={() => undefined} />
          </div>
        </>
      )}

      <Modal
        open={open}
        wide
        title={editing === null ? 'New promo code' : `Edit ${editing.code}`}
        onClose={() => {
          setOpen(false)
        }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setOpen(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="promo-form" loading={saving}>
              Save promo code
            </Button>
          </>
        }
      >
        <form
          id="promo-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Code"
              htmlFor="promo-code"
              required
              error={error?.fields?.code}
              hint="Letters and numbers; stored uppercase."
            >
              <Input
                id="promo-code"
                value={form.code}
                required
                className="font-mono uppercase"
                onChange={(event) => {
                  update('code', event.target.value.toUpperCase())
                }}
              />
            </Field>
            <Field label="Discount type" htmlFor="promo-type" required>
              <Select
                id="promo-type"
                value={form.discountType}
                onChange={(event) => {
                  update('discountType', event.target.value as PromoForm['discountType'])
                }}
              >
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED">Fixed amount (NPR)</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label={form.discountType === 'PERCENTAGE' ? 'Percentage off' : 'Amount off (NPR)'}
              htmlFor="promo-value"
              required
              error={error?.fields?.value}
            >
              <Input
                id="promo-value"
                type="number"
                min="0"
                step={form.discountType === 'PERCENTAGE' ? '1' : '0.01'}
                value={form.value}
                required
                onChange={(event) => {
                  update('value', event.target.value)
                }}
              />
            </Field>
            <Field label="Minimum spend (NPR)" htmlFor="promo-min">
              <Input
                id="promo-min"
                type="number"
                min="0"
                step="0.01"
                value={form.minSubtotal}
                onChange={(event) => {
                  update('minSubtotal', event.target.value)
                }}
              />
            </Field>
            <Field label="Maximum discount (NPR)" htmlFor="promo-max" hint="Optional cap.">
              <Input
                id="promo-max"
                type="number"
                min="0"
                step="0.01"
                value={form.maxDiscount}
                onChange={(event) => {
                  update('maxDiscount', event.target.value)
                }}
              />
            </Field>
          </div>
          <Field label="Description" htmlFor="promo-description">
            <Textarea
              id="promo-description"
              value={form.description}
              maxLength={300}
              className="min-h-16"
              placeholder="Dashain offer, first order…"
              onChange={(event) => {
                update('description', event.target.value)
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" htmlFor="promo-starts" hint="Blank starts immediately.">
              <Input
                id="promo-starts"
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => {
                  update('startsAt', event.target.value)
                }}
              />
            </Field>
            <Field label="Ends" htmlFor="promo-ends" hint="Blank never expires.">
              <Input
                id="promo-ends"
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) => {
                  update('endsAt', event.target.value)
                }}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Total usage limit" htmlFor="promo-usage" hint="Blank unlimited.">
              <Input
                id="promo-usage"
                type="number"
                min="1"
                value={form.usageLimit}
                onChange={(event) => {
                  update('usageLimit', event.target.value)
                }}
              />
            </Field>
            <Field label="Per-customer limit" htmlFor="promo-per-customer" required>
              <Input
                id="promo-per-customer"
                type="number"
                min="1"
                value={form.perCustomerLimit}
                required
                onChange={(event) => {
                  update('perCustomerLimit', event.target.value)
                }}
              />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => {
                  update('isActive', event.target.checked)
                }}
                className="accent-botanical-olive"
              />
              Active
            </label>
          </div>
        </form>
      </Modal>
    </div>
  )
}
