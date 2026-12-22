import type { Review } from '@/lib/types'
import { useState } from 'react'
import { FiCheck, FiX } from 'react-icons/fi'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  PageSpinner,
  Pagination,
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

const FILTERS = ['PENDING', 'APPROVED', 'REJECTED'] as const

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          aria-hidden
          className={star <= rating ? 'text-harvest-amber' : 'text-soft-border'}
        >
          ★
        </span>
      ))}
    </span>
  )
}

export function ReviewsPage() {
  const [status, setStatus] = useState<(typeof FILTERS)[number]>('PENDING')
  const [page, setPage] = useState(1)
  const reviews = useApi<Review[]>(`/admin/reviews?status=${status}&page=${page}&limit=20`)
  const totalPages = reviews.meta?.pagination?.totalPages ?? 1
  const { notify } = useToast()
  const [target, setTarget] = useState<{ review: Review; action: 'APPROVED' | 'REJECTED' } | null>(
    null,
  )

  usePageMeta('Reviews')

  return (
    <div>
      <PageHeader
        eyebrow="Community"
        title="Reviews"
        description="Only verified purchasers can submit a review. Approve or reject each one before it appears on the storefront."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => {
              setStatus(entry)
              setPage(1)
            }}
            className={`rounded-full border px-3 py-1.5 text-xs ${
              status === entry
                ? 'border-botanical-olive bg-botanical-olive text-white'
                : 'border-soft-border bg-white text-charcoal-ink hover:border-botanical-olive'
            }`}
          >
            {entry.toLowerCase()}
          </button>
        ))}
      </div>

      {reviews.loading ? (
        <PageSpinner label="Loading reviews" />
      ) : reviews.error !== null ? (
        <Alert tone="error">{reviews.error.message}</Alert>
      ) : (reviews.data ?? []).length === 0 ? (
        <EmptyState
          title={`No ${status.toLowerCase()} reviews`}
          description={
            status === 'PENDING' ? 'Everything is moderated. Nice.' : 'Nothing here yet.'
          }
        />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Customer</Th>
                <Th>Rating</Th>
                <Th>Review</Th>
                <Th>Submitted</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {(reviews.data ?? []).map((review) => (
                <tr key={review.id}>
                  <Td>
                    <p className="font-medium text-charcoal-ink">
                      {review.product?.name ?? 'Deleted product'}
                    </p>
                  </Td>
                  <Td>
                    <p>{review.customerName}</p>
                    <Badge
                      tone={
                        review.status === 'APPROVED'
                          ? 'success'
                          : review.status === 'REJECTED'
                            ? 'error'
                            : 'amber'
                      }
                    >
                      {review.status.toLowerCase()}
                    </Badge>
                  </Td>
                  <Td>
                    <Stars rating={review.rating} />
                  </Td>
                  <Td className="max-w-sm">
                    {review.title !== null ? (
                      <p className="font-medium text-charcoal-ink">{review.title}</p>
                    ) : null}
                    <p className="text-xs leading-relaxed text-muted-stone">{review.body}</p>
                    {review.adminNote !== null ? (
                      <p className="mt-1 text-xs italic text-muted-stone">
                        Note: {review.adminNote}
                      </p>
                    ) : null}
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {formatBusinessDateTime(review.createdAt)}
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      {review.status !== 'APPROVED' ? (
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setTarget({ review, action: 'APPROVED' })
                          }}
                        >
                          <FiCheck aria-hidden /> Approve
                        </Button>
                      ) : null}
                      {review.status !== 'REJECTED' ? (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setTarget({ review, action: 'REJECTED' })
                          }}
                        >
                          <FiX aria-hidden /> Reject
                        </Button>
                      ) : null}
                    </div>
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

      {target !== null ? (
        <ModerateModal
          review={target.review}
          action={target.action}
          onClose={() => {
            setTarget(null)
          }}
          onDone={() => {
            setTarget(null)
            reviews.reload()
            notify(target.action === 'APPROVED' ? 'Review approved.' : 'Review rejected.')
          }}
        />
      ) : null}
    </div>
  )
}

function ModerateModal({
  review,
  action,
  onClose,
  onDone,
}: {
  review: Review
  action: 'APPROVED' | 'REJECTED'
  onClose: () => void
  onDone: () => void
}) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      await request(
        `/admin/reviews/${review.id}`,
        patchBody({
          status: action,
          ...(note.trim().length === 0 ? {} : { adminNote: note.trim() }),
        }),
      )
      onDone()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      title={action === 'APPROVED' ? 'Approve review' : 'Reject review'}
      description={`${review.customerName} · ${review.product?.name ?? 'Product'}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="moderate-form"
            variant={action === 'APPROVED' ? 'primary' : 'danger'}
            loading={saving}
          >
            {action === 'APPROVED' ? 'Approve' : 'Reject'}
          </Button>
        </>
      }
    >
      <form
        id="moderate-form"
        onSubmit={(event) => {
          void submit(event)
        }}
        className="space-y-3"
      >
        {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
        <div className="rounded-control border border-soft-border bg-white p-3 text-sm">
          <p className="font-medium text-charcoal-ink">
            <Stars rating={review.rating} /> {review.title ?? ''}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-stone">{review.body}</p>
        </div>
        <Field
          label="Internal note (optional)"
          htmlFor="moderate-note"
          hint="Never shown to the customer."
        >
          <Textarea
            id="moderate-note"
            value={note}
            maxLength={500}
            className="min-h-16"
            onChange={(event) => {
              setNote(event.target.value)
            }}
          />
        </Field>
      </form>
    </Modal>
  )
}
