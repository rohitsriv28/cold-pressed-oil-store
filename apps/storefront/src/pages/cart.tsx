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
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
            Almost there
          </p>
          <h1 className="mt-1 font-display text-4xl text-deep-forest">Your cart</h1>
          <p className="mt-1 text-sm text-muted-stone">
            {count} item{count === 1 ? '' : 's'} · {formatNpr(subtotalMinor)} before delivery
          </p>
        </div>
        <button
          type="button"
          onClick={clear}
          className="text-xs text-muted-stone underline underline-offset-2 hover:text-error"
        >
          Clear cart
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="divide-y divide-soft-border rounded-card border border-soft-border bg-white">
          {lines.map((line) => (
            <li key={line.variantId} className="flex gap-4 p-4 sm:p-5">
              <Link
                to={`/products/${line.productSlug}`}
                className="h-20 w-20 shrink-0 overflow-hidden rounded-control border border-soft-border bg-warm-ivory sm:h-24 sm:w-24"
              >
                <ProductImage src={line.imageUrl ?? undefined} alt={line.productName} />
              </Link>

              <div className="flex flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/products/${line.productSlug}`}
                      className="font-medium text-charcoal-ink hover:text-botanical-olive"
                    >
                      {line.productName}
                    </Link>
                    <p className="text-xs text-muted-stone">{line.variantLabel}</p>
                  </div>
                  <p className="text-sm font-semibold text-charcoal-ink">
                    {formatNpr(line.priceMinor * line.quantity)}
                  </p>
                </div>

                {line.available < line.quantity ? (
                  <p className="text-xs text-error">
                    Only {line.available} available. Reduce the quantity to continue.
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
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
                      className="inline-flex items-center gap-1 text-xs text-muted-stone hover:text-error"
                    >
                      <FiTrash2 aria-hidden /> Remove
                    </button>
                  </div>
                  <p className="text-xs text-muted-stone">{formatNpr(line.priceMinor)} each</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-card border border-soft-border bg-white p-5">
          <h2 className="font-display text-xl text-deep-forest">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-stone">Subtotal</dt>
              <dd className="font-medium text-charcoal-ink">{formatNpr(subtotalMinor)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-stone">Delivery</dt>
              <dd className="text-charcoal-ink">Calculated at checkout</dd>
            </div>
            <div className="flex justify-between border-t border-soft-border pt-2 text-base">
              <dt className="font-medium text-charcoal-ink">Estimated total</dt>
              <dd className="font-semibold text-charcoal-ink">{formatNpr(subtotalMinor)}+</dd>
            </div>
          </dl>

          <Link to="/checkout" className={buttonStyles('primary', 'mt-5 w-full')}>
            Continue to checkout <FiArrowRight aria-hidden />
          </Link>
          <Link to="/shop" className={buttonStyles('ghost', 'mt-2 w-full')}>
            Keep shopping
          </Link>

          <p className="mt-4 text-xs leading-relaxed text-muted-stone">
            Pay cash when your order arrives. Free delivery inside Birgunj Metropolitan City;
            elsewhere, free delivery applies above your district&apos;s threshold.
          </p>
        </aside>
      </div>
    </div>
  )
}
