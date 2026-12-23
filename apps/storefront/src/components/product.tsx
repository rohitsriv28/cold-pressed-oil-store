import type { Product } from '@/lib/types'
import { Link } from 'react-router'
import { FiMinus, FiPlus, FiStar } from 'react-icons/fi'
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
  return (
    <span
      className={`inline-flex items-center ${size === 'md' ? 'gap-1.5' : 'gap-1'}`}
      aria-label={`Rated ${rating} out of 5`}
    >
      <span className="flex text-harvest-amber" aria-hidden>
        {[1, 2, 3, 4, 5].map((star) => (
          <FiStar
            key={star}
            className="h-4 w-4"
            fill={star <= Math.round(rating) ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      {count !== undefined ? (
        <span className="text-xs tabular-nums text-muted-stone">({count})</span>
      ) : null}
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
    <article className="group flex h-full flex-col">
      <Link
        to={`/products/${product.slug}`}
        className="relative block aspect-square overflow-hidden bg-paper-deep/45"
      >
        <ProductImage src={image?.url} alt={image?.alt ?? product.name} />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          {product.badges.slice(0, 2).map((badge) => (
            <span
              key={badge}
              className="rounded-[4px] border border-soft-border/70 bg-warm-ivory/95 px-2 py-1 text-xs font-medium text-charcoal-ink"
            >
              {badge}
            </span>
          ))}
          {hasDiscount ? (
            <span className="rounded-[4px] bg-terracotta px-2 py-1 text-xs font-medium text-white">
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

      <div className="flex flex-1 flex-col gap-2 border-t border-soft-border pt-4">
        {product.category !== null ? (
          <p className="text-xs text-muted-stone">{product.category.name}</p>
        ) : null}
        <h3 className="font-display text-xl leading-snug text-deep-forest">
          <Link
            to={`/products/${product.slug}`}
            className="transition-colors duration-150 ease-out-soft group-hover:text-botanical-olive"
          >
            {product.name}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-stone">
          {product.shortDescription}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="text-sm text-charcoal-ink">
            <span className="text-muted-stone">From </span>
            <span className="font-medium tabular-nums">{formatNpr(product.priceFromMinor)}</span>
          </p>
          {product.ratingCount > 0 ? (
            <RatingStars rating={product.ratingAverage} count={product.ratingCount} />
          ) : (
            <span className="text-xs text-muted-stone">New</span>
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
  const buttonClass =
    'inline-flex h-10 w-10 items-center justify-center text-charcoal-ink transition-colors duration-150 ease-out-soft hover:bg-botanical-olive/5 hover:text-botanical-olive disabled:cursor-not-allowed disabled:text-muted-stone/50'

  return (
    <div className="inline-flex items-center rounded-control border border-soft-border bg-paper">
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          onChange(value - 1)
        }}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        <FiMinus aria-hidden className="h-4 w-4" />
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
        className="h-10 w-10 appearance-none border-x border-soft-border bg-transparent text-center text-sm tabular-nums focus:outline-none"
      />
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          onChange(value + 1)
        }}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <FiPlus aria-hidden className="h-4 w-4" />
      </button>
    </div>
  )
}
