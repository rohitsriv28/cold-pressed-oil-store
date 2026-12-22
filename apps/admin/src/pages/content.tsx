import type { Announcement, ContentPage, Faq, Testimonial } from '@/lib/types'
import { useEffect, useState } from 'react'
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
  Section,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request } from '@/lib/api'
import { formatBusinessDate, fromDateTimeLocal, toDateTimeLocal } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const TABS = [
  { key: 'pages', label: 'Pages' },
  { key: 'faqs', label: 'FAQs' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'announcements', label: 'Announcements' },
] as const

type TabKey = (typeof TABS)[number]['key']

export function ContentPageAdmin() {
  const [tab, setTab] = useState<TabKey>('pages')

  usePageMeta('Content')

  return (
    <div>
      <PageHeader
        eyebrow="Storefront"
        title="Content"
        description="Pages, FAQs, testimonials and announcements. Everything here is customer-facing and editable without a deploy."
      />

      <div className="mb-5 flex flex-wrap gap-2 border-b border-soft-border pb-3">
        {TABS.map((entry) => (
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

      {tab === 'pages' ? <PagesSection /> : null}
      {tab === 'faqs' ? <FaqsSection /> : null}
      {tab === 'testimonials' ? <TestimonialsSection /> : null}
      {tab === 'announcements' ? <AnnouncementsSection /> : null}
    </div>
  )
}

interface PageFormState {
  slug: string
  title: string
  body: string
  type: 'PAGE' | 'POLICY' | 'ABOUT' | 'LEGAL'
  isPublished: boolean
  seoTitle: string
  seoDescription: string
}

const EMPTY_PAGE: PageFormState = {
  slug: '',
  title: '',
  body: '',
  type: 'PAGE',
  isPublished: true,
  seoTitle: '',
  seoDescription: '',
}

function PagesSection() {
  const pages = useApi<ContentPage[]>('/admin/content/pages')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ContentPage | null>(null)
  const [form, setForm] = useState<PageFormState>(EMPTY_PAGE)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  function openCreate(): void {
    setEditing(null)
    setForm(EMPTY_PAGE)
    setError(null)
    setOpen(true)
  }

  function openEdit(page: ContentPage): void {
    setEditing(page)
    setForm({
      slug: page.slug,
      title: page.title,
      body: page.body,
      type: page.type,
      isPublished: page.isPublished,
      seoTitle: page.seoTitle ?? '',
      seoDescription: page.seoDescription ?? '',
    })
    setError(null)
    setOpen(true)
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      title: form.title.trim(),
      body: form.body,
      type: form.type,
      isPublished: form.isPublished,
      ...(form.slug.trim().length === 0 ? {} : { slug: form.slug.trim() }),
      ...(form.seoTitle.trim().length === 0 ? {} : { seoTitle: form.seoTitle.trim() }),
      ...(form.seoDescription.trim().length === 0
        ? {}
        : { seoDescription: form.seoDescription.trim() }),
    }

    try {
      if (editing === null) {
        await request('/admin/content/pages', jsonBody(payload))
        notify('Page created.')
      } else {
        await request(`/admin/content/pages/${editing.id}`, patchBody(payload))
        notify('Page saved.')
      }
      setOpen(false)
      pages.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(page: ContentPage): Promise<void> {
    if (!window.confirm(`Delete “${page.title}”?`)) {
      return
    }

    try {
      await request(`/admin/content/pages/${page.id}`, { method: 'DELETE' })
      notify('Page deleted.')
      pages.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The page could not be deleted.',
        'error',
      )
    }
  }

  return (
    <Section
      title="Pages"
      description="About, policies and any additional page at /pages/:slug."
      actions={
        <Button onClick={openCreate}>
          <FiPlus aria-hidden /> New page
        </Button>
      }
    >
      {pages.loading ? (
        <PageSpinner label="Loading pages" />
      ) : pages.error !== null ? (
        <Alert tone="error">{pages.error.message}</Alert>
      ) : (pages.data ?? []).length === 0 ? (
        <EmptyState
          title="No pages yet"
          description="Create an About page, shipping policy or returns policy."
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Page</Th>
              <Th>Type</Th>
              <Th>Updated</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {(pages.data ?? []).map((page) => (
              <tr key={page.id} className="hover:bg-warm-ivory/60">
                <Td>
                  <p className="font-medium text-charcoal-ink">{page.title}</p>
                  <p className="text-xs text-muted-stone">/pages/{page.slug}</p>
                </Td>
                <Td className="text-xs text-muted-stone">{page.type.toLowerCase()}</Td>
                <Td className="text-xs text-muted-stone">{formatBusinessDate(page.updatedAt)}</Td>
                <Td>
                  <Badge tone={page.isPublished ? 'success' : 'stone'}>
                    {page.isPublished ? 'published' : 'draft'}
                  </Badge>
                </Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1">
                    <a
                      href={`/pages/${page.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded px-2 py-1 text-xs text-muted-stone hover:text-botanical-olive"
                    >
                      View
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        openEdit(page)
                      }}
                      className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                      aria-label={`Edit ${page.title}`}
                    >
                      <FiEdit2 aria-hidden className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void remove(page)
                      }}
                      className="rounded p-1.5 text-muted-stone hover:text-error"
                      aria-label={`Delete ${page.title}`}
                    >
                      <FiTrash2 aria-hidden className="h-4 w-4" />
                    </button>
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
        title={editing === null ? 'New page' : `Edit ${editing.title}`}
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
            <Button type="submit" form="page-form" loading={saving}>
              Save page
            </Button>
          </>
        }
      >
        <form
          id="page-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="page-title" required error={error?.fields?.title}>
              <Input
                id="page-title"
                value={form.title}
                required
                onChange={(event) => {
                  setForm({ ...form, title: event.target.value })
                }}
              />
            </Field>
            <Field label="Slug" htmlFor="page-slug" hint="Leave blank to generate from the title.">
              <Input
                id="page-slug"
                value={form.slug}
                onChange={(event) => {
                  setForm({ ...form, slug: event.target.value })
                }}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="page-type" required>
              <Select
                id="page-type"
                value={form.type}
                onChange={(event) => {
                  setForm({ ...form, type: event.target.value as PageFormState['type'] })
                }}
              >
                <option value="PAGE">Page</option>
                <option value="ABOUT">About</option>
                <option value="POLICY">Policy</option>
                <option value="LEGAL">Legal</option>
              </Select>
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(event) => {
                  setForm({ ...form, isPublished: event.target.checked })
                }}
                className="accent-botanical-olive"
              />
              Published
            </label>
          </div>
          <Field
            label="Body"
            htmlFor="page-body"
            required
            hint="Plain text. Separate paragraphs with a blank line."
            error={error?.fields?.body}
          >
            <Textarea
              id="page-body"
              value={form.body}
              className="min-h-64 font-mono text-xs"
              required
              onChange={(event) => {
                setForm({ ...form, body: event.target.value })
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SEO title" htmlFor="page-seo-title" hint="Up to 70 characters.">
              <Input
                id="page-seo-title"
                value={form.seoTitle}
                maxLength={70}
                onChange={(event) => {
                  setForm({ ...form, seoTitle: event.target.value })
                }}
              />
            </Field>
            <Field
              label="SEO description"
              htmlFor="page-seo-description"
              hint="Up to 170 characters."
            >
              <Input
                id="page-seo-description"
                value={form.seoDescription}
                maxLength={170}
                onChange={(event) => {
                  setForm({ ...form, seoDescription: event.target.value })
                }}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </Section>
  )
}

interface FaqFormState {
  question: string
  answer: string
  displayOrder: string
  isPublished: boolean
}

const EMPTY_FAQ: FaqFormState = { question: '', answer: '', displayOrder: '0', isPublished: true }

function FaqsSection() {
  const faqs = useApi<Faq[]>('/admin/content/faqs')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Faq | null>(null)
  const [form, setForm] = useState<FaqFormState>(EMPTY_FAQ)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  function openEdit(faq: Faq | null): void {
    setEditing(faq)
    setForm(
      faq === null
        ? EMPTY_FAQ
        : {
            question: faq.question,
            answer: faq.answer,
            displayOrder: String(faq.displayOrder),
            isPublished: faq.isPublished,
          },
    )
    setError(null)
    setOpen(true)
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      question: form.question.trim(),
      answer: form.answer.trim(),
      displayOrder: Number(form.displayOrder || '0'),
      isPublished: form.isPublished,
    }

    try {
      if (editing === null) {
        await request('/admin/content/faqs', jsonBody(payload))
        notify('FAQ created.')
      } else {
        await request(`/admin/content/faqs/${editing.id}`, patchBody(payload))
        notify('FAQ saved.')
      }
      setOpen(false)
      faqs.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(faq: Faq): Promise<void> {
    if (!window.confirm('Delete this FAQ?')) {
      return
    }

    try {
      await request(`/admin/content/faqs/${faq.id}`, { method: 'DELETE' })
      notify('FAQ deleted.')
      faqs.reload()
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'The FAQ could not be deleted.', 'error')
    }
  }

  return (
    <Section
      title="Frequently asked questions"
      description="Shown on the FAQ page in display order."
      actions={
        <Button
          onClick={() => {
            openEdit(null)
          }}
        >
          <FiPlus aria-hidden /> New FAQ
        </Button>
      }
    >
      {faqs.loading ? (
        <PageSpinner label="Loading FAQs" />
      ) : faqs.error !== null ? (
        <Alert tone="error">{faqs.error.message}</Alert>
      ) : (faqs.data ?? []).length === 0 ? (
        <EmptyState title="No FAQs yet" description="Answer the questions customers ask most." />
      ) : (
        <ul className="divide-y divide-soft-border">
          {(faqs.data ?? []).map((faq) => (
            <li key={faq.id} className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-charcoal-ink">{faq.question}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-stone">{faq.answer}</p>
                <p className="mt-1 text-[11px] text-muted-stone">
                  Order {faq.displayOrder} · {faq.isPublished ? 'published' : 'hidden'}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    openEdit(faq)
                  }}
                  className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                  aria-label="Edit FAQ"
                >
                  <FiEdit2 aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void remove(faq)
                  }}
                  className="rounded p-1.5 text-muted-stone hover:text-error"
                  aria-label="Delete FAQ"
                >
                  <FiTrash2 aria-hidden className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        title={editing === null ? 'New FAQ' : 'Edit FAQ'}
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
            <Button type="submit" form="faq-form" loading={saving}>
              Save FAQ
            </Button>
          </>
        }
      >
        <form
          id="faq-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <Field label="Question" htmlFor="faq-question" required>
            <Input
              id="faq-question"
              value={form.question}
              required
              onChange={(event) => {
                setForm({ ...form, question: event.target.value })
              }}
            />
          </Field>
          <Field label="Answer" htmlFor="faq-answer" required>
            <Textarea
              id="faq-answer"
              value={form.answer}
              className="min-h-28"
              required
              onChange={(event) => {
                setForm({ ...form, answer: event.target.value })
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display order" htmlFor="faq-order">
              <Input
                id="faq-order"
                type="number"
                min="0"
                value={form.displayOrder}
                onChange={(event) => {
                  setForm({ ...form, displayOrder: event.target.value })
                }}
              />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(event) => {
                  setForm({ ...form, isPublished: event.target.checked })
                }}
                className="accent-botanical-olive"
              />
              Published
            </label>
          </div>
        </form>
      </Modal>
    </Section>
  )
}

interface TestimonialFormState {
  name: string
  location: string
  quote: string
  rating: string
  displayOrder: string
  isPublished: boolean
}

const EMPTY_TESTIMONIAL: TestimonialFormState = {
  name: '',
  location: '',
  quote: '',
  rating: '5',
  displayOrder: '0',
  isPublished: true,
}

function TestimonialsSection() {
  const testimonials = useApi<Testimonial[]>('/admin/content/testimonials')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Testimonial | null>(null)
  const [form, setForm] = useState<TestimonialFormState>(EMPTY_TESTIMONIAL)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  function openEdit(testimonial: Testimonial | null): void {
    setEditing(testimonial)
    setForm(
      testimonial === null
        ? EMPTY_TESTIMONIAL
        : {
            name: testimonial.name,
            location: testimonial.location ?? '',
            quote: testimonial.quote,
            rating: testimonial.rating === null ? '5' : String(testimonial.rating),
            displayOrder: String(testimonial.displayOrder),
            isPublished: testimonial.isPublished,
          },
    )
    setError(null)
    setOpen(true)
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      name: form.name.trim(),
      quote: form.quote.trim(),
      rating: Number(form.rating || '5'),
      displayOrder: Number(form.displayOrder || '0'),
      isPublished: form.isPublished,
      ...(form.location.trim().length === 0 ? {} : { location: form.location.trim() }),
    }

    try {
      if (editing === null) {
        await request('/admin/content/testimonials', jsonBody(payload))
        notify('Testimonial created.')
      } else {
        await request(`/admin/content/testimonials/${editing.id}`, patchBody(payload))
        notify('Testimonial saved.')
      }
      setOpen(false)
      testimonials.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(testimonial: Testimonial): Promise<void> {
    if (!window.confirm('Delete this testimonial?')) {
      return
    }

    try {
      await request(`/admin/content/testimonials/${testimonial.id}`, { method: 'DELETE' })
      notify('Testimonial deleted.')
      testimonials.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The testimonial could not be deleted.',
        'error',
      )
    }
  }

  return (
    <Section
      title="Testimonials"
      description="Short quotes shown on the home page."
      actions={
        <Button
          onClick={() => {
            openEdit(null)
          }}
        >
          <FiPlus aria-hidden /> New testimonial
        </Button>
      }
    >
      {testimonials.loading ? (
        <PageSpinner label="Loading testimonials" />
      ) : testimonials.error !== null ? (
        <Alert tone="error">{testimonials.error.message}</Alert>
      ) : (testimonials.data ?? []).length === 0 ? (
        <EmptyState title="No testimonials yet" description="Add a quote from a happy customer." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {(testimonials.data ?? []).map((testimonial) => (
            <li key={testimonial.id} className="rounded-control border border-soft-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-charcoal-ink">{testimonial.name}</p>
                  {testimonial.location !== null ? (
                    <p className="text-xs text-muted-stone">{testimonial.location}</p>
                  ) : null}
                </div>
                <Badge tone={testimonial.isPublished ? 'success' : 'stone'}>
                  {testimonial.isPublished ? 'live' : 'hidden'}
                </Badge>
              </div>
              <p className="mt-2 text-xs italic leading-relaxed text-muted-stone">
                “{testimonial.quote}”
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-harvest-amber">
                  {testimonial.rating === null ? '' : '★'.repeat(testimonial.rating)}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      openEdit(testimonial)
                    }}
                    className="rounded p-1 text-muted-stone hover:text-botanical-olive"
                    aria-label="Edit testimonial"
                  >
                    <FiEdit2 aria-hidden className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void remove(testimonial)
                    }}
                    className="rounded p-1 text-muted-stone hover:text-error"
                    aria-label="Delete testimonial"
                  >
                    <FiTrash2 aria-hidden className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        title={editing === null ? 'New testimonial' : 'Edit testimonial'}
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
            <Button type="submit" form="testimonial-form" loading={saving}>
              Save testimonial
            </Button>
          </>
        }
      >
        <form
          id="testimonial-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="testimonial-name" required>
              <Input
                id="testimonial-name"
                value={form.name}
                required
                onChange={(event) => {
                  setForm({ ...form, name: event.target.value })
                }}
              />
            </Field>
            <Field label="Location" htmlFor="testimonial-location">
              <Input
                id="testimonial-location"
                value={form.location}
                placeholder="Kathmandu"
                onChange={(event) => {
                  setForm({ ...form, location: event.target.value })
                }}
              />
            </Field>
          </div>
          <Field label="Quote" htmlFor="testimonial-quote" required>
            <Textarea
              id="testimonial-quote"
              value={form.quote}
              className="min-h-24"
              required
              onChange={(event) => {
                setForm({ ...form, quote: event.target.value })
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Rating" htmlFor="testimonial-rating">
              <Select
                id="testimonial-rating"
                value={form.rating}
                onChange={(event) => {
                  setForm({ ...form, rating: event.target.value })
                }}
              >
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} stars
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Display order" htmlFor="testimonial-order">
              <Input
                id="testimonial-order"
                type="number"
                min="0"
                value={form.displayOrder}
                onChange={(event) => {
                  setForm({ ...form, displayOrder: event.target.value })
                }}
              />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(event) => {
                  setForm({ ...form, isPublished: event.target.checked })
                }}
                className="accent-botanical-olive"
              />
              Published
            </label>
          </div>
        </form>
      </Modal>
    </Section>
  )
}

interface AnnouncementFormState {
  message: string
  type: Announcement['type']
  placement: Announcement['placement']
  linkLabel: string
  linkUrl: string
  startsAt: string
  endsAt: string
  isActive: boolean
}

const EMPTY_ANNOUNCEMENT: AnnouncementFormState = {
  message: '',
  type: 'INFO',
  placement: 'HEADER',
  linkLabel: '',
  linkUrl: '',
  startsAt: '',
  endsAt: '',
  isActive: true,
}

function AnnouncementsSection() {
  const announcements = useApi<Announcement[]>('/admin/content/announcements')
  const { notify } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [form, setForm] = useState<AnnouncementFormState>(EMPTY_ANNOUNCEMENT)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (editing !== null) {
      setForm({
        message: editing.message,
        type: editing.type,
        placement: editing.placement,
        linkLabel: editing.linkLabel ?? '',
        linkUrl: editing.linkUrl ?? '',
        startsAt: toDateTimeLocal(editing.startsAt),
        endsAt: toDateTimeLocal(editing.endsAt),
        isActive: editing.isActive,
      })
    }
  }, [editing])

  function openEdit(announcement: Announcement | null): void {
    setEditing(announcement)
    setForm(
      announcement === null
        ? EMPTY_ANNOUNCEMENT
        : {
            message: announcement.message,
            type: announcement.type,
            placement: announcement.placement,
            linkLabel: announcement.linkLabel ?? '',
            linkUrl: announcement.linkUrl ?? '',
            startsAt: toDateTimeLocal(announcement.startsAt),
            endsAt: toDateTimeLocal(announcement.endsAt),
            isActive: announcement.isActive,
          },
    )
    setError(null)
    setOpen(true)
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      message: form.message.trim(),
      type: form.type,
      placement: form.placement,
      isActive: form.isActive,
      ...(form.linkLabel.trim().length === 0 ? {} : { linkLabel: form.linkLabel.trim() }),
      ...(form.linkUrl.trim().length === 0 ? {} : { linkUrl: form.linkUrl.trim() }),
      ...(form.startsAt.length === 0 ? {} : { startsAt: fromDateTimeLocal(form.startsAt) }),
      ...(form.endsAt.length === 0 ? {} : { endsAt: fromDateTimeLocal(form.endsAt) }),
    }

    try {
      if (editing === null) {
        await request('/admin/content/announcements', jsonBody(payload))
        notify('Announcement created.')
      } else {
        await request(`/admin/content/announcements/${editing.id}`, patchBody(payload))
        notify('Announcement saved.')
      }
      setOpen(false)
      announcements.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(announcement: Announcement): Promise<void> {
    if (!window.confirm('Delete this announcement?')) {
      return
    }

    try {
      await request(`/admin/content/announcements/${announcement.id}`, { method: 'DELETE' })
      notify('Announcement deleted.')
      announcements.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The announcement could not be deleted.',
        'error',
      )
    }
  }

  return (
    <Section
      title="Announcements"
      description="Storefront banners for offers and notices."
      actions={
        <Button
          onClick={() => {
            openEdit(null)
          }}
        >
          <FiPlus aria-hidden /> New announcement
        </Button>
      }
    >
      {announcements.loading ? (
        <PageSpinner label="Loading announcements" />
      ) : announcements.error !== null ? (
        <Alert tone="error">{announcements.error.message}</Alert>
      ) : (announcements.data ?? []).length === 0 ? (
        <EmptyState
          title="No announcements"
          description="Add a banner for a festival or delivery notice."
        />
      ) : (
        <ul className="divide-y divide-soft-border">
          {(announcements.data ?? []).map((announcement) => (
            <li key={announcement.id} className="flex items-start justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-charcoal-ink">{announcement.message}</p>
                <p className="mt-0.5 text-xs text-muted-stone">
                  {announcement.type.toLowerCase()} · {announcement.placement.toLowerCase()}
                  {announcement.startsAt !== null
                    ? ` · from ${formatBusinessDate(announcement.startsAt)}`
                    : ''}
                  {announcement.endsAt !== null
                    ? ` · until ${formatBusinessDate(announcement.endsAt)}`
                    : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone={announcement.isActive ? 'success' : 'stone'}>
                  {announcement.isActive ? 'active' : 'off'}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    openEdit(announcement)
                  }}
                  className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                  aria-label="Edit announcement"
                >
                  <FiEdit2 aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void remove(announcement)
                  }}
                  className="rounded p-1.5 text-muted-stone hover:text-error"
                  aria-label="Delete announcement"
                >
                  <FiTrash2 aria-hidden className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        title={editing === null ? 'New announcement' : 'Edit announcement'}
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
            <Button type="submit" form="announcement-form" loading={saving}>
              Save announcement
            </Button>
          </>
        }
      >
        <form
          id="announcement-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <Field label="Message" htmlFor="announcement-message" required>
            <Textarea
              id="announcement-message"
              value={form.message}
              className="min-h-16"
              maxLength={300}
              required
              onChange={(event) => {
                setForm({ ...form, message: event.target.value })
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="announcement-type">
              <Select
                id="announcement-type"
                value={form.type}
                onChange={(event) => {
                  setForm({ ...form, type: event.target.value as Announcement['type'] })
                }}
              >
                <option value="INFO">Information</option>
                <option value="PROMOTION">Promotion</option>
                <option value="WARNING">Warning</option>
              </Select>
            </Field>
            <Field label="Placement" htmlFor="announcement-placement">
              <Select
                id="announcement-placement"
                value={form.placement}
                onChange={(event) => {
                  setForm({ ...form, placement: event.target.value as Announcement['placement'] })
                }}
              >
                <option value="HEADER">Header bar</option>
                <option value="HOMEPAGE">Home page</option>
                <option value="CHECKOUT">Checkout</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Link label" htmlFor="announcement-link-label">
              <Input
                id="announcement-link-label"
                value={form.linkLabel}
                onChange={(event) => {
                  setForm({ ...form, linkLabel: event.target.value })
                }}
              />
            </Field>
            <Field label="Link URL" htmlFor="announcement-link-url">
              <Input
                id="announcement-link-url"
                value={form.linkUrl}
                placeholder="/shop"
                onChange={(event) => {
                  setForm({ ...form, linkUrl: event.target.value })
                }}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" htmlFor="announcement-starts">
              <Input
                id="announcement-starts"
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => {
                  setForm({ ...form, startsAt: event.target.value })
                }}
              />
            </Field>
            <Field label="Ends" htmlFor="announcement-ends">
              <Input
                id="announcement-ends"
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) => {
                  setForm({ ...form, endsAt: event.target.value })
                }}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => {
                setForm({ ...form, isActive: event.target.checked })
              }}
              className="accent-botanical-olive"
            />
            Active
          </label>
        </form>
      </Modal>
    </Section>
  )
}
