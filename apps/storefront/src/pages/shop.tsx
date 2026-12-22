import type { Category, Product } from '@/lib/types'
import { Link, useSearchParams } from 'react-router'
import { FiFilter, FiSearch, FiX } from 'react-icons/fi'
import { ProductCard } from '@/components/product'
import { Alert, buttonStyles, EmptyState, PageSpinner, Pagination } from '@/components/ui'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
  { value: 'rating', label: 'Best rated' },
]

const PRICE_BANDS = [
  { value: '', label: 'Any price' },
  { value: '0-50000', label: 'Under NPR 500' },
  { value: '50000-100000', label: 'NPR 500 - 1,000' },
  { value: '100000-200000', label: 'NPR 1,000 - 2,000' },
  { value: '200000-', label: 'NPR 2,000 and above' },
]

function buildQuery(params: URLSearchParams): string {
  const query = new URLSearchParams()
  const copy = (key: string): void => {
    const value = params.get(key)

    if (value !== null && value.length > 0) {
      query.set(key, value)
    }
  }

  copy('category')
  copy('sort')
  copy('page')
  copy('inStock')

  const search = params.get('q')

  if (search !== null && search.length > 0) {
    query.set('search', search)
  }

  const band = params.get('price') ?? ''

  if (band.length > 0) {
    const [min, max] = band.split('-')
    query.set('minPrice', min ?? '0')

    if (max !== undefined && max.length > 0) {
      query.set('maxPrice', max)
    }
  }

  query.set('limit', '12')

  return query.toString()
}

export function ShopPage() {
  const [params, setParams] = useSearchParams()
  const categories = useApi<Category[]>('/categories')
  const query = buildQuery(params)
  const products = useApi<Product[]>(`/products?${query}`)
  const categorySlug = params.get('category')
  const activeCategory = categories.data?.find((category) => category.slug === categorySlug)
  const search = params.get('q') ?? ''
  const page = Number(params.get('page') ?? '1') || 1
  const totalPages = products.meta?.pagination?.totalPages ?? 1

  usePageMeta({
    title:
      activeCategory === undefined
        ? 'Shop cold-pressed oils | Swarika'
        : `${activeCategory.name} | Swarika`,
    description:
      activeCategory?.description ??
      'Browse single-ingredient cold-pressed oils pressed in small batches in Nepal.',
    canonicalPath: '/shop',
  })

  function update(key: string, value: string | null): void {
    const next = new URLSearchParams(params)

    if (value === null || value.length === 0) {
      next.delete(key)
    } else {
      next.set(key, value)
    }

    if (key !== 'page') {
      next.delete('page')
    }

    setParams(next, { replace: false })
  }

  function clearAll(): void {
    setParams(new URLSearchParams(), { replace: false })
  }

  const hasFilters =
    search.length > 0 ||
    categorySlug !== null ||
    params.get('price') !== null ||
    params.get('inStock') === 'true'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
          The collection
        </p>
        <h1 className="font-display text-4xl text-deep-forest">
          {activeCategory?.name ?? 'All oils'}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-stone">
          {activeCategory?.description ??
            'Every bottle is pressed from a single ingredient, settled and poured in small batches. Choose by use, size and budget.'}
        </p>
      </div>

      <form
        className="mt-6 flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          update('q', String(form.get('q') ?? ''))
        }}
        role="search"
      >
        <label className="relative flex-1">
          <span className="sr-only">Search oils</span>
          <FiSearch
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
          />
          <input
            type="search"
            name="q"
            defaultValue={search}
            key={search}
            placeholder="Search groundnut, mustard, coconut..."
            className="w-full rounded-control border border-soft-border bg-white py-2.5 pl-10 pr-4 text-sm focus:border-botanical-olive focus:outline-2 focus:outline-offset-0 focus:outline-botanical-olive/30"
          />
        </label>
        <div className="flex gap-2">
          <select
            aria-label="Sort products"
            value={params.get('sort') ?? 'newest'}
            onChange={(event) => {
              update('sort', event.target.value === 'newest' ? null : event.target.value)
            }}
            className="rounded-control border border-soft-border bg-white px-3 py-2.5 text-sm focus:border-botanical-olive focus:outline-none"
          >
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonStyles('primary')}>
            Search
          </button>
        </div>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-charcoal-ink">
              <FiFilter aria-hidden /> Filters
            </h2>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 text-xs text-muted-stone hover:text-error"
              >
                <FiX aria-hidden /> Clear
              </button>
            ) : null}
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-stone">
              Category
            </legend>
            <ul className="space-y-1 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    update('category', null)
                  }}
                  className={`block w-full rounded px-2 py-1.5 text-left ${
                    categorySlug === null
                      ? 'bg-botanical-olive/10 font-medium text-botanical-olive'
                      : 'text-charcoal-ink hover:bg-botanical-olive/5'
                  }`}
                >
                  All oils
                </button>
              </li>
              {(categories.data ?? []).map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => {
                      update('category', category.slug)
                    }}
                    className={`block w-full rounded px-2 py-1.5 text-left ${
                      categorySlug === category.slug
                        ? 'bg-botanical-olive/10 font-medium text-botanical-olive'
                        : 'text-charcoal-ink hover:bg-botanical-olive/5'
                    }`}
                  >
                    {category.name}
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-stone">
              Price
            </legend>
            <div className="space-y-1 text-sm">
              {PRICE_BANDS.map((band) => (
                <label
                  key={band.label}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-botanical-olive/5"
                >
                  <input
                    type="radio"
                    name="price"
                    checked={(params.get('price') ?? '') === band.value}
                    onChange={() => {
                      update('price', band.value.length === 0 ? null : band.value)
                    }}
                    className="accent-botanical-olive"
                  />
                  <span>{band.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-botanical-olive/5">
            <input
              type="checkbox"
              checked={params.get('inStock') === 'true'}
              onChange={(event) => {
                update('inStock', event.target.checked ? 'true' : null)
              }}
              className="accent-botanical-olive"
            />
            <span>In stock only</span>
          </label>

          <div className="rounded-card border border-soft-border bg-white/70 p-4 text-xs leading-relaxed text-muted-stone">
            <p className="font-medium text-charcoal-ink">Need help choosing?</p>
            <p className="mt-1">
              Call us during support hours and we will recommend a bottle for your kitchen.
            </p>
            <Link
              to="/contact"
              className="mt-2 inline-block font-medium text-botanical-olive underline underline-offset-2"
            >
              Contact the store
            </Link>
          </div>
        </aside>

        <section>
          <p className="mb-4 text-xs text-muted-stone">
            {products.meta?.pagination?.total ?? products.data?.length ?? 0} product
            {(products.meta?.pagination?.total ?? products.data?.length ?? 0) === 1 ? '' : 's'}
            {search.length > 0 ? ` matching “${search}”` : ''}
          </p>

          {products.loading ? (
            <PageSpinner label="Loading oils" />
          ) : products.error !== null ? (
            <Alert tone="error">The collection could not be loaded. Please try again.</Alert>
          ) : (products.data ?? []).length === 0 ? (
            <EmptyState
              title="No oils match those filters"
              description="Try removing a filter or searching for a different oil."
              action={
                <button type="button" onClick={clearAll} className={buttonStyles('secondary')}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {(products.data ?? []).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <div className="mt-8">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onChange={(next) => {
                    update('page', next === 1 ? null : String(next))
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                />
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
