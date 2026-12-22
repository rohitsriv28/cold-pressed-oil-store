import type { Product } from '@/lib/types'
import { Link } from 'react-router'
import { FiShoppingBag, FiStar } from 'react-icons/fi'
import { formatNpr } from '@/lib/format'

export function ProductImage({
  src,
  alt,
  className = '',
}: {
  src: string | undefined
  alt: string
  className?: string
}) {
  return (
    <img
      src={src ?? '/images/placeholder.jpg'}
      alt={alt}
      loading="lazy"
      className={`h-full w-full object-cover ${className}`}
      onError={(event) => {
        event.currentTarget.src = '/images/placeholder.jpg'
      }}
    />
  )
}

export function RatingStars({
  rating,
  count,
  size = 'sm',
}: {
  rating: number
  count?: number
  size?: 'sm' | 'md'
}) {
  const starClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'

  return (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${rating} out of 5`}>
      <span className="flex text-harvest-amber" aria-hidden>
        {[1, 2, 3, 4, 5].map((star) => (
          <FiStar
            key={star}
            className={starClass}
            fill={star <= Math.round(rating) ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      {count !== undefined ? <span className="text-xs text-muted-stone">({count})</span> : null}
    </span>
  )
}

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0]
  const hasDiscount = product.variants.some(
    (variant) =>
      variant.compareAtPriceMinor !== null && variant.compareAtPriceMinor > variant.priceMinor,
  )

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-soft-border bg-white transition hover:-translate-y-0.5 hover:shadow-md">
      <Link
        to={`/products/${product.slug}`}
        className="relative block aspect-square overflow-hidden bg-warm-ivory"
      >
        <ProductImage
          src={image?.url}
          alt={image?.alt ?? product.name}
          className="transition duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.badges.slice(0, 2).map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-warm-ivory/95 px-2.5 py-1 text-[11px] font-medium text-botanical-olive shadow-sm"
            >
              {badge}
            </span>
          ))}
          {hasDiscount ? (
            <span className="rounded-full bg-terracotta px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
              Offer
            </span>
          ) : null}
        </div>
        {!product.inStock ? (
          <span className="absolute inset-x-3 bottom-3 rounded-control bg-charcoal-ink/85 px-3 py-1.5 text-center text-xs font-medium text-white">
            Currently sold out
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.category !== null ? (
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-stone">
            {product.category.name}
          </p>
        ) : null}
        <h3 className="font-display text-lg leading-snug text-deep-forest">
          <Link to={`/products/${product.slug}`} className="hover:text-botanical-olive">
            {product.name}
          </Link>
        </h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-stone">
          {product.shortDescription}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <p className="text-[11px] text-muted-stone">From</p>
            <p className="text-sm font-semibold text-charcoal-ink">
              {formatNpr(product.priceFromMinor)}
            </p>
          </div>
          {product.ratingCount > 0 ? (
            <RatingStars rating={product.ratingAverage} count={product.ratingCount} />
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted-stone">
              <FiShoppingBag aria-hidden /> New
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

export function QuantityStepper({
  value,
  max,
  onChange,
  label = 'Quantity',
}: {
  value: number
  max: number
  onChange: (value: number) => void
  label?: string
}) {
  return (
    <div className="inline-flex items-center rounded-control border border-soft-border bg-white">
      <button
        type="button"
        className="px-3 py-2 text-lg leading-none text-botanical-olive disabled:text-soft-sage"
        onClick={() => {
          onChange(value - 1)
        }}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        -
      </button>
      <input
        type="number"
        value={value}
        min={1}
        max={Math.max(max, 1)}
        aria-label={label}
        onChange={(event) => {
          const next = Number(event.target.value)
          onChange(Number.isFinite(next) ? Math.min(Math.max(next, 1), Math.max(max, 1)) : 1)
        }}
        className="w-12 appearance-none border-x border-soft-border bg-transparent py-2 text-center text-sm focus:outline-none"
      />
      <button
        type="button"
        className="px-3 py-2 text-lg leading-none text-botanical-olive disabled:text-soft-sage"
        onClick={() => {
          onChange(value + 1)
        }}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  )
}
