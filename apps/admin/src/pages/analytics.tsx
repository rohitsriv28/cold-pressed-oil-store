import type {
  CustomerAnalytics,
  GeographyAnalytics,
  ProductAnalytics,
  SalesAnalytics,
} from '@/lib/types'
import { useState } from 'react'
import { Link } from 'react-router'
import { FiDownload } from 'react-icons/fi'
import {
  Alert,
  Button,
  PageHeader,
  PageSpinner,
  Section,
  StatCard,
  Table,
  Td,
  Th,
} from '@/components/ui'
import { useToast } from '@/context/ToastContext'
import { ApiError, downloadSalesCsv } from '@/lib/api'
import { formatBusinessDate, formatNpr, formatNumber } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

function isoDate(offsetDays: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

function toRange(from: string, to: string): string {
  const query = new URLSearchParams()
  query.set('from', new Date(`${from}T00:00:00`).toISOString())
  query.set('to', new Date(`${to}T23:59:59`).toISOString())
  return query.toString()
}

function RevenueChart({ daily }: { daily: SalesAnalytics['daily'] }) {
  const max = Math.max(1, ...daily.map((point) => point.revenueMinor))

  if (daily.length === 0) {
    return <p className="text-sm text-muted-stone">No sales in this range.</p>
  }

  return (
    <div role="img" aria-label="Daily revenue" className="flex h-56 items-end gap-1">
      {daily.map((point) => {
        const height = Math.max(2, Math.round((point.revenueMinor / max) * 100))

        return (
          <div
            key={point.date}
            className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            <div
              className="w-full rounded-t bg-botanical-olive/70 transition group-hover:bg-botanical-olive"
              style={{ height: `${height}%` }}
              title={`${formatBusinessDate(point.date)} · ${formatNpr(point.revenueMinor)} · ${point.orders} orders`}
            />
            <span className="hidden text-[9px] text-muted-stone sm:block">
              {point.date.slice(8)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function AnalyticsPage() {
  const [from, setFrom] = useState(isoDate(-29))
  const [to, setTo] = useState(isoDate(0))
  const range = toRange(from, to)
  const { notify } = useToast()

  const sales = useApi<SalesAnalytics>(`/admin/analytics/sales?${range}`, [range])
  const products = useApi<ProductAnalytics[]>(`/admin/analytics/products?${range}`, [range])
  const geography = useApi<GeographyAnalytics>(`/admin/analytics/geography?${range}`, [range])
  const customers = useApi<CustomerAnalytics>(`/admin/analytics/customers?${range}`, [range])

  usePageMeta('Analytics')

  const totalRevenue = (sales.data?.daily ?? []).reduce((total, day) => total + day.revenueMinor, 0)
  const totalOrders = (sales.data?.daily ?? []).reduce((total, day) => total + day.orders, 0)
  const totalUnits = (sales.data?.daily ?? []).reduce((total, day) => total + day.units, 0)

  return (
    <div>
      <PageHeader
        eyebrow="Insight"
        title="Analytics"
        description="Sales, products, geography and customers for the selected range. Cancelled and returned orders are excluded."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              void downloadSalesCsv(
                new Date(`${from}T00:00:00`).toISOString(),
                new Date(`${to}T23:59:59`).toISOString(),
              ).catch((caught: unknown) => {
                notify(caught instanceof ApiError ? caught.message : 'The export failed.', 'error')
              })
            }}
          >
            <FiDownload aria-hidden /> Export CSV
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-card border border-soft-border bg-white p-4">
        <label className="text-xs font-semibold uppercase tracking-wide text-muted-stone">
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(event) => {
              setFrom(event.target.value)
            }}
            className="mt-1 block rounded-control border border-soft-border px-3 py-2 text-sm text-charcoal-ink"
          />
        </label>
        <label className="text-xs font-semibold uppercase tracking-wide text-muted-stone">
          To
          <input
            type="date"
            value={to}
            min={from}
            max={isoDate(0)}
            onChange={(event) => {
              setTo(event.target.value)
            }}
            className="mt-1 block rounded-control border border-soft-border px-3 py-2 text-sm text-charcoal-ink"
          />
        </label>
        <div className="flex gap-2 pb-0.5">
          <Button
            variant="ghost"
            onClick={() => {
              setFrom(isoDate(-6))
              setTo(isoDate(0))
            }}
          >
            Last 7 days
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setFrom(isoDate(-29))
              setTo(isoDate(0))
            }}
          >
            Last 30 days
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setFrom(isoDate(-89))
              setTo(isoDate(0))
            }}
          >
            Last 90 days
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue"
          value={formatNpr(totalRevenue)}
          hint={`${from} → ${to}`}
          tone="success"
        />
        <StatCard
          label="Orders"
          value={formatNumber(totalOrders)}
          hint={`${formatNumber(totalUnits)} bottles sold`}
        />
        <StatCard
          label="Average order"
          value={formatNpr(totalOrders === 0 ? 0 : Math.round(totalRevenue / totalOrders))}
          hint="Revenue ÷ orders"
        />
        <StatCard
          label="Repeat customers"
          value={customers.data === null ? '—' : `${customers.data.repeatRate}%`}
          hint={
            customers.data === null
              ? undefined
              : `${customers.data.repeatCustomers} of ${customers.data.activeCustomers} active`
          }
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
        <Section
          title="Daily revenue"
          description={`${sales.data?.timeZone ?? 'Asia/Kathmandu'} · NPR`}
        >
          {sales.loading ? (
            <PageSpinner label="Loading sales" />
          ) : sales.error !== null ? (
            <Alert tone="error">{sales.error.message}</Alert>
          ) : (
            <RevenueChart daily={sales.data?.daily ?? []} />
          )}
        </Section>

        <Section
          title="Customer base"
          description="All registered customers, plus activity in this range."
        >
          {customers.loading ? (
            <PageSpinner label="Loading customers" />
          ) : customers.error !== null ? (
            <Alert tone="error">{customers.error.message}</Alert>
          ) : customers.data !== null ? (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-stone">Registered customers</dt>
                <dd>{formatNumber(customers.data.totalCustomers)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Active in range</dt>
                <dd>{formatNumber(customers.data.activeCustomers)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Repeat customers</dt>
                <dd>{formatNumber(customers.data.repeatCustomers)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-stone">Repeat rate</dt>
                <dd>{customers.data.repeatRate}%</dd>
              </div>
            </dl>
          ) : null}

          {customers.data !== null && customers.data.topCustomers.length > 0 ? (
            <div className="mt-4 border-t border-soft-border pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-stone">
                Top customers
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {customers.data.topCustomers.slice(0, 6).map((customer) => (
                  <li key={customer.phone} className="flex items-center justify-between gap-2">
                    <span className="truncate text-charcoal-ink">{customer.name}</span>
                    <span className="shrink-0 font-medium">{formatNpr(customer.revenueMinor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Section title="Top products" description="By revenue in this range.">
          {products.loading ? (
            <PageSpinner label="Loading products" />
          ) : products.error !== null ? (
            <Alert tone="error">{products.error.message}</Alert>
          ) : (products.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-stone">No product sales in this range.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th className="text-right">Units</Th>
                  <Th className="text-right">Orders</Th>
                  <Th className="text-right">Revenue</Th>
                </tr>
              </thead>
              <tbody>
                {(products.data ?? []).slice(0, 10).map((product) => (
                  <tr key={product.productId}>
                    <Td>
                      <Link
                        to={`/products/${product.productId}/edit`}
                        className="font-medium text-botanical-olive hover:underline"
                      >
                        {product.name}
                      </Link>
                    </Td>
                    <Td className="text-right">{product.units}</Td>
                    <Td className="text-right text-muted-stone">{product.orders}</Td>
                    <Td className="text-right font-medium">{formatNpr(product.revenueMinor)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Section>

        <div className="space-y-6">
          <Section title="Revenue by district">
            {geography.loading ? (
              <PageSpinner label="Loading geography" />
            ) : geography.error !== null ? (
              <Alert tone="error">{geography.error.message}</Alert>
            ) : (geography.data?.districts ?? []).length === 0 ? (
              <p className="text-sm text-muted-stone">No deliveries in this range.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {(geography.data?.districts ?? []).slice(0, 8).map((district) => (
                  <li key={district.district} className="flex items-center justify-between gap-2">
                    <span className="truncate text-charcoal-ink">{district.district}</span>
                    <span className="shrink-0 text-xs text-muted-stone">
                      {district.orders} · {formatNpr(district.revenueMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Revenue by delivery zone">
            {geography.loading ? (
              <PageSpinner label="Loading zones" />
            ) : (geography.data?.zones ?? []).length === 0 ? (
              <p className="text-sm text-muted-stone">No zone data yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {(geography.data?.zones ?? []).map((zone) => (
                  <li key={zone.zone} className="flex items-center justify-between gap-2">
                    <span className="truncate text-charcoal-ink">{zone.zone}</span>
                    <span className="shrink-0 text-xs text-muted-stone">
                      {zone.orders} · {formatNpr(zone.revenueMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </div>
  )
}
