import type { InventoryResponse, OrderListResponse, Overview, SalesAnalytics } from '@/lib/types'
import { Link } from 'react-router'
import { FiArrowRight, FiClipboard, FiPackage, FiStar } from 'react-icons/fi'
import {
  Alert,
  Badge,
  buttonStyles,
  PageHeader,
  PageSpinner,
  Section,
  StatCard,
  Table,
  Td,
  Th,
} from '@/components/ui'
import { formatBusinessDate, formatNpr, formatNumber, orderStatusLabel } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

function RevenueChart({ daily }: { daily: SalesAnalytics['daily'] }) {
  const points = daily.slice(-14)
  const max = Math.max(1, ...points.map((point) => point.revenueMinor))

  if (points.length === 0) {
    return <p className="text-sm text-muted-stone">No sales in this range yet.</p>
  }

  return (
    <div
      role="img"
      aria-label="Daily revenue for the last fourteen days"
      className="flex h-44 items-end gap-1.5"
    >
      {points.map((point) => {
        const height = Math.max(2, Math.round((point.revenueMinor / max) * 100))

        return (
          <div
            key={point.date}
            className="group flex flex-1 flex-col items-center justify-end gap-1"
          >
            <div
              className="w-full rounded-t bg-botanical-olive/70 transition group-hover:bg-botanical-olive"
              style={{ height: `${height}%` }}
              title={`${formatBusinessDate(point.date)}: ${formatNpr(point.revenueMinor)}`}
            />
            <span className="text-[9px] text-muted-stone">{point.date.slice(8)}</span>
          </div>
        )
      })}
    </div>
  )
}

export function DashboardPage() {
  const overview = useApi<Overview>('/admin/analytics/overview')
  const sales = useApi<SalesAnalytics>('/admin/analytics/sales')
  const orders = useApi<OrderListResponse>('/admin/orders?limit=6')
  const lowStock = useApi<InventoryResponse>('/admin/inventory?lowStock=true&limit=6')

  usePageMeta('Dashboard')

  if (overview.loading) {
    return <PageSpinner label="Loading dashboard" />
  }

  if (overview.error !== null || overview.data === null) {
    return (
      <Alert tone="error">{overview.error?.message ?? 'The dashboard could not be loaded.'}</Alert>
    )
  }

  const data = overview.data

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Today at the store"
        description="Cash-on-delivery operations for Swarika. Everything here is live from the same database the storefront uses."
        actions={
          <>
            <Link to="/orders?status=PLACED" className={buttonStyles('secondary')}>
              Open orders
            </Link>
            <Link to="/products/new" className={buttonStyles('primary')}>
              Add product
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Orders today"
          value={formatNumber(data.today.orders)}
          hint={formatNpr(data.today.revenueMinor)}
        />
        <StatCard
          label="Revenue · 30 days"
          value={formatNpr(data.last30Days.revenueMinor)}
          hint={`${formatNumber(data.last30Days.orders)} orders · avg ${formatNpr(data.last30Days.averageOrderMinor)}`}
          tone="success"
        />
        <StatCard
          label="Needs action"
          value={formatNumber(data.pendingOrders)}
          hint="Orders not yet shipped or closed"
          tone={data.pendingOrders > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Low stock"
          value={formatNumber(data.lowStockProducts)}
          hint={`At or below ${data.lowStockThreshold} bottles available`}
          tone={data.lowStockProducts > 0 ? 'warning' : 'default'}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Link
          to="/reviews"
          className="rounded-card border border-soft-border bg-white p-4 transition hover:border-botanical-olive/40"
        >
          <span className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-stone">
            <FiStar aria-hidden /> Reviews waiting
          </span>
          <span className="mt-1.5 flex items-end justify-between">
            <span className="font-display text-2xl text-deep-forest">
              {formatNumber(data.pendingReviews)}
            </span>
            <FiArrowRight aria-hidden className="text-botanical-olive" />
          </span>
        </Link>
        <Link
          to="/customers"
          className="rounded-card border border-soft-border bg-white p-4 transition hover:border-botanical-olive/40"
        >
          <span className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-stone">
            <FiPackage aria-hidden /> New customers · 30 days
          </span>
          <span className="mt-1.5 flex items-end justify-between">
            <span className="font-display text-2xl text-deep-forest">
              {formatNumber(data.newCustomers)}
            </span>
            <FiArrowRight aria-hidden className="text-botanical-olive" />
          </span>
        </Link>
        <Link
          to="/inventory"
          className="rounded-card border border-soft-border bg-white p-4 transition hover:border-botanical-olive/40"
        >
          <span className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-stone">
            <FiClipboard aria-hidden /> Inventory
          </span>
          <span className="mt-1.5 flex items-end justify-between">
            <span className="text-sm text-charcoal-ink">Adjust stock and log waste</span>
            <FiArrowRight aria-hidden className="text-botanical-olive" />
          </span>
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Section
          title="Revenue · last 14 days"
          description="Totals exclude cancelled and returned orders."
          actions={
            <Link
              to="/analytics"
              className="text-xs text-botanical-olive underline underline-offset-2"
            >
              Full analytics
            </Link>
          }
        >
          {sales.loading ? (
            <PageSpinner label="Loading chart" />
          ) : sales.data !== null ? (
            <RevenueChart daily={sales.data.daily} />
          ) : (
            <p className="text-sm text-muted-stone">Sales data unavailable.</p>
          )}
        </Section>

        <Section
          title="Low stock"
          description="Variants at or below threshold."
          actions={
            <Link
              to="/inventory"
              className="text-xs text-botanical-olive underline underline-offset-2"
            >
              All stock
            </Link>
          }
        >
          {lowStock.loading ? (
            <PageSpinner label="Loading stock" />
          ) : (lowStock.data?.items ?? []).length === 0 ? (
            <p className="text-sm text-muted-stone">
              Nothing is below the threshold. Well stocked.
            </p>
          ) : (
            <ul className="divide-y divide-soft-border text-sm">
              {(lowStock.data?.items ?? []).map((row) => (
                <li key={row.variantId} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <p className="font-medium text-charcoal-ink">{row.productName}</p>
                    <p className="text-xs text-muted-stone">
                      {row.label} · {row.sku}
                    </p>
                  </div>
                  <Badge tone={row.available <= 0 ? 'error' : 'amber'}>
                    {row.available} available
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="mt-6">
        <Section
          title="Latest orders"
          actions={
            <Link
              to="/orders"
              className="text-xs text-botanical-olive underline underline-offset-2"
            >
              All orders
            </Link>
          }
        >
          {orders.loading ? (
            <PageSpinner label="Loading orders" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Customer</Th>
                  <Th>Placed</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {(orders.data?.items ?? []).map((order) => (
                  <tr key={order.id} className="hover:bg-warm-ivory/60">
                    <Td>
                      <Link
                        to={`/orders/${order.id}`}
                        className="font-medium text-botanical-olive hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </Td>
                    <Td>
                      <p>{order.customer.fullName}</p>
                      <p className="text-xs text-muted-stone">{order.customer.phone}</p>
                    </Td>
                    <Td className="text-xs text-muted-stone">
                      {formatBusinessDate(order.createdAt)}
                    </Td>
                    <Td>
                      <Badge tone="stone">{orderStatusLabel(order.status)}</Badge>
                    </Td>
                    <Td className="text-right font-medium">{formatNpr(order.totals.totalMinor)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Section>
      </div>
    </div>
  )
}
