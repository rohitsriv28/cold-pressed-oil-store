import type { DeliveryZone } from '@/lib/types'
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
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request } from '@/lib/api'
import { formatNpr } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

interface ZoneForm {
  name: string
  districts: string
  cities: string
  fee: string
  freeDelivery: string
  codEnabled: boolean
  estimatedDays: string
  isActive: boolean
}

const EMPTY: ZoneForm = {
  name: '',
  districts: '',
  cities: '',
  fee: '',
  freeDelivery: '',
  codEnabled: true,
  estimatedDays: '2-4',
  isActive: true,
}

function toForm(zone: DeliveryZone): ZoneForm {
  return {
    name: zone.name,
    districts: zone.districts.join('\n'),
    cities: (zone.cities ?? []).join('\n'),
    fee: (zone.feeMinor / 100).toFixed(2),
    freeDelivery:
      zone.freeDeliveryThresholdMinor === null
        ? ''
        : (zone.freeDeliveryThresholdMinor / 100).toFixed(2),
    codEnabled: zone.codEnabled,
    estimatedDays: zone.estimatedDays,
    isActive: zone.isActive,
  }
}

export function DeliveryZonesPage() {
  const zones = useApi<DeliveryZone[]>('/admin/delivery-zones')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<DeliveryZone | null>(null)
  const [form, setForm] = useState<ZoneForm>(EMPTY)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  usePageMeta('Delivery zones')

  function openCreate(): void {
    setEditing(null)
    setForm(EMPTY)
    setError(null)
    setOpen(true)
  }

  function openEdit(zone: DeliveryZone): void {
    setEditing(zone)
    setForm(toForm(zone))
    setError(null)
    setOpen(true)
  }

  function update<K extends keyof ZoneForm>(key: K, value: ZoneForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const districts = form.districts
      .split('\n')
      .map((district) => district.trim())
      .filter((district) => district.length > 0)

    const cities = form.cities
      .split('\n')
      .map((city) => city.trim())
      .filter((city) => city.length > 0)

    const payload = {
      name: form.name.trim(),
      districts,
      cities,
      feeMinor: Math.round(Number(form.fee) * 100),
      freeDeliveryThresholdMinor:
        form.freeDelivery.trim().length === 0 ? null : Math.round(Number(form.freeDelivery) * 100),
      codEnabled: form.codEnabled,
      estimatedDays: form.estimatedDays.trim(),
      isActive: form.isActive,
    }

    try {
      if (editing === null) {
        await request('/admin/delivery-zones', jsonBody(payload))
        notify('Delivery zone created.')
      } else {
        await request(`/admin/delivery-zones/${editing.id}`, patchBody(payload))
        notify('Delivery zone updated.')
      }
      setOpen(false)
      zones.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function deactivate(zone: DeliveryZone): Promise<void> {
    if (!window.confirm(`Deactivate ${zone.name}?`)) {
      return
    }

    try {
      await request(`/admin/delivery-zones/${zone.id}`, { method: 'DELETE' })
      notify('Delivery zone deactivated.')
      zones.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The zone could not be deactivated.',
        'error',
      )
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Delivery zones"
        description="Delivery fee, free-delivery threshold and cash-on-delivery availability by district and optional city/municipality. A city-specific zone takes priority over a district-wide zone at checkout."
        actions={
          <Button onClick={openCreate}>
            <FiPlus aria-hidden /> New zone
          </Button>
        }
      />

      {zones.loading ? (
        <PageSpinner label="Loading zones" />
      ) : zones.error !== null ? (
        <Alert tone="error">{zones.error.message}</Alert>
      ) : (zones.data ?? []).length === 0 ? (
        <EmptyState
          title="No delivery zones"
          description="Checkout cannot complete without at least one active zone."
          action={<Button onClick={openCreate}>New zone</Button>}
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Zone</Th>
              <Th>Districts</Th>
              <Th>Cities / municipalities</Th>
              <Th className="text-right">Fee</Th>
              <Th className="text-right">Free over</Th>
              <Th>Estimate</Th>
              <Th>COD</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {(zones.data ?? []).map((zone) => (
              <tr key={zone.id} className="hover:bg-warm-ivory/60">
                <Td className="font-medium text-charcoal-ink">{zone.name}</Td>
                <Td className="max-w-xs text-xs text-muted-stone">{zone.districts.join(', ')}</Td>
                <Td className="max-w-xs text-xs text-muted-stone">
                  {(zone.cities ?? []).length > 0 ? (zone.cities ?? []).join(', ') : 'All district'}
                </Td>
                <Td className="text-right">{formatNpr(zone.feeMinor)}</Td>
                <Td className="text-right text-xs">
                  {zone.freeDeliveryThresholdMinor === null
                    ? '—'
                    : formatNpr(zone.freeDeliveryThresholdMinor)}
                </Td>
                <Td className="text-xs text-muted-stone">{zone.estimatedDays}</Td>
                <Td>
                  <Badge tone={zone.codEnabled ? 'success' : 'stone'}>
                    {zone.codEnabled ? 'yes' : 'no'}
                  </Badge>
                </Td>
                <Td>
                  <Badge tone={zone.isActive ? 'success' : 'stone'}>
                    {zone.isActive ? 'active' : 'inactive'}
                  </Badge>
                </Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        openEdit(zone)
                      }}
                      className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                      aria-label={`Edit ${zone.name}`}
                    >
                      <FiEdit2 aria-hidden className="h-4 w-4" />
                    </button>
                    {zone.isActive ? (
                      <button
                        type="button"
                        onClick={() => {
                          void deactivate(zone)
                        }}
                        className="rounded p-1.5 text-muted-stone hover:text-error"
                        aria-label={`Deactivate ${zone.name}`}
                      >
                        <FiTrash2 aria-hidden className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal
        open={open}
        wide
        title={editing === null ? 'New delivery zone' : `Edit ${editing.name}`}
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
            <Button type="submit" form="zone-form" loading={saving}>
              Save zone
            </Button>
          </>
        }
      >
        <form
          id="zone-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <Field label="Zone name" htmlFor="zone-name" required>
            <Input
              id="zone-name"
              value={form.name}
              required
              placeholder="Kathmandu Valley"
              onChange={(event) => {
                update('name', event.target.value)
              }}
            />
          </Field>
          <Field
            label="Districts"
            htmlFor="zone-districts"
            required
            hint="One district per line. These must match the districts offered at checkout."
          >
            <Textarea
              id="zone-districts"
              value={form.districts}
              className="min-h-28 font-mono text-xs"
              required
              onChange={(event) => {
                update('districts', event.target.value)
              }}
            />
          </Field>
          <Field
            label="Cities or municipalities (optional)"
            htmlFor="zone-cities"
            hint="One per line. Leave blank to cover the whole district. When set, this zone only applies to matching cities and takes priority over a district-wide zone."
          >
            <Textarea
              id="zone-cities"
              value={form.cities}
              className="min-h-24 font-mono text-xs"
              placeholder={'Birgunj\nBirgunj Metropolitan City'}
              onChange={(event) => {
                update('cities', event.target.value)
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Delivery fee (NPR)" htmlFor="zone-fee" required>
              <Input
                id="zone-fee"
                type="number"
                min="0"
                step="0.01"
                value={form.fee}
                required
                onChange={(event) => {
                  update('fee', event.target.value)
                }}
              />
            </Field>
            <Field
              label="Free delivery over (NPR)"
              htmlFor="zone-free"
              hint="Leave blank to always charge delivery."
            >
              <Input
                id="zone-free"
                type="number"
                min="0"
                step="0.01"
                value={form.freeDelivery}
                onChange={(event) => {
                  update('freeDelivery', event.target.value)
                }}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Estimated delivery" htmlFor="zone-days" required>
              <Input
                id="zone-days"
                value={form.estimatedDays}
                required
                placeholder="2-4"
                onChange={(event) => {
                  update('estimatedDays', event.target.value)
                }}
              />
            </Field>
            <div className="flex items-end gap-6 pb-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.codEnabled}
                  onChange={(event) => {
                    update('codEnabled', event.target.checked)
                  }}
                  className="accent-botanical-olive"
                />
                COD available
              </label>
              <label className="flex items-center gap-2">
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
          </div>
        </form>
      </Modal>
    </div>
  )
}
