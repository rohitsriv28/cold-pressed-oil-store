import type { InventoryMovement, InventoryResponse } from '@/lib/types'
import { useState } from 'react'
import { Link } from 'react-router'
import { FiSearch, FiSliders } from 'react-icons/fi'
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
  Pagination,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, jsonBody, request } from '@/lib/api'
import { formatBusinessDateTime } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

type AdjustType = 'STOCK_RECEIVED' | 'STOCK_ADJUSTED' | 'WASTE'

interface AdjustTarget {
  productId: string
  productName: string
  variantId: string
  sku: string
  label: string
  available: number
  reserved: number
}

export function InventoryPage() {
  const [search, setSearch] = useState('')
  const [querySearch, setQuerySearch] = useState('')
  const [lowStock, setLowStock] = useState(false)
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<AdjustTarget | null>(null)

  const query = new URLSearchParams({ page: String(page), limit: '20' })
  if (querySearch.length > 0) query.set('search', querySearch)
  if (lowStock) query.set('lowStock', 'true')

  const inventory = useApi<InventoryResponse>(`/admin/inventory?${query.toString()}`)
  const totalPages = inventory.meta?.pagination?.totalPages ?? 1

  usePageMeta('Inventory')

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Inventory"
        description="Physical stock, reserved stock and manual adjustments. Every change is logged for audit."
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
          <span className="sr-only">Search inventory</span>
          <FiSearch
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-stone"
          />
          <Input
            value={search}
            className="pl-9"
            placeholder="Search product or SKU"
            onChange={(event) => {
              setSearch(event.target.value)
            }}
          />
        </label>
        <label className="flex items-center gap-2 rounded-control border border-soft-border bg-white px-3 text-sm">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(event) => {
              setLowStock(event.target.checked)
              setPage(1)
            }}
            className="accent-botanical-olive"
          />
          Low stock only
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {inventory.loading ? (
        <PageSpinner label="Loading stock" />
      ) : inventory.error !== null ? (
        <Alert tone="error">{inventory.error.message}</Alert>
      ) : (inventory.data?.items ?? []).length === 0 ? (
        <EmptyState
          title={lowStock ? 'Nothing is low on stock' : 'No inventory records'}
          description={
            lowStock
              ? 'Every active variant is above the threshold.'
              : 'Add products to see their stock here.'
          }
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-stone">
            Low-stock threshold: {inventory.data?.lowStockThreshold ?? 0} available bottles.
          </p>
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>SKU</Th>
                <Th className="text-right">On hand</Th>
                <Th className="text-right">Reserved</Th>
                <Th className="text-right">Available</Th>
                <Th>Updated</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {(inventory.data?.items ?? []).map((row) => (
                <tr
                  key={row.variantId}
                  className={row.lowStock ? 'bg-harvest-amber/5' : 'hover:bg-warm-ivory/60'}
                >
                  <Td>
                    <Link
                      to={`/products/${row.productId}/edit`}
                      className="font-medium text-charcoal-ink hover:text-botanical-olive"
                    >
                      {row.productName}
                    </Link>
                    <p className="text-xs text-muted-stone">{row.label}</p>
                  </Td>
                  <Td className="text-xs text-muted-stone">{row.sku}</Td>
                  <Td className="text-right">{row.onHand}</Td>
                  <Td className="text-right text-muted-stone">{row.reserved}</Td>
                  <Td className="text-right">
                    <Badge tone={row.available <= 0 ? 'error' : row.lowStock ? 'amber' : 'success'}>
                      {row.available}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-muted-stone">
                    {formatBusinessDateTime(row.updatedAt)}
                  </Td>
                  <Td className="text-right">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setTarget({
                          productId: row.productId,
                          productName: row.productName,
                          variantId: row.variantId,
                          sku: row.sku,
                          label: row.label,
                          available: row.available,
                          reserved: row.reserved,
                        })
                      }}
                    >
                      <FiSliders aria-hidden /> Adjust
                    </Button>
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
        <AdjustModal
          target={target}
          onClose={() => {
            setTarget(null)
          }}
          onDone={() => {
            setTarget(null)
            inventory.reload()
          }}
        />
      ) : null}
    </div>
  )
}

function AdjustModal({
  target,
  onClose,
  onDone,
}: {
  target: AdjustTarget
  onClose: () => void
  onDone: () => void
}) {
  const { notify } = useToast()
  const [type, setType] = useState<AdjustType>('STOCK_RECEIVED')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const movements = useApi<InventoryMovement[]>(
    `/admin/inventory/${target.productId}/${target.variantId}/movements`,
  )

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      await request(
        `/admin/inventory/${target.productId}/${target.variantId}/adjust`,
        jsonBody({
          type,
          quantity: Number(quantity),
          ...(reason.trim().length === 0 ? {} : { reason: reason.trim() }),
        }),
      )
      notify('Stock updated.')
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
      wide
      title={`Adjust ${target.productName}`}
      description={`${target.label} · ${target.sku} · ${target.available} available, ${target.reserved} reserved`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" form="adjust-form" loading={saving}>
            Save adjustment
          </Button>
        </>
      }
    >
      <form
        id="adjust-form"
        onSubmit={(event) => {
          void submit(event)
        }}
        className="space-y-4"
      >
        {error !== null ? <Alert tone="error">{error.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Movement type" htmlFor="adjust-type" required>
            <Select
              id="adjust-type"
              value={type}
              onChange={(event) => {
                setType(event.target.value as AdjustType)
              }}
            >
              <option value="STOCK_RECEIVED">Stock received</option>
              <option value="STOCK_ADJUSTED">Manual adjustment (signed)</option>
              <option value="WASTE">Waste / damage</option>
            </Select>
          </Field>
          <Field
            label="Quantity"
            htmlFor="adjust-quantity"
            required
            hint={
              type === 'STOCK_ADJUSTED'
                ? 'Use a negative number to reduce stock.'
                : 'Positive number.'
            }
            error={error?.fields?.quantity}
          >
            <Input
              id="adjust-quantity"
              type="number"
              value={quantity}
              required
              onChange={(event) => {
                setQuantity(event.target.value)
              }}
            />
          </Field>
        </div>
        <Field label="Reason" htmlFor="adjust-reason" hint="Shown in the movement log.">
          <Textarea
            id="adjust-reason"
            value={reason}
            maxLength={300}
            className="min-h-16"
            placeholder="Supplier delivery, damaged bottle, stock count correction…"
            onChange={(event) => {
              setReason(event.target.value)
            }}
          />
        </Field>
        <p className="text-xs leading-relaxed text-muted-stone">
          Received adds to physical stock, waste subtracts, and manual adjustment applies the signed
          number you enter. Stock cannot be reduced below the reserved quantity.
        </p>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-stone">
            Recent movements
          </h3>
          {movements.loading ? (
            <PageSpinner label="Loading movements" />
          ) : (movements.data ?? []).length === 0 ? (
            <p className="mt-2 text-xs text-muted-stone">
              No movements recorded for this variant yet.
            </p>
          ) : (
            <ul className="mt-2 max-h-52 divide-y divide-soft-border overflow-y-auto rounded-control border border-soft-border text-xs">
              {(movements.data ?? []).map((movement) => (
                <li key={movement.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <p className="font-medium text-charcoal-ink">
                      {movement.type.replaceAll('_', ' ').toLowerCase()}
                    </p>
                    <p className="text-muted-stone">
                      {movement.reason ?? 'No reason'} ·{' '}
                      {formatBusinessDateTime(movement.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={movement.quantity >= 0 ? 'text-success' : 'text-error'}>
                      {movement.quantity >= 0 ? '+' : ''}
                      {movement.quantity}
                    </p>
                    <p className="text-muted-stone">{movement.onHandAfter} on hand</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>
    </Modal>
  )
}
