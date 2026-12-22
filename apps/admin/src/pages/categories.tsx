import type { Category } from '@/lib/types'
import { useState } from 'react'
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
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, patchBody, request } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

interface CategoryForm {
  name: string
  slug: string
  description: string
  imageUrl: string
  imageAlt: string
  displayOrder: string
  isActive: boolean
  seoTitle: string
  seoDescription: string
}

const EMPTY: CategoryForm = {
  name: '',
  slug: '',
  description: '',
  imageUrl: '',
  imageAlt: '',
  displayOrder: '0',
  isActive: true,
  seoTitle: '',
  seoDescription: '',
}

function toForm(category: Category): CategoryForm {
  return {
    name: category.name,
    slug: category.slug,
    description: category.description ?? '',
    imageUrl: category.imageUrl ?? '',
    imageAlt: category.imageAlt ?? '',
    displayOrder: String(category.displayOrder),
    isActive: category.isActive,
    seoTitle: category.seoTitle ?? '',
    seoDescription: category.seoDescription ?? '',
  }
}

export function CategoriesPage() {
  const categories = useApi<Category[]>('/admin/categories')
  const { notify } = useToast()
  const [editing, setEditing] = useState<Category | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<CategoryForm>(EMPTY)
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)

  usePageMeta('Categories')

  function openCreate(): void {
    setEditing(null)
    setForm(EMPTY)
    setError(null)
    setOpen(true)
  }

  function openEdit(category: Category): void {
    setEditing(category)
    setForm(toForm(category))
    setError(null)
    setOpen(true)
  }

  function update<K extends keyof CategoryForm>(key: K, value: CategoryForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      name: form.name.trim(),
      ...(form.slug.trim().length === 0 ? {} : { slug: form.slug.trim() }),
      ...(form.description.trim().length === 0 ? {} : { description: form.description.trim() }),
      ...(form.imageUrl.trim().length === 0 ? {} : { imageUrl: form.imageUrl.trim() }),
      ...(form.imageAlt.trim().length === 0 ? {} : { imageAlt: form.imageAlt.trim() }),
      displayOrder: Number(form.displayOrder || '0'),
      isActive: form.isActive,
      ...(form.seoTitle.trim().length === 0 ? {} : { seoTitle: form.seoTitle.trim() }),
      ...(form.seoDescription.trim().length === 0
        ? {}
        : { seoDescription: form.seoDescription.trim() }),
    }

    try {
      if (editing === null) {
        await request('/admin/categories', jsonBody(payload))
        notify('Category created.')
      } else {
        await request(`/admin/categories/${editing.id}`, patchBody(payload))
        notify('Category updated.')
      }
      setOpen(false)
      categories.reload()
    } catch (caught) {
      setError(caught as ApiError)
    } finally {
      setSaving(false)
    }
  }

  async function remove(category: Category): Promise<void> {
    if (!window.confirm(`Delete “${category.name}”?`)) {
      return
    }

    try {
      await request(`/admin/categories/${category.id}`, { method: 'DELETE' })
      notify('Category deleted.')
      categories.reload()
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : 'The category could not be deleted.',
        'error',
      )
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Categories"
        description="Categories group products in the storefront filter and home page. Each product belongs to one category."
        actions={
          <Button onClick={openCreate}>
            <FiPlus aria-hidden /> New category
          </Button>
        }
      />

      {categories.loading ? (
        <PageSpinner label="Loading categories" />
      ) : categories.error !== null ? (
        <Alert tone="error">{categories.error.message}</Alert>
      ) : (categories.data ?? []).length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create the first category before adding products."
          action={<Button onClick={openCreate}>New category</Button>}
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Category</Th>
              <Th>Slug</Th>
              <Th>Order</Th>
              <Th>Products</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {(categories.data ?? []).map((category) => (
              <tr key={category.id} className="hover:bg-warm-ivory/60">
                <Td>
                  <div className="flex items-center gap-2">
                    {category.imageUrl !== null ? (
                      <img
                        src={category.imageUrl}
                        alt=""
                        className="h-8 w-8 rounded object-cover"
                      />
                    ) : null}
                    <span className="font-medium text-charcoal-ink">{category.name}</span>
                  </div>
                  {category.description !== null ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-stone">
                      {category.description}
                    </p>
                  ) : null}
                </Td>
                <Td className="text-xs text-muted-stone">/{category.slug}</Td>
                <Td>{category.displayOrder}</Td>
                <Td>{category.productCount}</Td>
                <Td>
                  <Badge tone={category.isActive ? 'success' : 'stone'}>
                    {category.isActive ? 'Active' : 'Hidden'}
                  </Badge>
                </Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        openEdit(category)
                      }}
                      className="rounded p-1.5 text-muted-stone hover:text-botanical-olive"
                      aria-label={`Edit ${category.name}`}
                    >
                      <FiEdit2 aria-hidden className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void remove(category)
                      }}
                      className="rounded p-1.5 text-muted-stone hover:text-error"
                      aria-label={`Delete ${category.name}`}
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
        title={editing === null ? 'New category' : `Edit ${editing.name}`}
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
            <Button type="submit" form="category-form" loading={saving}>
              Save category
            </Button>
          </>
        }
      >
        <form
          id="category-form"
          onSubmit={(event) => {
            void save(event)
          }}
          className="space-y-4"
        >
          {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
          <Field label="Name" htmlFor="category-name" required error={error?.fields?.name}>
            <Input
              id="category-name"
              value={form.name}
              required
              onChange={(event) => {
                update('name', event.target.value)
              }}
            />
          </Field>
          <Field label="Slug" htmlFor="category-slug" hint="Leave blank to generate from the name.">
            <Input
              id="category-slug"
              value={form.slug}
              onChange={(event) => {
                update('slug', event.target.value)
              }}
            />
          </Field>
          <Field label="Description" htmlFor="category-description">
            <Textarea
              id="category-description"
              value={form.description}
              maxLength={1000}
              className="min-h-20"
              onChange={(event) => {
                update('description', event.target.value)
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Image URL" htmlFor="category-image">
              <Input
                id="category-image"
                value={form.imageUrl}
                onChange={(event) => {
                  update('imageUrl', event.target.value)
                }}
              />
            </Field>
            <Field label="Image alt text" htmlFor="category-image-alt">
              <Input
                id="category-image-alt"
                value={form.imageAlt}
                onChange={(event) => {
                  update('imageAlt', event.target.value)
                }}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display order" htmlFor="category-order">
              <Input
                id="category-order"
                type="number"
                min="0"
                value={form.displayOrder}
                onChange={(event) => {
                  update('displayOrder', event.target.value)
                }}
              />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => {
                  update('isActive', event.target.checked)
                }}
                className="accent-botanical-olive"
              />
              Visible in storefront
            </label>
          </div>
          <Field label="SEO title" htmlFor="category-seo-title" hint="Up to 70 characters.">
            <Input
              id="category-seo-title"
              value={form.seoTitle}
              maxLength={70}
              onChange={(event) => {
                update('seoTitle', event.target.value)
              }}
            />
          </Field>
          <Field
            label="SEO description"
            htmlFor="category-seo-description"
            hint="Up to 170 characters."
          >
            <Textarea
              id="category-seo-description"
              value={form.seoDescription}
              maxLength={170}
              className="min-h-16"
              onChange={(event) => {
                update('seoDescription', event.target.value)
              }}
            />
          </Field>
        </form>
      </Modal>
    </div>
  )
}
