import type { AdminProduct, Category } from '@/lib/types'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FiArchive, FiEdit2, FiPlus, FiSearch, FiUpload } from 'react-icons/fi'
import {
  Alert,
  Badge,
  Button,
  buttonStyles,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSpinner,
  Pagination,
  Section,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request, uploadImage } from '@/lib/api'
import { formatNpr } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

export function ProductsPage() {
  const [search, setSearch] = useState('')
  const [querySearch, setQuerySearch] = useState('')
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('')
  const categories = useApi<Category[]>('/admin/categories')
  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (querySearch.length > 0) query.set('search', querySearch)
  if (category.length > 0) query.set('category', category)
  const products = useApi<AdminProduct[]>(`/admin/products?${query.toString()}`)
  const { notify } = useToast()
  const totalPages = products.meta?.pagination?.totalPages ?? 1

  usePageMeta('Products')

  async function archive(product: AdminProduct): Promise<void> {
    if (!window.confirm(`Archive “${product.name}”? It will disappear from the storefront.`)) {
      return
    }

    try {
      await request(`/admin/products/${product.id}`, { method: 'DELETE' })
      notify('Product archived.')
      products.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The product could not be archived.',
        'error',
      )
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Products, sizes, prices and stock. Variants are the sellable unit; each one keeps its own SKU and inventory."
        actions={
          <Link to="/products/new" className={buttonStyles('primary')}>
            <FiPlus aria-hidden /> New product
          </Link>
        }
      />

      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
          setQuerySearch(search.trim())
        }}
      >
        <label className="relative flex-1">
          <span className="sr-only">Search products</span>
          <FiSearch
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
          />
          <Input
            value={search}
            className="pl-9"
            placeholder="Search name or SKU"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </label>
        <Select
          aria-label="Filter by category"
          value={category}
          onChange={(event) => {
            setPage(1)
            setCategory(event.target.value)
          }}
          className="sm:w-56"
        >
          <option value="">All categories</option>
          {(categories.data ?? []).map((entry) => (
            <option key={entry.id} value={entry.slug}>
              {entry.name}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {products.loading ? (
        <PageSpinner label="Loading products" />
      ) : products.error !== null ? (
        <Alert tone="error">{products.error.message}</Alert>
      ) : (products.data ?? []).length === 0 ? (
        <EmptyState
          title="No products yet"
          description="Create your first product with at least one size variant."
          action={
            <Link to="/products/new" className={buttonStyles('primary')}>
              Add a product
            </Link>
          }
        />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Category</Th>
                <Th>Variants</Th>
                <Th className="text-right">From</Th>
                <Th className="text-right">Available</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {(products.data ?? []).map((product) => (
                <tr key={product.id} className="hover:bg-warm-ivory/60">
                  <Td>
                    <p className="font-medium text-charcoal-ink">{product.name}</p>
                    <p className="text-xs text-muted-stone">/{product.slug}</p>
                  </Td>
                  <Td className="text-xs text-muted-stone">{product.category?.name ?? '—'}</Td>
                  <Td className="text-xs text-muted-stone">{product.variants.length} sizes</Td>
                  <Td className="text-right">{formatNpr(product.priceFromMinor)}</Td>
                  <Td className="text-right">
                    <span className={product.availableStock <= 10 ? 'text-warning' : ''}>
                      {product.availableStock}
                    </span>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={product.isActive ? 'success' : 'stone'}>
                        {product.isActive ? 'Active' : 'Archived'}
                      </Badge>
                      {product.isFeatured ? <Badge tone="amber">Featured</Badge> : null}
                    </div>
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Link
                        to={`/products/${product.id}/edit`}
                        className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                        aria-label={`Edit ${product.name}`}
                      >
                        <FiEdit2 aria-hidden className="h-4 w-4" />
                      </Link>
                      {product.isActive ? (
                        <button
                          type="button"
                          onClick={() => {
                            void archive(product)
                          }}
                          className="rounded p-1.5 text-muted-stone hover:text-error"
                          aria-label={`Archive ${product.name}`}
                        >
                          <FiArchive aria-hidden className="h-4 w-4" />
                        </button>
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
    </div>
  )
}

interface VariantForm {
  id?: string
  sku: string
  label: string
  sizeMl: string
  price: string
  compareAt: string
  onHand: string
  isActive: boolean
}

interface ProductFormState {
  name: string
  slug: string
  categoryId: string
  shortDescription: string
  description: string
  badges: string
  benefits: string
  ingredients: string
  usage: string
  storage: string
  origin: string
  seoTitle: string
  seoDescription: string
  isFeatured: boolean
  isActive: boolean
  images: Array<{ url: string; alt: string }>
  variants: VariantForm[]
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  slug: '',
  categoryId: '',
  shortDescription: '',
  description: '',
  badges: '',
  benefits: '',
  ingredients: '',
  usage: '',
  storage: '',
  origin: '',
  seoTitle: '',
  seoDescription: '',
  isFeatured: false,
  isActive: true,
  images: [],
  variants: [
    {
      sku: '',
      label: '500 ml',
      sizeMl: '500',
      price: '',
      compareAt: '',
      onHand: '0',
      isActive: true,
    },
  ],
}

function toForm(product: AdminProduct): ProductFormState {
  return {
    name: product.name,
    slug: product.slug,
    categoryId: product.category?.id ?? '',
    shortDescription: product.shortDescription,
    description: product.description,
    badges: product.badges.join(', '),
    benefits: product.benefits.join('\n'),
    ingredients: product.ingredients ?? '',
    usage: product.usage ?? '',
    storage: product.storage ?? '',
    origin: product.origin ?? '',
    seoTitle: product.seoTitle ?? '',
    seoDescription: product.seoDescription ?? '',
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    images: product.images,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      label: variant.label,
      sizeMl: String(variant.sizeMl),
      price: (variant.priceMinor / 100).toFixed(2),
      compareAt:
        variant.compareAtPriceMinor === null ? '' : (variant.compareAtPriceMinor / 100).toFixed(2),
      onHand: String(variant.onHand),
      isActive: variant.isActive,
    })),
  }
}

function toMinor(value: string): number | undefined {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : undefined
}

export function ProductFormPage() {
  const { id } = useParams()
  const editing = id !== undefined
  const navigate = useNavigate()
  const { notify } = useToast()
  const categories = useApi<Category[]>('/admin/categories')
  const existing = useApi<AdminProduct>(editing ? `/admin/products/${id}` : null)
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  usePageMeta(editing ? 'Edit product' : 'New product')

  useEffect(() => {
    if (existing.data !== null) {
      setForm(toForm(existing.data))
    }
  }, [existing.data])

  useEffect(() => {
    if (
      !editing &&
      categories.data !== null &&
      categories.data.length > 0 &&
      form.categoryId.length === 0
    ) {
      setForm((current) => ({ ...current, categoryId: categories.data?.[0]?.id ?? '' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.data, editing])

  function update<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function updateVariant(index: number, patch: Partial<VariantForm>): void {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, position) =>
        position === index ? { ...variant, ...patch } : variant,
      ),
    }))
  }

  function addVariant(): void {
    setForm((current) => ({
      ...current,
      variants: [
        ...current.variants,
        { sku: '', label: '', sizeMl: '', price: '', compareAt: '', onHand: '0', isActive: true },
      ],
    }))
  }

  function removeVariant(index: number): void {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter((_variant, position) => position !== index),
    }))
  }

  function updateImage(index: number, patch: Partial<{ url: string; alt: string }>): void {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, position) =>
        position === index ? { ...image, ...patch } : image,
      ),
    }))
  }

  async function handleUpload(file: File): Promise<void> {
    setUploading(true)

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          resolve(String(reader.result))
        }
        reader.onerror = () => {
          reject(new Error('The image could not be read.'))
        }
        reader.readAsDataURL(file)
      })
      const uploaded = await uploadImage(dataUrl, form.name)
      update('images', [...form.images, { url: uploaded.url, alt: form.name }])
      notify('Image uploaded.')
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'Upload failed. Paste an image URL instead.',
        'error',
      )
    } finally {
      setUploading(false)
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const variants = form.variants.map((variant) => ({
      ...(variant.id === undefined ? {} : { id: variant.id }),
      sku: variant.sku.trim(),
      label: variant.label.trim(),
      sizeMl: Number(variant.sizeMl),
      priceMinor: toMinor(variant.price) ?? 0,
      ...(variant.compareAt.trim().length === 0
        ? {}
        : { compareAtPriceMinor: toMinor(variant.compareAt) }),
      onHand: Number(variant.onHand || '0'),
      isActive: variant.isActive,
    }))

    const payload = {
      name: form.name.trim(),
      ...(form.slug.trim().length === 0 ? {} : { slug: form.slug.trim() }),
      categoryId: form.categoryId,
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      images: form.images.filter((image) => image.url.trim().length > 0),
      variants,
      badges: form.badges
        .split(',')
        .map((badge) => badge.trim())
        .filter((badge) => badge.length > 0),
      benefits: form.benefits
        .split('\n')
        .map((benefit) => benefit.trim())
        .filter((benefit) => benefit.length > 0),
      ...(form.ingredients.trim().length === 0 ? {} : { ingredients: form.ingredients.trim() }),
      ...(form.usage.trim().length === 0 ? {} : { usage: form.usage.trim() }),
      ...(form.storage.trim().length === 0 ? {} : { storage: form.storage.trim() }),
      ...(form.origin.trim().length === 0 ? {} : { origin: form.origin.trim() }),
      ...(form.seoTitle.trim().length === 0 ? {} : { seoTitle: form.seoTitle.trim() }),
      ...(form.seoDescription.trim().length === 0
        ? {}
        : { seoDescription: form.seoDescription.trim() }),
      isFeatured: form.isFeatured,
      isActive: form.isActive,
    }

    try {
      if (editing) {
        await request(`/admin/products/${id}`, patchBody(payload))
        notify('Product saved.')
      } else {
        await request('/admin/products', jsonBody(payload))
        notify('Product created.')
      }
      navigate('/products')
    } catch (caught) {
      setError(caught as ApiError)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  if (editing && existing.loading) {
    return <PageSpinner label="Loading product" />
  }

  if (editing && existing.error !== null) {
    return <Alert tone="error">{existing.error.message}</Alert>
  }

  return (
    <form
      onSubmit={(event) => {
        void save(event)
      }}
    >
      <PageHeader
        eyebrow="Catalogue"
        title={editing ? `Edit ${form.name || 'product'}` : 'New product'}
        description="Every field here is customer-facing except SKU, stock and SEO fields."
        actions={
          <>
            <Link to="/products" className={buttonStyles('secondary')}>
              Cancel
            </Link>
            <Button type="submit" loading={saving}>
              Save product
            </Button>
          </>
        }
      />

      {error !== null ? (
        <div className="mb-4">
          <Alert tone="error">{error.message}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-6">
          <Section title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Product name"
                htmlFor="product-name"
                required
                error={error?.fields?.name}
              >
                <Input
                  id="product-name"
                  value={form.name}
                  required
                  onChange={(event) => {
                    update('name', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="URL slug"
                htmlFor="product-slug"
                hint="Leave blank to generate from the name."
                error={error?.fields?.slug}
              >
                <Input
                  id="product-slug"
                  value={form.slug}
                  onChange={(event) => {
                    update('slug', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="Category"
                htmlFor="product-category"
                required
                error={error?.fields?.categoryId}
              >
                <Select
                  id="product-category"
                  value={form.categoryId}
                  required
                  onChange={(event) => {
                    update('categoryId', event.target.value)
                  }}
                >
                  <option value="">Choose a category…</option>
                  {(categories.data ?? []).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Badges"
                htmlFor="product-badges"
                hint="Comma separated, e.g. Cold-pressed, Traditional"
              >
                <Input
                  id="product-badges"
                  value={form.badges}
                  onChange={(event) => {
                    update('badges', event.target.value)
                  }}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field
                  label="Short description"
                  htmlFor="product-short"
                  required
                  hint="Shown on cards. 10–300 characters."
                  error={error?.fields?.shortDescription}
                >
                  <Textarea
                    id="product-short"
                    value={form.shortDescription}
                    maxLength={300}
                    className="min-h-16"
                    required
                    onChange={(event) => {
                      update('shortDescription', event.target.value)
                    }}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field
                  label="Full description"
                  htmlFor="product-description"
                  required
                  hint="At least 20 characters."
                  error={error?.fields?.description}
                >
                  <Textarea
                    id="product-description"
                    value={form.description}
                    maxLength={10_000}
                    className="min-h-40"
                    required
                    onChange={(event) => {
                      update('description', event.target.value)
                    }}
                  />
                </Field>
              </div>
            </div>
          </Section>

          <Section
            title="Sizes and stock"
            description="Prices in NPR. Stock changes here are absolute edits; use Inventory for audited adjustments."
            actions={
              <Button type="button" variant="secondary" onClick={addVariant}>
                <FiPlus aria-hidden /> Add size
              </Button>
            }
          >
            {form.variants.length === 0 ? (
              <Alert tone="warning">A product needs at least one size variant.</Alert>
            ) : null}
            <div className="space-y-3">
              {form.variants.map((variant, index) => (
                <div
                  key={variant.id ?? `new-${index}`}
                  className="rounded-control border border-soft-border bg-warm-ivory/40 p-3"
                >
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
                    <div className="lg:col-span-2">
                      <Field label="SKU" htmlFor={`sku-${index}`} required>
                        <Input
                          id={`sku-${index}`}
                          value={variant.sku}
                          required
                          placeholder="GNO-500"
                          onChange={(event) => {
                            updateVariant(index, { sku: event.target.value.toUpperCase() })
                          }}
                        />
                      </Field>
                    </div>
                    <Field label="Label" htmlFor={`label-${index}`} required>
                      <Input
                        id={`label-${index}`}
                        value={variant.label}
                        required
                        placeholder="500 ml"
                        onChange={(event) => {
                          updateVariant(index, { label: event.target.value })
                        }}
                      />
                    </Field>
                    <Field label="Size (ml)" htmlFor={`size-${index}`} required>
                      <Input
                        id={`size-${index}`}
                        type="number"
                        min="1"
                        value={variant.sizeMl}
                        required
                        onChange={(event) => {
                          updateVariant(index, { sizeMl: event.target.value })
                        }}
                      />
                    </Field>
                    <Field label="Price NPR" htmlFor={`price-${index}`} required>
                      <Input
                        id={`price-${index}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.price}
                        required
                        onChange={(event) => {
                          updateVariant(index, { price: event.target.value })
                        }}
                      />
                    </Field>
                    <Field label="Compare at" htmlFor={`compare-${index}`}>
                      <Input
                        id={`compare-${index}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.compareAt}
                        onChange={(event) => {
                          updateVariant(index, { compareAt: event.target.value })
                        }}
                      />
                    </Field>
                    <Field label="On hand" htmlFor={`stock-${index}`} required>
                      <Input
                        id={`stock-${index}`}
                        type="number"
                        min="0"
                        value={variant.onHand}
                        required
                        onChange={(event) => {
                          updateVariant(index, { onHand: event.target.value })
                        }}
                      />
                    </Field>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-muted-stone">
                      <input
                        type="checkbox"
                        checked={variant.isActive}
                        onChange={(event) => {
                          updateVariant(index, { isActive: event.target.checked })
                        }}
                        className="accent-botanical-olive"
                      />
                      Sell this size
                    </label>
                    <button
                      type="button"
                      className="text-xs text-muted-stone underline underline-offset-2 hover:text-error disabled:opacity-40"
                      disabled={form.variants.length === 1}
                      onClick={() => {
                        removeVariant(index)
                      }}
                    >
                      Remove size
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Details" description="Optional details shown on the product page.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ingredients" htmlFor="product-ingredients">
                <Textarea
                  id="product-ingredients"
                  value={form.ingredients}
                  className="min-h-20"
                  onChange={(event) => {
                    update('ingredients', event.target.value)
                  }}
                />
              </Field>
              <Field label="How to use" htmlFor="product-usage">
                <Textarea
                  id="product-usage"
                  value={form.usage}
                  className="min-h-20"
                  onChange={(event) => {
                    update('usage', event.target.value)
                  }}
                />
              </Field>
              <Field label="Storage" htmlFor="product-storage">
                <Textarea
                  id="product-storage"
                  value={form.storage}
                  className="min-h-20"
                  onChange={(event) => {
                    update('storage', event.target.value)
                  }}
                />
              </Field>
              <Field label="Origin" htmlFor="product-origin">
                <Input
                  id="product-origin"
                  value={form.origin}
                  onChange={(event) => {
                    update('origin', event.target.value)
                  }}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Benefits" htmlFor="product-benefits" hint="One per line.">
                  <Textarea
                    id="product-benefits"
                    value={form.benefits}
                    className="min-h-24"
                    onChange={(event) => {
                      update('benefits', event.target.value)
                    }}
                  />
                </Field>
              </div>
            </div>
          </Section>

          <Section
            title="Search appearance"
            description="Shown in search results and social previews."
          >
            <div className="grid gap-4">
              <Field label="SEO title" htmlFor="product-seo-title" hint="Up to 70 characters.">
                <Input
                  id="product-seo-title"
                  value={form.seoTitle}
                  maxLength={70}
                  onChange={(event) => {
                    update('seoTitle', event.target.value)
                  }}
                />
              </Field>
              <Field
                label="SEO description"
                htmlFor="product-seo-description"
                hint="Up to 170 characters."
              >
                <Textarea
                  id="product-seo-description"
                  value={form.seoDescription}
                  maxLength={170}
                  className="min-h-16"
                  onChange={(event) => {
                    update('seoDescription', event.target.value)
                  }}
                />
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Visibility">
            <div className="space-y-3 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => {
                    update('isActive', event.target.checked)
                  }}
                  className="accent-botanical-olive"
                />
                Published on the storefront
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(event) => {
                    update('isFeatured', event.target.checked)
                  }}
                  className="accent-botanical-olive"
                />
                Feature on the home page
              </label>
              {editing && id !== undefined ? (
                <Link
                  to={`/inventory?search=${encodeURIComponent(form.name)}`}
                  className="block pt-2 text-xs text-botanical-olive underline underline-offset-2"
                >
                  Open inventory for this product
                </Link>
              ) : null}
            </div>
          </Section>

          <Section
            title="Images"
            description="First image is the card image."
            actions={
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    update('images', [...form.images, { url: '', alt: form.name }])
                  }}
                >
                  <FiPlus aria-hidden /> Add URL
                </Button>
              </>
            }
          >
            <div className="space-y-3">
              {form.images.map((image, index) => (
                <div key={index} className="rounded-control border border-soft-border p-2.5">
                  <div className="flex gap-2">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded border border-soft-border bg-warm-ivory">
                      {image.url.length > 0 ? (
                        <img
                          src={image.url}
                          alt={image.alt}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 space-y-2">
                      <Input
                        aria-label={`Image ${index + 1} URL`}
                        value={image.url}
                        placeholder="/images/products/file.jpg or https://…"
                        onChange={(event) => {
                          updateImage(index, { url: event.target.value })
                        }}
                      />
                      <Input
                        aria-label={`Image ${index + 1} alt text`}
                        value={image.alt}
                        placeholder="Describe the image"
                        onChange={(event) => {
                          updateImage(index, { alt: event.target.value })
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs">
                    <span className="text-muted-stone">Order {index + 1}</span>
                    <button
                      type="button"
                      className="text-muted-stone underline underline-offset-2 hover:text-error"
                      onClick={() => {
                        update(
                          'images',
                          form.images.filter((_image, position) => position !== index),
                        )
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-control border border-dashed border-soft-border bg-warm-ivory/50 px-3 py-4 text-xs text-muted-stone hover:border-botanical-olive">
                <FiUpload aria-hidden />
                {uploading ? 'Uploading…' : 'Upload an image (JPEG, PNG, WebP or AVIF)'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0]

                    if (file !== undefined) {
                      void handleUpload(file)
                    }

                    event.target.value = ''
                  }}
                />
              </label>
            </div>
          </Section>

          {form.variants.length > 0 ? (
            <div className="rounded-card border border-soft-border bg-white/60 p-4 text-xs text-muted-stone">
              <p className="font-medium text-charcoal-ink">Preview</p>
              <p className="mt-1 text-charcoal-ink">{form.name || 'Product name'}</p>
              <p className="mt-1">{form.shortDescription || 'Short description appears here.'}</p>
              <p className="mt-2 font-medium text-botanical-olive">
                {form.variants[0]?.price !== undefined && form.variants[0].price.length > 0
                  ? `From ${formatNpr(toMinor(form.variants[0].price) ?? 0)}`
                  : 'Set a price'}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </form>
  )
}
