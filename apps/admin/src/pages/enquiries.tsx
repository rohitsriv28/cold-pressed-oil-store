import type { BulkEnquiry, ContactMessage } from '@/lib/types'
import { useState } from 'react'
import { FiChevronDown, FiMail, FiMapPin, FiPhone } from 'react-icons/fi'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  PageHeader,
  PageSpinner,
  Pagination,
  Select,
  Textarea,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, patchBody, request } from '@/lib/api'
import { formatBusinessDateTime } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

type TabKey = 'bulk' | 'contact'

const BULK_STATUSES: BulkEnquiry['status'][] = ['NEW', 'CONTACTED', 'QUOTED', 'CONVERTED', 'CLOSED']
const CONTACT_STATUSES: ContactMessage['status'][] = ['NEW', 'IN_PROGRESS', 'RESOLVED']

function statusTone(status: string): 'success' | 'amber' | 'info' | 'stone' | 'error' {
  if (status === 'CONVERTED' || status === 'RESOLVED') return 'success'
  if (status === 'NEW') return 'amber'
  if (status === 'CLOSED') return 'stone'
  if (status === 'QUOTED' || status === 'IN_PROGRESS') return 'info'
  return 'stone'
}

export function EnquiriesPage() {
  const [tab, setTab] = useState<TabKey>('bulk')

  usePageMeta('Enquiries')

  return (
    <div>
      <PageHeader
        eyebrow="Relationships"
        title="Enquiries"
        description="Bulk-order requests and contact messages from the storefront. Keep statuses current so nothing slips."
      />

      <div className="mb-5 flex gap-2 border-b border-soft-border pb-3">
        {(
          [
            { key: 'bulk', label: 'Bulk orders' },
            { key: 'contact', label: 'Contact messages' },
          ] as const
        ).map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => {
              setTab(entry.key)
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm ${
              tab === entry.key
                ? 'bg-botanical-olive text-white'
                : 'text-muted-stone hover:bg-botanical-olive/5 hover:text-botanical-olive'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'bulk' ? <BulkSection /> : <ContactSection />}
    </div>
  )
}

function BulkSection() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (status.length > 0) query.set('status', status)
  const enquiries = useApi<BulkEnquiry[]>(`/admin/enquiries/bulk?${query.toString()}`)
  const totalPages = enquiries.meta?.pagination?.totalPages ?? 1

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <Select
          aria-label="Filter bulk enquiries"
          value={status}
          className="w-48"
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">Any status</option>
          {BULK_STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {entry.toLowerCase()}
            </option>
          ))}
        </Select>
      </div>

      {enquiries.loading ? (
        <PageSpinner label="Loading enquiries" />
      ) : enquiries.error !== null ? (
        <Alert tone="error">{enquiries.error.message}</Alert>
      ) : (enquiries.data ?? []).length === 0 ? (
        <EmptyState
          title="No bulk enquiries"
          description="Bulk quote requests from the storefront appear here."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {(enquiries.data ?? []).map((enquiry) => (
              <EnquiryCard key={enquiry.id} enquiry={enquiry} onChanged={enquiries.reload} />
            ))}
          </ul>
          <div className="mt-5">
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  )
}

function EnquiryCard({ enquiry, onChanged }: { enquiry: BulkEnquiry; onChanged: () => void }) {
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState(enquiry.status)
  const [notes, setNotes] = useState(enquiry.adminNotes ?? '')
  const [saving, setSaving] = useState(false)

  async function save(): Promise<void> {
    setSaving(true)

    try {
      await request(
        `/admin/enquiries/bulk/${enquiry.id}`,
        patchBody({ status, ...(notes.trim().length === 0 ? {} : { adminNotes: notes.trim() }) }),
      )
      notify('Enquiry updated.')
      onChanged()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The enquiry could not be saved.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="rounded-card border border-soft-border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-charcoal-ink">{enquiry.name}</p>
            <Badge tone={statusTone(enquiry.status)}>{enquiry.status.toLowerCase()}</Badge>
            {enquiry.organization !== null ? (
              <span className="text-xs text-muted-stone">{enquiry.organization}</span>
            ) : null}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-stone">
            <span className="inline-flex items-center gap-1">
              <FiPhone aria-hidden /> {enquiry.phone}
            </span>
            {enquiry.email !== null ? (
              <a
                href={`mailto:${enquiry.email}`}
                className="inline-flex items-center gap-1 hover:text-botanical-olive"
              >
                <FiMail aria-hidden /> {enquiry.email}
              </a>
            ) : null}
            <span>{formatBusinessDateTime(enquiry.createdAt)}</span>
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen((current) => !current)
          }}
        >
          {open ? 'Hide details' : 'Open'}
          <FiChevronDown aria-hidden className={open ? 'rotate-180 transition' : 'transition'} />
        </Button>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-charcoal-ink/85">{enquiry.message}</p>

      {enquiry.productInterest !== null || enquiry.estimatedQuantity !== null ? (
        <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-stone">
          {enquiry.productInterest !== null ? (
            <span>Products: {enquiry.productInterest}</span>
          ) : null}
          {enquiry.estimatedQuantity !== null ? (
            <span>Quantity: {enquiry.estimatedQuantity}</span>
          ) : null}
        </p>
      ) : null}

      {open ? (
        <div className="mt-3 grid gap-3 border-t border-soft-border pt-3 sm:grid-cols-[0.5fr_1fr_auto]">
          <Field label="Status" htmlFor={`bulk-status-${enquiry.id}`}>
            <Select
              id={`bulk-status-${enquiry.id}`}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as BulkEnquiry['status'])
              }}
            >
              {BULK_STATUSES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry.toLowerCase()}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Internal notes" htmlFor={`bulk-notes-${enquiry.id}`}>
            <Textarea
              id={`bulk-notes-${enquiry.id}`}
              value={notes}
              className="min-h-16"
              maxLength={2000}
              onChange={(event) => {
                setNotes(event.target.value)
              }}
            />
          </Field>
          <div className="flex items-end">
            <Button
              loading={saving}
              onClick={() => {
                void save()
              }}
            >
              Save
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

function ContactSection() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (status.length > 0) query.set('status', status)
  const messages = useApi<ContactMessage[]>(`/admin/enquiries/contact?${query.toString()}`)
  const totalPages = messages.meta?.pagination?.totalPages ?? 1

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <Select
          aria-label="Filter contact messages"
          value={status}
          className="w-48"
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">Any status</option>
          {CONTACT_STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {entry.toLowerCase()}
            </option>
          ))}
        </Select>
      </div>

      {messages.loading ? (
        <PageSpinner label="Loading messages" />
      ) : messages.error !== null ? (
        <Alert tone="error">{messages.error.message}</Alert>
      ) : (messages.data ?? []).length === 0 ? (
        <EmptyState
          title="No messages"
          description="Contact form messages from the storefront appear here."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {(messages.data ?? []).map((message) => (
              <MessageCard key={message.id} message={message} onChanged={messages.reload} />
            ))}
          </ul>
          <div className="mt-5">
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  )
}

function MessageCard({ message, onChanged }: { message: ContactMessage; onChanged: () => void }) {
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState(message.status)
  const [notes, setNotes] = useState(message.adminNotes ?? '')
  const [saving, setSaving] = useState(false)

  async function save(): Promise<void> {
    setSaving(true)

    try {
      await request(
        `/admin/enquiries/contact/${message.id}`,
        patchBody({ status, ...(notes.trim().length === 0 ? {} : { adminNotes: notes.trim() }) }),
      )
      notify('Message updated.')
      onChanged()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The message could not be saved.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="rounded-card border border-soft-border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-charcoal-ink">{message.subject}</p>
            <Badge tone={statusTone(message.status)}>
              {message.status.toLowerCase().replace('_', ' ')}
            </Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-stone">
            <span>{message.name}</span>
            <span className="inline-flex items-center gap-1">
              <FiPhone aria-hidden /> {message.phone}
            </span>
            {message.email !== null ? (
              <a
                href={`mailto:${message.email}`}
                className="inline-flex items-center gap-1 hover:text-botanical-olive"
              >
                <FiMail aria-hidden /> {message.email}
              </a>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <FiMapPin aria-hidden /> {formatBusinessDateTime(message.createdAt)}
            </span>
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setOpen((current) => !current)
          }}
        >
          {open ? 'Hide details' : 'Open'}
          <FiChevronDown aria-hidden className={open ? 'rotate-180 transition' : 'transition'} />
        </Button>
      </div>

      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal-ink/85">
        {message.message}
      </p>

      {open ? (
        <div className="mt-3 grid gap-3 border-t border-soft-border pt-3 sm:grid-cols-[0.5fr_1fr_auto]">
          <Field label="Status" htmlFor={`contact-status-${message.id}`}>
            <Select
              id={`contact-status-${message.id}`}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ContactMessage['status'])
              }}
            >
              {CONTACT_STATUSES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry.toLowerCase().replace('_', ' ')}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Internal notes" htmlFor={`contact-notes-${message.id}`}>
            <Textarea
              id={`contact-notes-${message.id}`}
              value={notes}
              className="min-h-16"
              maxLength={2000}
              onChange={(event) => {
                setNotes(event.target.value)
              }}
            />
          </Field>
          <div className="flex items-end">
            <Button
              loading={saving}
              onClick={() => {
                void save()
              }}
            >
              Save
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}
