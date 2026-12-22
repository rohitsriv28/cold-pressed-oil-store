import type { ContentPage, Faq } from '@/lib/types'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { FiChevronDown, FiMail, FiMapPin, FiPhone } from 'react-icons/fi'
import {
  Alert,
  Button,
  buttonStyles,
  EmptyState,
  Field,
  Input,
  PageSpinner,
  Textarea,
} from '@/components/ui'
import { useSettings } from '@/context/SettingsContext'
import { useToast } from '@/context/ToastContext'
import { ApiError, request } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

export function ContentPageView({ slug: fixedSlug }: { slug?: string }) {
  const { slug: paramSlug = '' } = useParams()
  const slug = fixedSlug ?? paramSlug
  const page = useApi<ContentPage>(slug.length === 0 ? null : `/content/pages/${slug}`)

  usePageMeta({
    title: page.data?.seoTitle ?? (page.data === null ? 'Swarika' : `${page.data.title} | Swarika`),
    description: page.data?.seoDescription ?? undefined,
    canonicalPath: `/pages/${slug}`,
  })

  if (page.loading) {
    return <PageSpinner label="Loading page" />
  }

  if (page.error !== null || page.data === null) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Page not found"
          description="This page may have been moved or unpublished."
          action={
            <Link to="/" className={buttonStyles('primary')}>
              Back to the store
            </Link>
          }
        />
      </div>
    )
  }

  const paragraphs = page.data.body
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim().length > 0)

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
        {page.data.type}
      </p>
      <h1 className="mt-2 font-display text-4xl leading-tight text-deep-forest sm:text-5xl">
        {page.data.title}
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-charcoal-ink/85 sm:text-base">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>
      <p className="mt-10 border-t border-soft-border pt-4 text-xs text-muted-stone">
        Last updated{' '}
        {new Date(page.data.updatedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}.
      </p>
    </article>
  )
}

export function FaqPage() {
  const faqs = useApi<Faq[]>('/content/faqs')
  const [open, setOpen] = useState<string | null>(null)

  usePageMeta({
    title: 'Frequently asked questions | Swarika',
    description:
      'Answers about cold-pressed oil, delivery across Nepal, storage and cash on delivery.',
    canonicalPath: '/faq',
  })

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
        Questions
      </p>
      <h1 className="mt-2 font-display text-4xl text-deep-forest">Good to know</h1>
      <p className="mt-2 text-sm text-muted-stone">
        Still unsure?{' '}
        <Link
          to="/contact"
          className="font-medium text-botanical-olive underline underline-offset-2"
        >
          Send us a message
        </Link>{' '}
        or call the store during support hours.
      </p>

      <div className="mt-8">
        {faqs.loading ? (
          <PageSpinner label="Loading questions" />
        ) : faqs.error !== null ? (
          <Alert tone="error">The questions could not be loaded.</Alert>
        ) : (faqs.data ?? []).length === 0 ? (
          <EmptyState title="No questions published yet" />
        ) : (
          <ul className="divide-y divide-soft-border rounded-card border border-soft-border bg-white">
            {(faqs.data ?? []).map((faq) => {
              const expanded = open === faq.id

              return (
                <li key={faq.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    onClick={() => {
                      setOpen(expanded ? null : faq.id)
                    }}
                    aria-expanded={expanded}
                  >
                    <span className="text-sm font-medium text-charcoal-ink">{faq.question}</span>
                    <FiChevronDown
                      aria-hidden
                      className={`h-4 w-4 shrink-0 text-muted-stone transition ${expanded ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {expanded ? (
                    <div className="px-5 pb-5 text-sm leading-relaxed text-muted-stone">
                      {faq.answer}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

interface ContactForm {
  name: string
  phone: string
  email: string
  subject: string
  message: string
}

export function ContactPage() {
  const { settings } = useSettings()
  const { notify } = useToast()
  const [form, setForm] = useState<ContactForm>({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  })
  const [error, setError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  usePageMeta({
    title: 'Contact the store | Swarika',
    description:
      'Call, write or visit Swarika for order help, wholesale enquiries and product questions.',
    canonicalPath: '/contact',
  })

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await request('/enquiries/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          ...(form.email.trim().length === 0 ? {} : { email: form.email.trim() }),
          subject: form.subject,
          message: form.message,
        }),
      })
      setSent(true)
      setForm({ name: '', phone: '', email: '', subject: '', message: '' })
      notify('Your message has been received.')
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
        Contact
      </p>
      <h1 className="mt-2 font-display text-4xl text-deep-forest">Talk to us</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-stone">
        Order questions, bulk pricing, a bottle that arrived damaged or simply a cooking tip - we
        answer every message.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4 rounded-card border border-soft-border bg-white p-6 text-sm">
          <h2 className="font-display text-xl text-deep-forest">Store details</h2>
          {settings !== null ? (
            <ul className="space-y-3">
              <li className="flex items-start gap-2.5">
                <FiPhone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-harvest-amber" />
                <span>
                  <a
                    href={`tel:${settings.phone}`}
                    className="font-medium text-charcoal-ink hover:text-botanical-olive"
                  >
                    {settings.phone}
                  </a>
                  {settings.altPhone !== null ? (
                    <span className="block text-xs text-muted-stone">Alt: {settings.altPhone}</span>
                  ) : null}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <FiMail aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-harvest-amber" />
                <a
                  href={`mailto:${settings.email}`}
                  className="text-charcoal-ink hover:text-botanical-olive"
                >
                  {settings.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <FiMapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-harvest-amber" />
                <span className="text-charcoal-ink">
                  {settings.addressLine}
                  {settings.mapUrl !== null ? (
                    <a
                      href={settings.mapUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 block text-xs text-botanical-olive underline underline-offset-2"
                    >
                      Open in maps
                    </a>
                  ) : null}
                </span>
              </li>
            </ul>
          ) : (
            <p className="text-muted-stone">Store details load from the server.</p>
          )}
          {settings !== null ? (
            <p className="border-t border-soft-border pt-3 text-xs text-muted-stone">
              {settings.supportHours}
            </p>
          ) : null}
          <p className="text-xs text-muted-stone">
            For order tracking, have your order number ready.
          </p>
        </div>

        <div className="rounded-card border border-soft-border bg-white p-6">
          <h2 className="font-display text-xl text-deep-forest">Send a message</h2>
          {sent ? (
            <div className="mt-4">
              <Alert tone="success">
                Thank you. We have your message and will reply as soon as possible.
              </Alert>
              <Button
                variant="ghost"
                className="mt-3"
                onClick={() => {
                  setSent(false)
                }}
              >
                Send another message
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                void submit(event)
              }}
              className="mt-4 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Your name"
                  htmlFor="contact-name"
                  required
                  error={error?.fields?.name}
                >
                  <Input
                    id="contact-name"
                    value={form.name}
                    required
                    onChange={(event) => {
                      setForm({ ...form, name: event.target.value })
                    }}
                  />
                </Field>
                <Field
                  label="Mobile number"
                  htmlFor="contact-phone"
                  required
                  error={error?.fields?.phone}
                >
                  <Input
                    id="contact-phone"
                    value={form.phone}
                    inputMode="tel"
                    placeholder="98XXXXXXXX"
                    required
                    onChange={(event) => {
                      setForm({ ...form, phone: event.target.value })
                    }}
                  />
                </Field>
              </div>
              <Field label="Email (optional)" htmlFor="contact-email" error={error?.fields?.email}>
                <Input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => {
                    setForm({ ...form, email: event.target.value })
                  }}
                />
              </Field>
              <Field
                label="Subject"
                htmlFor="contact-subject"
                required
                error={error?.fields?.subject}
              >
                <Input
                  id="contact-subject"
                  value={form.subject}
                  required
                  onChange={(event) => {
                    setForm({ ...form, subject: event.target.value })
                  }}
                />
              </Field>
              <Field
                label="Message"
                htmlFor="contact-message"
                required
                error={error?.fields?.message}
              >
                <Textarea
                  id="contact-message"
                  value={form.message}
                  minLength={10}
                  maxLength={3000}
                  required
                  onChange={(event) => {
                    setForm({ ...form, message: event.target.value })
                  }}
                />
              </Field>
              {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
              <Button type="submit" loading={submitting}>
                Send message
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

interface BulkForm {
  name: string
  phone: string
  email: string
  organization: string
  productInterest: string
  estimatedQuantity: string
  message: string
}

export function BulkOrdersPage() {
  const { notify } = useToast()
  const [form, setForm] = useState<BulkForm>({
    name: '',
    phone: '',
    email: '',
    organization: '',
    productInterest: '',
    estimatedQuantity: '',
    message: '',
  })
  const [error, setError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  usePageMeta({
    title: 'Bulk orders and wholesale | Swarika',
    description:
      'Request a quote for cold-pressed oils in bulk for shops, cafés, restaurants and gifting.',
    canonicalPath: '/bulk-orders',
  })

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await request('/enquiries/bulk', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          ...(form.email.trim().length === 0 ? {} : { email: form.email.trim() }),
          ...(form.organization.trim().length === 0
            ? {}
            : { organization: form.organization.trim() }),
          ...(form.productInterest.trim().length === 0
            ? {}
            : { productInterest: form.productInterest.trim() }),
          ...(form.estimatedQuantity.trim().length === 0
            ? {}
            : { estimatedQuantity: form.estimatedQuantity.trim() }),
          message: form.message,
        }),
      })
      setSent(true)
      notify('Your enquiry has been sent.')
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
            Bulk orders
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-deep-forest sm:text-5xl">
            Oil by the case, quoted personally.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-stone">
            We supply shops, cafés, restaurants, hotels and festival gifting across Nepal. Tell us
            what you need and we will confirm pricing, packing and delivery in one conversation.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-charcoal-ink/85">
            <li className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-harvest-amber"
              />
              Case pricing from 12 bottles, mixed oils welcome.
            </li>
            <li className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-harvest-amber"
              />
              Custom labels and gift packing for festivals and corporate orders.
            </li>
            <li className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-harvest-amber"
              />
              Scheduled monthly delivery for regular kitchen customers.
            </li>
            <li className="flex gap-2">
              <span
                aria-hidden
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-harvest-amber"
              />
              Cash or bank transfer on confirmed invoices.
            </li>
          </ul>
        </div>

        <div className="rounded-card border border-soft-border bg-white p-6">
          {sent ? (
            <>
              <h2 className="font-display text-2xl text-deep-forest">Enquiry received</h2>
              <p className="mt-2 text-sm text-muted-stone">
                Thank you. We will call you within one business day to confirm quantities and
                pricing.
              </p>
              <Button
                variant="ghost"
                className="mt-4"
                onClick={() => {
                  setSent(false)
                  setForm({
                    name: '',
                    phone: '',
                    email: '',
                    organization: '',
                    productInterest: '',
                    estimatedQuantity: '',
                    message: '',
                  })
                }}
              >
                Send another enquiry
              </Button>
            </>
          ) : (
            <form
              onSubmit={(event) => {
                void submit(event)
              }}
              className="space-y-4"
            >
              <h2 className="font-display text-2xl text-deep-forest">Request a quote</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name" htmlFor="bulk-name" required error={error?.fields?.name}>
                  <Input
                    id="bulk-name"
                    value={form.name}
                    required
                    onChange={(event) => {
                      setForm({ ...form, name: event.target.value })
                    }}
                  />
                </Field>
                <Field
                  label="Mobile number"
                  htmlFor="bulk-phone"
                  required
                  error={error?.fields?.phone}
                >
                  <Input
                    id="bulk-phone"
                    value={form.phone}
                    inputMode="tel"
                    placeholder="98XXXXXXXX"
                    required
                    onChange={(event) => {
                      setForm({ ...form, phone: event.target.value })
                    }}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email (optional)" htmlFor="bulk-email" error={error?.fields?.email}>
                  <Input
                    id="bulk-email"
                    type="email"
                    value={form.email}
                    onChange={(event) => {
                      setForm({ ...form, email: event.target.value })
                    }}
                  />
                </Field>
                <Field label="Business name (optional)" htmlFor="bulk-organization">
                  <Input
                    id="bulk-organization"
                    value={form.organization}
                    onChange={(event) => {
                      setForm({ ...form, organization: event.target.value })
                    }}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Products of interest"
                  htmlFor="bulk-products"
                  hint="E.g. mustard oil, groundnut oil"
                >
                  <Input
                    id="bulk-products"
                    value={form.productInterest}
                    onChange={(event) => {
                      setForm({ ...form, productInterest: event.target.value })
                    }}
                  />
                </Field>
                <Field
                  label="Estimated quantity"
                  htmlFor="bulk-quantity"
                  hint="Litres per month or bottles per order"
                >
                  <Input
                    id="bulk-quantity"
                    value={form.estimatedQuantity}
                    onChange={(event) => {
                      setForm({ ...form, estimatedQuantity: event.target.value })
                    }}
                  />
                </Field>
              </div>
              <Field
                label="What do you need?"
                htmlFor="bulk-message"
                required
                error={error?.fields?.message}
              >
                <Textarea
                  id="bulk-message"
                  value={form.message}
                  minLength={10}
                  maxLength={3000}
                  required
                  onChange={(event) => {
                    setForm({ ...form, message: event.target.value })
                  }}
                />
              </Field>
              {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
              <Button type="submit" loading={submitting} className="w-full">
                Send enquiry
              </Button>
              <p className="text-xs text-muted-stone">
                We use your details only to answer this enquiry. No marketing email.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  usePageMeta({ title: 'Page not found | Swarika', canonicalPath: '/404', noIndex: true })

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="font-display text-6xl text-harvest-amber">404</p>
      <h1 className="mt-2 font-display text-3xl text-deep-forest">
        This page slipped off the shelf
      </h1>
      <p className="mt-3 text-sm text-muted-stone">
        The link may be old or mistyped. Browse the oils or head back to the home page.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className={buttonStyles('primary')}>
          Home
        </Link>
        <Link to="/shop" className={buttonStyles('secondary')}>
          Shop the oils
        </Link>
      </div>
    </div>
  )
}
