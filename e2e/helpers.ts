import type { APIRequestContext, Page } from '@playwright/test'
import { expect } from '@playwright/test'

/** The API is started by Playwright, so these defaults match playwright.config.ts. */
export const API_URL = process.env.E2E_API_URL ?? 'http://127.0.0.1:4000/api/v1'
export const STOREFRONT_URL = process.env.E2E_STOREFRONT_URL ?? 'http://localhost:5173'
export const OWNER_PHONE = process.env.E2E_OWNER_PHONE ?? '9800000001'
export const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD ?? 'Swarika-Owner-2026!'

/** A customer account the account-flow test can reuse between runs. */
export const TEST_CUSTOMER = {
  fullName: 'E2E Customer',
  phone: process.env.E2E_CUSTOMER_PHONE ?? '9899000001',
  password: 'E2E-Customer-2026!',
} as const

export interface AddressInput {
  readonly fullName: string
  readonly phone: string
  readonly district?: string
  readonly city?: string
  readonly area?: string
  readonly street?: string
}

export interface CreatedOrder {
  readonly id: string
  readonly orderNumber: string
  readonly phone: string
  readonly totalMinor: number
}

export interface ApiEnvelope<T> {
  readonly success: boolean
  readonly data: T
}

export function uniquePhone(): string {
  const suffix = `${Math.floor(Math.random() * 100_000_000)}`.padStart(8, '0')
  return `98${suffix}`
}

export function uniqueName(prefix = 'E2E Buyer'): string {
  return `${prefix} ${Math.floor(Math.random() * 10_000)}`
}

async function readData<T>(response: Awaited<ReturnType<APIRequestContext['post']>>): Promise<T> {
  if (!response.ok()) {
    throw new Error(`API request failed (${response.status()}): ${await response.text()}`)
  }

  const body = (await response.json()) as ApiEnvelope<T>
  return body.data
}

/** Picks the cheapest active variant from the seeded catalogue. */
async function firstVariantId(request: APIRequestContext): Promise<string> {
  const listing = await readData<Array<{ variants: Array<{ id: string; inStock: boolean }> }>>(
    await request.get(`${API_URL}/products?limit=1`),
  )

  const variant = listing[0]?.variants.find((entry) => entry.inStock)
  expect(variant?.id, 'the seed script must create a purchasable product').toBeTruthy()

  return variant?.id ?? ''
}

export async function createGuestOrder(
  request: APIRequestContext,
  address: AddressInput,
): Promise<CreatedOrder> {
  const variantId = await firstVariantId(request)

  const payload = await readData<{ order: CreatedOrder & { totals: { totalMinor: number } } }>(
    await request.post(`${API_URL}/orders`, {
      data: {
        items: [{ variantId, quantity: 1 }],
        address: {
          fullName: address.fullName,
          phone: address.phone,
          province: 'Bagmati',
          district: address.district ?? 'Kathmandu',
          city: address.city ?? 'Kathmandu',
          area: address.area ?? 'Baneshwor',
          street: address.street ?? 'E2E Street 12',
        },
        customerNote: 'Created by the automated end-to-end suite.',
      },
      headers: { 'Idempotency-Key': `e2e-${Date.now()}-${Math.floor(Math.random() * 1000)}` },
    }),
  )

  return {
    id: payload.order.id,
    orderNumber: payload.order.orderNumber,
    phone: address.phone,
    totalMinor: payload.order.totals.totalMinor,
  }
}

export async function ownerToken(request: APIRequestContext): Promise<string> {
  const data = await readData<{ accessToken: string }>(
    await request.post(`${API_URL}/auth/login`, {
      data: { phone: OWNER_PHONE, password: OWNER_PASSWORD },
    }),
  )

  return data.accessToken
}

/**
 * Cancels an order as the owner. Used to release reserved stock after a test so
 * repeated runs do not drain the seeded catalogue.
 */
export async function cancelOrder(
  request: APIRequestContext,
  order: Pick<CreatedOrder, 'id'>,
): Promise<void> {
  const token = await ownerToken(request)
  const response = await request.patch(`${API_URL}/admin/orders/${order.id}/status`, {
    data: { status: 'CANCELLED', reason: 'Automated end-to-end test cleanup.' },
    headers: { Authorization: `Bearer ${token}` },
  })

  // A cancelled order is already in the desired state; ignore that conflict.
  if (!response.ok() && response.status() !== 409) {
    throw new Error(`Cleanup failed (${response.status()}): ${await response.text()}`)
  }
}

export async function lookupOrder(
  request: APIRequestContext,
  orderNumber: string,
  phone: string,
): Promise<CreatedOrder> {
  const payload = await readData<{
    order: { id: string; orderNumber: string; totals: { totalMinor: number } }
  }>(
    await request.post(`${API_URL}/orders/lookup`, {
      data: { orderNumber, phone },
    }),
  )

  return {
    id: payload.order.id,
    orderNumber: payload.order.orderNumber,
    phone,
    totalMinor: payload.order.totals.totalMinor,
  }
}

/** Signs in to the admin panel through the UI. */
export async function loginAsOwner(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Mobile number').fill(OWNER_PHONE)
  await page.getByLabel('Password').fill(OWNER_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today at the store' })).toBeVisible()
}
