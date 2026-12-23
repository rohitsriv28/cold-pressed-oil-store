import type { Product, Review } from '@/lib/types'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FiArrowRight } from 'react-icons/fi'
import { ProductCard, ProductImage, QuantityStepper, RatingStars } from '@/components/product'
import {
  Alert,
  Badge,
  Button,
  buttonStyles,
  EmptyState,
  Field,
  Input,
  PageSpinner,
  Select,
  SignatureMark,
  Textarea,
} from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useToast } from '@/context/ToastContext'
import { ApiError, request } from '@/lib/api'
import { formatBusinessDate, formatNpr } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

interface ProductDetail {
  product: Product
  related: Product[]
}

interface ReviewEligibility {
  eligible: boolean
  reason: 'SIGN_IN_REQUIRED' | 'PURCHASE_REQUIRED' | null
}

export function ProductPage() {
  const { slug = '' } = useParams()
  const detail = useApi<ProductDetail>(slug.length === 0 ? null : `/products/${slug}`)
  const reviews = useApi<Review[]>(slug.length === 0 ? null : `/products/${slug}/reviews?limit=20`)
  const { user } = useAuth()
  const eligibility = useApi<ReviewEligibility>(
    slug.length === 0 || user === null ? null : `/products/${slug}/review-eligibility`,
    [user?.id],
  )
  const { add } = useCart()
  const { notify } = useToast()
  const [variantId, setVariantId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' })
  const [reviewError, setReviewError] = useState<ApiError | null>(null)
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewSubmitted, setReviewSubmitted] = useState(false)

  const product = detail.data?.product ?? null
  const variants = useMemo(() => product?.variants ?? [], [product])
  const selected = variants.find((variant) => variant.id === variantId) ?? variants[0] ?? null

  useEffect(() => {
    setVariantId(null)
    setQuantity(1)
    setActiveImage(0)
    setReviewSubmitted(false)
  }, [slug])

  usePageMeta({
    title:
      product?.seoTitle ?? (product === null ? 'Product | Swarika' : `${product.name} | Swarika`),
    description: product?.seoDescription ?? product?.shortDescription,
    type: 'product',
    image: product?.images[0]?.url,
  })

  if (detail.loading) {
    return <PageSpinner label="Loading product" />
  }

  if (detail.error !== null || product === null) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="This product could not be found"
          description="It may have been removed or renamed. Browse the full collection instead."
          action={
            <Link to="/shop" className={buttonStyles('primary')}>
              Back to the shop
            </Link>
          }
        />
      </div>
    )
  }

  const image = product.images[activeImage] ?? product.images[0]
  const discount =
    selected !== null &&
    selected.compareAtPriceMinor !== null &&
    selected.compareAtPriceMinor > selected.priceMinor
      ? Math.round(
          ((selected.compareAtPriceMinor - selected.priceMinor) / selected.compareAtPriceMinor) *
            100,
        )
      : 0

  async function submitReview(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSubmittingReview(true)
    setReviewError(null)

    try {
      await request(`/products/${slug}/reviews`, {
        method: 'POST',
        body: JSON.stringify(reviewForm),
      })
      setReviewSubmitted(true)
      setReviewForm({ rating: 5, title: '', body: '' })
      notify('Thank you. Your review is awaiting moderation.')
    } catch (error) {
      setReviewError(error as ApiError)
    } finally {
      setSubmittingReview(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted-stone"
      >
        <Link
          to="/"
          className="transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
        >
          Home
        </Link>
        <span aria-hidden>/</span>
        <Link
          to="/shop"
          className="transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
        >
          Shop
        </Link>
        {product.category !== null ? (
          <>
            <span aria-hidden>/</span>
            <Link
              to={`/shop?category=${product.category.slug}`}
              className="transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
            >
              {product.category.name}
            </Link>
          </>
        ) : null}
        <span aria-hidden>/</span>
        <span className="text-charcoal-ink">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
        <div className="space-y-4">
          <div className="aspect-square overflow-hidden bg-paper-deep/45">
            <ProductImage src={image?.url} alt={image?.alt ?? product.name} />
          </div>
          {product.images.length > 1 ? (
            <div className="flex flex-wrap gap-3">
              {product.images.map((thumbnail, index) => (
                <button
                  key={`${thumbnail.url}-${index}`}
                  type="button"
                  onClick={() => {
                    setActiveImage(index)
                  }}
                  className={`h-16 w-16 overflow-hidden rounded-control border transition-colors duration-150 ease-out-soft ${
                    index === activeImage
                      ? 'border-botanical-olive'
                      : 'border-soft-border hover:border-botanical-olive/50'
                  }`}
                  aria-label={`Show image ${index + 1}`}
                  aria-pressed={index === activeImage}
                >
                  <ProductImage src={thumbnail.url} alt={thumbnail.alt} />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          {product.badges.length > 0 || discount > 0 ? (
            <div className="flex flex-wrap gap-2">
              {product.badges.map((badge) => (
                <Badge key={badge} tone="olive">
                  {badge}
                </Badge>
              ))}
              {discount > 0 ? <Badge tone="amber">{discount}% off</Badge> : null}
            </div>
          ) : null}

          <h1 className="mt-4 font-display text-4xl leading-tight text-deep-forest sm:text-5xl">
            {product.name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-stone sm:text-base">
            {product.shortDescription}
          </p>

          {product.ratingCount > 0 ? (
            <a
              href="#reviews"
              className="mt-4 inline-flex items-center gap-2 text-sm text-muted-stone transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
            >
              <RatingStars rating={product.ratingAverage} size="md" />
              <span>
                {product.ratingAverage.toFixed(1)} out of 5 · {product.ratingCount} review
                {product.ratingCount === 1 ? '' : 's'}
              </span>
            </a>
          ) : (
            <p className="mt-4 text-sm text-muted-stone">No reviews yet.</p>
          )}

          <div className="mt-6 flex items-end gap-3">
            <p className="text-2xl font-medium tabular-nums text-charcoal-ink">
              {formatNpr(selected?.priceMinor ?? product.priceFromMinor)}
            </p>
            {selected !== null &&
            selected.compareAtPriceMinor !== null &&
            selected.compareAtPriceMinor > selected.priceMinor ? (
              <p className="pb-1 text-sm tabular-nums text-muted-stone line-through">
                {formatNpr(selected.compareAtPriceMinor)}
              </p>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted-stone">
            Inclusive of all taxes. Delivery calculated at checkout.
          </p>

          {variants.length > 0 ? (
            <div className="mt-6">
              <p className="text-sm font-medium text-charcoal-ink">Choose a size</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setVariantId(variant.id)
                      setQuantity(1)
                    }}
                    disabled={!variant.inStock}
                    className={`min-h-10 rounded-control border px-4 py-2 text-sm transition-colors duration-150 ease-out-soft disabled:cursor-not-allowed ${
                      selected?.id === variant.id
                        ? 'border-botanical-olive bg-botanical-olive text-warm-ivory'
                        : variant.inStock
                          ? 'border-soft-border bg-paper text-charcoal-ink hover:border-botanical-olive'
                          : 'border-soft-border bg-warm-ivory text-muted-stone line-through'
                    }`}
                    aria-pressed={selected?.id === variant.id}
                  >
                    {variant.label} ·{' '}
                    <span className="tabular-nums">{formatNpr(variant.priceMinor)}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {selected !== null && selected.inStock ? (
              <>
                <QuantityStepper value={quantity} max={selected.available} onChange={setQuantity} />
                <Button
                  onClick={() => {
                    add(
                      {
                        variantId: selected.id,
                        productName: product.name,
                        productSlug: product.slug,
                        variantLabel: selected.label,
                        priceMinor: selected.priceMinor,
                        imageUrl: product.images[0]?.url ?? null,
                        available: selected.available,
                      },
                      quantity,
                    )
                    notify(`${quantity} × ${product.name} (${selected.label}) added to your cart.`)
                  }}
                >
                  Add to cart
                </Button>
              </>
            ) : (
              <div className="w-full rounded-control border border-warning/25 bg-warning/5 px-4 py-3 text-sm leading-relaxed text-warning">
                Sold out. Choose another size or contact us for the next press.
              </div>
            )}
          </div>

          <div className="mt-8 border-t border-soft-border pt-6">
            <SignatureMark />
            <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-stone">Delivered across Nepal</dt>
                <dd className="mt-1 leading-relaxed text-charcoal-ink">
                  Cash on delivery. Free inside Birgunj Metropolitan City; charges and thresholds
                  shown at checkout.
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-stone">Freshly pressed</dt>
                <dd className="mt-1 leading-relaxed text-charcoal-ink">
                  Stored cool and dark. Check the press date on the label.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <section className="mt-16 grid gap-10 border-t border-soft-border pt-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
        <div>
          <h2 className="font-display text-2xl leading-tight text-deep-forest sm:text-3xl">
            About this oil
          </h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-charcoal-ink/85 sm:text-base">
            {product.description}
          </p>

          <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {[
              ['Ingredients', product.ingredients],
              ['How to use', product.usage],
              ['Storage', product.storage],
              ['Origin', product.origin],
            ]
              .filter(
                (entry): entry is [string, string] =>
                  typeof entry[1] === 'string' && entry[1].length > 0,
              )
              .map(([label, value]) => (
                <div key={label} className="border-t border-soft-border pt-4">
                  <h3 className="text-xs text-muted-stone">{label}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-charcoal-ink">{value}</p>
                </div>
              ))}
          </div>

          {product.benefits.length > 0 ? (
            <div className="mt-8 border-t border-soft-border pt-6">
              <h3 className="text-sm font-medium text-charcoal-ink">What makes it different</h3>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-charcoal-ink/85">
                {product.benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-3">
                    <span
                      aria-hidden
                      className="mt-2 h-1 w-1 shrink-0 rounded-full bg-botanical-olive/50"
                    />
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <aside className="h-fit rounded-card border border-soft-border bg-paper p-5">
          <h2 className="font-display text-xl leading-snug text-deep-forest">Sizes and stock</h2>
          <ul className="mt-4 divide-y divide-soft-border text-sm">
            {product.variants.map((variant) => (
              <li
                key={variant.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span>
                  <span className="block font-medium text-charcoal-ink">{variant.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-stone">{variant.sku}</span>
                </span>
                <span className="text-right">
                  <span className="block tabular-nums text-charcoal-ink">
                    {formatNpr(variant.priceMinor)}
                  </span>
                  <span
                    className={`mt-0.5 block text-xs ${variant.inStock ? 'text-success' : 'text-error'}`}
                  >
                    {variant.inStock
                      ? variant.available <= 5
                        ? `Only ${variant.available} left`
                        : 'In stock'
                      : 'Sold out'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <section id="reviews" className="mt-16 scroll-mt-24 border-t border-soft-border pt-10">
        <h2 className="font-display text-2xl leading-tight text-deep-forest sm:text-3xl">
          Reviews
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-stone">
          Only customers with a delivered order can review. Every review is moderated before it
          appears.
        </p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div>
            {reviews.loading ? (
              <PageSpinner label="Loading reviews" />
            ) : (reviews.data ?? []).length === 0 ? (
              <EmptyState
                title="No approved reviews yet"
                description="Be the first to share how you use this oil."
              />
            ) : (
              <ul className="space-y-6">
                {(reviews.data ?? []).map((review) => (
                  <li
                    key={review.id}
                    className="border-b border-soft-border pb-6 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-charcoal-ink">
                          {review.customerName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-stone">
                          {formatBusinessDate(review.createdAt)}
                        </p>
                      </div>
                      <RatingStars rating={review.rating} />
                    </div>
                    {review.title !== null ? (
                      <h3 className="mt-3 text-sm font-medium text-charcoal-ink">{review.title}</h3>
                    ) : null}
                    <p className="mt-1.5 text-sm leading-relaxed text-charcoal-ink/85">
                      {review.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="rounded-card border border-soft-border bg-paper p-5">
            <h3 className="font-display text-xl leading-snug text-deep-forest">Write a review</h3>

            {user === null ? (
              <p className="mt-3 text-sm leading-relaxed text-muted-stone">
                <Link
                  to="/login"
                  className="font-medium text-botanical-olive underline underline-offset-2"
                >
                  Sign in
                </Link>{' '}
                to review a product you have received.
              </p>
            ) : reviewSubmitted ? (
              <div className="mt-3">
                <Alert tone="success">Thank you. Your review is waiting for moderation.</Alert>
              </div>
            ) : eligibility.loading ? (
              <PageSpinner label="Checking your orders" />
            ) : eligibility.data?.eligible === true ? (
              <form
                className="mt-4 space-y-4"
                onSubmit={(event) => {
                  void submitReview(event)
                }}
              >
                <Field label="Rating" htmlFor="review-rating" required>
                  <Select
                    id="review-rating"
                    value={reviewForm.rating}
                    onChange={(event) => {
                      setReviewForm((current) => ({
                        ...current,
                        rating: Number(event.target.value),
                      }))
                    }}
                  >
                    {[5, 4, 3, 2, 1].map((value) => (
                      <option key={value} value={value}>
                        {value} star{value === 1 ? '' : 's'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Title (optional)" htmlFor="review-title">
                  <Input
                    id="review-title"
                    value={reviewForm.title}
                    maxLength={120}
                    onChange={(event) => {
                      setReviewForm((current) => ({ ...current, title: event.target.value }))
                    }}
                    placeholder="Sum it up in a few words"
                  />
                </Field>
                <Field
                  label="Your review"
                  htmlFor="review-body"
                  required
                  error={reviewError?.fields?.body}
                >
                  <Textarea
                    id="review-body"
                    value={reviewForm.body}
                    minLength={10}
                    maxLength={2000}
                    required
                    onChange={(event) => {
                      setReviewForm((current) => ({ ...current, body: event.target.value }))
                    }}
                    placeholder="How does it taste, cook or feel?"
                  />
                </Field>
                {reviewError !== null ? <Alert tone="error">{reviewError.message}</Alert> : null}
                <Button type="submit" loading={submittingReview} className="w-full">
                  Submit review
                </Button>
              </form>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-stone">
                Reviews are open to customers who have received this product. Once your order is
                delivered you can share a review here.
              </p>
            )}
          </aside>
        </div>
      </section>

      {(detail.data?.related ?? []).length > 0 ? (
        <section className="mt-16 border-t border-soft-border pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-2xl leading-tight text-deep-forest sm:text-3xl">
              You may also like
            </h2>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-botanical-olive transition-colors duration-150 ease-out-soft hover:text-deep-forest"
            >
              All oils <FiArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {(detail.data?.related ?? []).map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
