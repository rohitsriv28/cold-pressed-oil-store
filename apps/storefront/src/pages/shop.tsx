import type { Category, Product } from '@/lib/types'
import { Link, useSearchParams } from 'react-router'
import { FiChevronDown, FiFilter, FiSearch, FiX } from 'react-icons/fi'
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

const CONTROL_CLASS =
  'min-h-10 rounded-control border border-soft-border bg-paper px-3.5 py-2 text-sm text-charcoal-ink transition-colors duration-150 ease-out-soft placeholder:text-muted-stone/70 focus:border-botanical-olive focus:outline-none focus:ring-2 focus:ring-botanical-olive/20'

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

function filterButtonClass(active: boolean): string {
  return `block w-full rounded-control px-2 py-1.5 text-left transition-colors duration-150 ease-out-soft ${
    active
      ? 'bg-botanical-olive/10 font-medium text-botanical-olive'
      : 'text-charcoal-ink hover:bg-botanical-olive/5'
  }`
}

function FilterControls({
  categories,
  categorySlug,
  price,
  inStock,
  onUpdate,
}: {
  categories: Category[]
  categorySlug: string | null
  price: string
  inStock: boolean
  onUpdate: (key: string, value: string | null) => void
}) {
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-charcoal-ink">Category</legend>
        <ul className="space-y-1 text-sm">
          <li>
            <button
              type="button"
              onClick={() => {
                onUpdate('category', null)
              }}
              className={filterButtonClass(categorySlug === null)}
            >
              All oils
            </button>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => {
                  onUpdate('category', category.slug)
                }}
                className={filterButtonClass(categorySlug === category.slug)}
              >
                {category.name}
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-charcoal-ink">Price</legend>
        <div className="space-y-1 text-sm">
          {PRICE_BANDS.map((band) => (
            <label
              key={band.label}
              className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 transition-colors duration-150 ease-out-soft hover:bg-botanical-olive/5"
            >
              <input
                type="radio"
                name="price"
                checked={price === band.value}
                onChange={() => {
                  onUpdate('price', band.value.length === 0 ? null : band.value)
                }}
                className="accent-botanical-olive"
              />
              <span>{band.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 text-sm transition-colors duration-150 ease-out-soft hover:bg-botanical-olive/5">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(event) => {
            onUpdate('inStock', event.target.checked ? 'true' : null)
          }}
          className="accent-botanical-olive"
        />
        <span>In stock only</span>
      </label>
    </>
  )
}

function FilterHelp() {
  return (
    <div className="rounded-card border border-soft-border bg-paper p-4 text-sm">
      <p className="font-medium text-charcoal-ink">Need help choosing?</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-stone">
        Call us during support hours and we will recommend a bottle for your kitchen.
      </p>
      <Link
        to="/contact"
        className="mt-2 inline-block text-xs font-medium text-botanical-olive underline underline-offset-2"
      >
        Contact the store
      </Link>
    </div>
  )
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
  const price = params.get('price') ?? ''
  const inStock = params.get('inStock') === 'true'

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

  const totalCount = products.meta?.pagination?.total ?? products.data?.length ?? 0
  const filterProps = {
    categories: categories.data ?? [],
    categorySlug,
    price,
    inStock,
    onUpdate: update,
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-tight text-deep-forest">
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
            className={`${CONTROL_CLASS} w-full pl-10 pr-4`}
          />
        </label>
        <div className="flex gap-2">
          <select
            aria-label="Sort products"
            value={params.get('sort') ?? 'newest'}
            onChange={(event) => {
              update('sort', event.target.value === 'newest' ? null : event.target.value)
            }}
            className={`${CONTROL_CLASS} min-w-0 flex-1 sm:flex-none`}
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

      <div className="mt-6 lg:hidden">
        <details className="group rounded-card border border-soft-border bg-paper">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-charcoal-ink [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <FiFilter aria-hidden className="h-4 w-4 text-muted-stone" /> Filters
              {hasFilters ? (
                <span className="text-xs font-normal text-muted-stone">· active</span>
              ) : null}
            </span>
            <FiChevronDown
              aria-hidden
              className="h-4 w-4 text-muted-stone transition-transform duration-150 ease-out-soft group-open:rotate-180"
            />
          </summary>
          <div className="space-y-6 border-t border-soft-border px-4 py-5">
            <FilterControls {...filterProps} />
            {hasFilters ? (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1.5 text-xs text-muted-stone transition-colors duration-150 ease-out-soft hover:text-error"
              >
                <FiX aria-hidden className="h-4 w-4" /> Clear filters
              </button>
            ) : null}
            <FilterHelp />
          </div>
        </details>
      </div>

      <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <aside className="hidden space-y-6 lg:sticky lg:top-24 lg:block">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-medium text-charcoal-ink">
              <FiFilter aria-hidden className="h-4 w-4 text-muted-stone" /> Filters
            </h2>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 text-xs text-muted-stone transition-colors duration-150 ease-out-soft hover:text-error"
              >
                <FiX aria-hidden className="h-4 w-4" /> Clear
              </button>
            ) : null}
          </div>

          <FilterControls {...filterProps} />
          <FilterHelp />
        </aside>

        <section className="min-w-0">
          <p className="mb-4 text-xs text-muted-stone">
            {totalCount} product{totalCount === 1 ? '' : 's'}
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
              <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {(products.data ?? []).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <div className="mt-10">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onChange={(next) => {
                    update('page', next === 1 ? null : String(next))
                    window.scrollTo({ top: 0, behavior: 'auto' })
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
