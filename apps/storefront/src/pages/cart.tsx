import { Link } from 'react-router'
import { FiArrowRight, FiTrash2 } from 'react-icons/fi'
import { ProductImage, QuantityStepper } from '@/components/product'
import { buttonStyles, EmptyState } from '@/components/ui'
import { useCart } from '@/context/CartContext'
import { formatNpr } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'

export function CartPage() {
  const { lines, subtotalMinor, count, setQuantity, remove, clear } = useCart()

  usePageMeta({
    title: 'Your cart | Swarika',
    description: 'Review the oils in your cart before checkout.',
    canonicalPath: '/cart',
    noIndex: true,
  })

  if (lines.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Your cart is empty"
          description="Add a bottle or two and it will show up here."
          action={
            <Link to="/shop" className={buttonStyles('primary')}>
              Browse the oils
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl leading-tight text-deep-forest">Your cart</h1>
          <p className="mt-2 text-sm text-muted-stone">
            {count} item{count === 1 ? '' : 's'} ·{' '}
            <span className="tabular-nums">{formatNpr(subtotalMinor)}</span> before delivery
          </p>
        </div>
        <button
          type="button"
          onClick={clear}
          className="rounded-control px-2 py-1 text-xs text-muted-stone underline underline-offset-2 transition-colors duration-150 ease-out-soft hover:text-error"
        >
          Clear cart
        </button>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-hidden rounded-card border border-soft-border bg-paper">
          <ul className="divide-y divide-soft-border">
            {lines.map((line) => (
              <li key={line.variantId} className="flex gap-4 p-4 sm:gap-5 sm:p-5">
                <Link
                  to={`/products/${line.productSlug}`}
                  className="h-20 w-20 shrink-0 overflow-hidden rounded-control border border-soft-border bg-warm-ivory sm:h-24 sm:w-24"
                >
                  <ProductImage src={line.imageUrl ?? undefined} alt={line.productName} />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/products/${line.productSlug}`}
                        className="text-sm font-medium text-charcoal-ink transition-colors duration-150 ease-out-soft hover:text-botanical-olive"
                      >
                        {line.productName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-stone">{line.variantLabel}</p>
                    </div>
                    <p className="text-sm font-medium tabular-nums text-charcoal-ink">
                      {formatNpr(line.priceMinor * line.quantity)}
                    </p>
                  </div>

                  {line.available < line.quantity ? (
                    <p className="mt-2 text-xs leading-relaxed text-error">
                      Only {line.available} available. Reduce the quantity to continue.
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <QuantityStepper
                        value={line.quantity}
                        max={Math.max(line.available, 1)}
                        onChange={(quantity) => {
                          setQuantity(line.variantId, quantity)
                        }}
                        label={`Quantity for ${line.productName}`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          remove(line.variantId)
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-muted-stone transition-colors duration-150 ease-out-soft hover:text-error"
                      >
                        <FiTrash2 aria-hidden className="h-4 w-4" /> Remove
                      </button>
                    </div>
                    <p className="text-xs tabular-nums text-muted-stone">
                      {formatNpr(line.priceMinor)} each
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="rounded-card border border-soft-border bg-paper p-5 sm:p-6">
          <h2 className="font-display text-xl leading-snug text-deep-forest">Order summary</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-stone">Subtotal</dt>
              <dd className="font-medium tabular-nums text-charcoal-ink">
                {formatNpr(subtotalMinor)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-stone">Delivery</dt>
              <dd className="text-charcoal-ink">Calculated at checkout</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-soft-border pt-3 text-base">
              <dt className="font-medium text-charcoal-ink">Total before delivery</dt>
              <dd className="font-medium tabular-nums text-charcoal-ink">
                {formatNpr(subtotalMinor)}
              </dd>
            </div>
          </dl>

          <Link to="/checkout" className={buttonStyles('primary', 'mt-6 w-full')}>
            Continue to checkout <FiArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link to="/shop" className={buttonStyles('ghost', 'mt-2 w-full')}>
            Keep shopping
          </Link>

          <p className="mt-5 border-t border-soft-border pt-5 text-xs leading-relaxed text-muted-stone">
            Pay cash when your order arrives. Free delivery inside Birgunj Metropolitan City;
            elsewhere, free delivery applies above your district&apos;s threshold.
          </p>
        </aside>
      </div>
    </div>
  )
}
