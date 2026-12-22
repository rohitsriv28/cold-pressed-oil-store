import type { AuditLog, StoreSettings } from '@/lib/types'
import { useEffect, useState } from 'react'
import { FiSave } from 'react-icons/fi'
import {
  Alert,
  Button,
  Field,
  Input,
  PageHeader,
  PageSpinner,
  Pagination,
  Section,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, patchBody, request } from '@/lib/api'
import { formatBusinessDateTime } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

interface SettingsForm {
  storeName: string
  tagline: string
  phone: string
  altPhone: string
  email: string
  addressLine: string
  mapUrl: string
  facebook: string
  instagram: string
  tiktok: string
  youtube: string
  maxCod: string
  lowStockThreshold: string
  invoicePrefix: string
  supportHours: string
  announcementFallback: string
  maintenanceMode: boolean
}

function toForm(settings: StoreSettings): SettingsForm {
  return {
    storeName: settings.storeName,
    tagline: settings.tagline,
    phone: settings.phone,
    altPhone: settings.altPhone ?? '',
    email: settings.email,
    addressLine: settings.addressLine,
    mapUrl: settings.mapUrl ?? '',
    facebook: settings.socials.facebook ?? '',
    instagram: settings.socials.instagram ?? '',
    tiktok: settings.socials.tiktok ?? '',
    youtube: settings.socials.youtube ?? '',
    maxCod: (settings.maxCodMinor / 100).toFixed(2),
    lowStockThreshold: String(settings.lowStockThreshold),
    invoicePrefix: settings.invoicePrefix,
    supportHours: settings.supportHours,
    announcementFallback: settings.announcementFallback ?? '',
    maintenanceMode: settings.maintenanceMode,
  }
}

export function SettingsPage() {
  const settings = useApi<StoreSettings>('/admin/settings')
  const { notify } = useToast()
  const [form, setForm] = useState<SettingsForm | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const [auditPage, setAuditPage] = useState(1)
  const auditPageData = useApi<AuditLog[]>(`/admin/audit-logs?limit=20&page=${auditPage}`)
  const totalPages = auditPageData.meta?.pagination?.totalPages ?? 1

  usePageMeta('Settings')

  useEffect(() => {
    if (settings.data !== null) {
      setForm(toForm(settings.data))
    }
  }, [settings.data])

  function update<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]): void {
    setForm((current) => (current === null ? current : { ...current, [key]: value }))
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()

    if (form === null) {
      return
    }

    setSaving(true)
    setError(null)

    try {
      await request(
        '/admin/settings',
        patchBody({
          storeName: form.storeName.trim(),
          tagline: form.tagline.trim(),
          phone: form.phone.trim(),
          ...(form.altPhone.trim().length === 0 ? {} : { altPhone: form.altPhone.trim() }),
          email: form.email.trim(),
          addressLine: form.addressLine.trim(),
          ...(form.mapUrl.trim().length === 0 ? {} : { mapUrl: form.mapUrl.trim() }),
          socials: {
            ...(form.facebook.trim().length === 0 ? {} : { facebook: form.facebook.trim() }),
            ...(form.instagram.trim().length === 0 ? {} : { instagram: form.instagram.trim() }),
            ...(form.tiktok.trim().length === 0 ? {} : { tiktok: form.tiktok.trim() }),
            ...(form.youtube.trim().length === 0 ? {} : { youtube: form.youtube.trim() }),
          },
          maxCodMinor: Math.round(Number(form.maxCod || '0') * 100),
          lowStockThreshold: Number(form.lowStockThreshold || '0'),
          invoicePrefix: form.invoicePrefix.trim().toUpperCase(),
          supportHours: form.supportHours.trim(),
          ...(form.announcementFallback.trim().length === 0
            ? {}
            : { announcementFallback: form.announcementFallback.trim() }),
          maintenanceMode: form.maintenanceMode,
        }),
      )
      notify('Store settings saved.')
      settings.reload()
      auditPageData.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  if (settings.loading || form === null) {
    return <PageSpinner label="Loading settings" />
  }

  if (settings.error !== null) {
    return <Alert tone="error">{settings.error.message}</Alert>
  }

  return (
    <div>
      <PageHeader
        eyebrow="Store"
        title="Settings"
        description="Contact details, cash-on-delivery ceiling, invoice numbering and maintenance mode. These values feed the storefront directly."
      />

      {error !== null ? (
        <div className="mb-4">
          <Alert tone="error">{error.message}</Alert>
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          void save(event)
        }}
        className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]"
      >
        <div className="space-y-6">
          <Section title="Store identity">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Store name"
                htmlFor="settings-name"
                required
                error={error?.fields?.storeName}
              >
                <Input
                  id="settings-name"
                  value={form.storeName}
                  required
                  onChange={(event) => {
                    update('storeName', event.target.value)
                  }}
                />
              </Field>
              <Field label="Tagline" htmlFor="settings-tagline">
                <Input
                  id="settings-tagline"
                  value={form.tagline}
                  onChange={(event) => {
                    update('tagline', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="Primary phone"
                htmlFor="settings-phone"
                required
                error={error?.fields?.phone}
              >
                <Input
                  id="settings-phone"
                  value={form.phone}
                  required
                  onChange={(event) => {
                    update('phone', event.target.value)
                  }}
                />
              </Field>
              <Field label="Alternate phone" htmlFor="settings-alt-phone">
                <Input
                  id="settings-alt-phone"
                  value={form.altPhone}
                  onChange={(event) => {
                    update('altPhone', event.target.value)
                  }}
                />
              </Field>
              <Field label="Email" htmlFor="settings-email" required error={error?.fields?.email}>
                <Input
                  id="settings-email"
                  type="email"
                  value={form.email}
                  required
                  onChange={(event) => {
                    update('email', event.target.value)
                  }}
                />
              </Field>
              <Field label="Support hours" htmlFor="settings-hours">
                <Input
                  id="settings-hours"
                  value={form.supportHours}
                  placeholder="Sun–Fri, 9am–6pm"
                  onChange={(event) => {
                    update('supportHours', event.target.value)
                  }}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Address" htmlFor="settings-address" required>
                  <Textarea
                    id="settings-address"
                    value={form.addressLine}
                    className="min-h-16"
                    required
                    onChange={(event) => {
                      update('addressLine', event.target.value)
                    }}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Map URL" htmlFor="settings-map">
                  <Input
                    id="settings-map"
                    value={form.mapUrl}
                    placeholder="https://maps.google.com/…"
                    onChange={(event) => {
                      update('mapUrl', event.target.value)
                    }}
                  />
                </Field>
              </div>
            </div>
          </Section>

          <Section title="Social links">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Facebook" htmlFor="settings-facebook">
                <Input
                  id="settings-facebook"
                  value={form.facebook}
                  onChange={(event) => {
                    update('facebook', event.target.value)
                  }}
                />
              </Field>
              <Field label="Instagram" htmlFor="settings-instagram">
                <Input
                  id="settings-instagram"
                  value={form.instagram}
                  onChange={(event) => {
                    update('instagram', event.target.value)
                  }}
                />
              </Field>
              <Field label="TikTok" htmlFor="settings-tiktok">
                <Input
                  id="settings-tiktok"
                  value={form.tiktok}
                  onChange={(event) => {
                    update('tiktok', event.target.value)
                  }}
                />
              </Field>
              <Field label="YouTube" htmlFor="settings-youtube">
                <Input
                  id="settings-youtube"
                  value={form.youtube}
                  onChange={(event) => {
                    update('youtube', event.target.value)
                  }}
                />
              </Field>
            </div>
          </Section>

          <Section title="Operations">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Cash-on-delivery ceiling (NPR)"
                htmlFor="settings-max-cod"
                hint="Orders above this amount require confirmation by phone."
                error={error?.fields?.maxCodMinor}
              >
                <Input
                  id="settings-max-cod"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.maxCod}
                  onChange={(event) => {
                    update('maxCod', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="Low-stock threshold"
                htmlFor="settings-low-stock"
                hint="Available bottles that trigger a low-stock flag."
              >
                <Input
                  id="settings-low-stock"
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(event) => {
                    update('lowStockThreshold', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="Invoice prefix"
                htmlFor="settings-invoice-prefix"
                hint="Used in invoice numbers, e.g. SWK."
              >
                <Input
                  id="settings-invoice-prefix"
                  value={form.invoicePrefix}
                  maxLength={8}
                  onChange={(event) => {
                    update('invoicePrefix', event.target.value.toUpperCase())
                  }}
                />
              </Field>
              <Field
                label="Announcement fallback"
                htmlFor="settings-announcement"
                hint="Shown when no active announcement exists."
              >
                <Input
                  id="settings-announcement"
                  value={form.announcementFallback}
                  onChange={(event) => {
                    update('announcementFallback', event.target.value)
                  }}
                />
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Publish">
            <div className="space-y-3 text-sm">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={form.maintenanceMode}
                  onChange={(event) => {
                    update('maintenanceMode', event.target.checked)
                  }}
                  className="mt-0.5 accent-botanical-olive"
                />
                <span>
                  <span className="font-medium text-charcoal-ink">Maintenance mode</span>
                  <span className="block text-xs text-muted-stone">
                    The storefront shows a temporary closed notice. The admin panel stays available.
                  </span>
                </span>
              </label>
            </div>
            <Button type="submit" loading={saving} className="mt-4 w-full">
              <FiSave aria-hidden /> Save settings
            </Button>
            <p className="mt-2 text-xs text-muted-stone">
              Changes apply to the storefront immediately after saving.
            </p>
          </Section>

          <Section title="Environment">
            <dl className="space-y-2 text-xs text-muted-stone">
              <div className="flex justify-between">
                <dt>Currency</dt>
                <dd className="text-charcoal-ink">NPR</dd>
              </div>
              <div className="flex justify-between">
                <dt>Time zone</dt>
                <dd className="text-charcoal-ink">Asia/Kathmandu</dd>
              </div>
              <div className="flex justify-between">
                <dt>Country</dt>
                <dd className="text-charcoal-ink">Nepal</dd>
              </div>
              <div className="flex justify-between">
                <dt>Payment</dt>
                <dd className="text-charcoal-ink">Cash on delivery</dd>
              </div>
            </dl>
          </Section>
        </div>
      </form>

      <div className="mt-8">
        <Section
          title="Audit log"
          description="Every admin change is recorded. The newest entries appear first."
        >
          {auditPageData.loading ? (
            <PageSpinner label="Loading audit log" />
          ) : auditPageData.error !== null ? (
            <Alert tone="error">{auditPageData.error.message}</Alert>
          ) : (auditPageData.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-stone">No activity recorded yet.</p>
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th>Action</Th>
                    <Th>Entity</Th>
                    <Th>Summary</Th>
                  </tr>
                </thead>
                <tbody>
                  {(auditPageData.data ?? []).map((log) => (
                    <tr key={log.id}>
                      <Td className="whitespace-nowrap text-xs text-muted-stone">
                        {formatBusinessDateTime(log.createdAt)}
                      </Td>
                      <Td className="text-xs">{log.actorName ?? 'System'}</Td>
                      <Td className="text-xs">{log.action.toLowerCase().replaceAll('_', ' ')}</Td>
                      <Td className="text-xs text-muted-stone">{log.entityType}</Td>
                      <Td className="text-xs">{log.summary ?? '—'}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="mt-4">
                <Pagination page={auditPage} totalPages={totalPages} onChange={setAuditPage} />
              </div>
            </>
          )}
        </Section>
      </div>
    </div>
  )
}
