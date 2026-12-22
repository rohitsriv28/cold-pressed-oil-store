import { existsSync } from 'node:fs'
import type { Fixtures } from './helpers/fixtures.ts'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { ProductModel } from '../src/models/catalog.ts'
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './helpers/database.ts'
import {
  checkoutPayload,
  createFixtures,
  CUSTOMER_PASSWORD,
  CUSTOMER_PHONE,
} from './helpers/fixtures.ts'
import { createTestConfig } from './helpers/test-config.ts'

const app = createApp({ config: createTestConfig() })

let fixtures: Fixtures

beforeAll(async () => {
  await startTestDatabase()
}, 180_000)

afterAll(async () => {
  await stopTestDatabase()
})

beforeEach(async () => {
  await clearTestDatabase()
  fixtures = await createFixtures()
})

async function ownerToken(): Promise<string> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ phone: '9800000011', password: 'owner-password-123' })

  expect(response.status).toBe(200)

  return response.body.data.accessToken as string
}

async function placeOrder(
  overrides: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): Promise<{ id: string; orderNumber: string; reserved: number }> {
  const payload = { ...checkoutPayload(fixtures.variantId), ...overrides }
  const response = await request(app).post('/api/v1/orders').set(headers).send(payload)

  expect(response.status).toBe(201)

  return {
    id: response.body.data.order.id as string,
    orderNumber: response.body.data.order.orderNumber as string,
    reserved: response.body.data.order.totals.totalMinor as number,
  }
}

describe('authentication', () => {
  it('registers a customer, returns tokens and rotates the refresh cookie', async () => {
    const agent = request.agent(app)
    const register = await agent.post('/api/v1/auth/register').send({
      phone: '9812345678',
      password: CUSTOMER_PASSWORD,
      fullName: 'Sita Sharma',
    })

    expect(register.status).toBe(201)
    expect(register.body.data.user.phone).toBe(CUSTOMER_PHONE)
    expect(register.body.data.user.role).toBe('CUSTOMER')
    expect(register.body.data.accessToken).toBeTypeOf('string')

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${register.body.data.accessToken}`)

    expect(me.status).toBe(200)
    expect(me.body.data.user.fullName).toBe('Sita Sharma')

    const refresh = await agent.post('/api/v1/auth/refresh')
    expect(refresh.status).toBe(200)
    expect(refresh.body.data.accessToken).not.toBe(register.body.data.accessToken)

    const logout = await agent.post('/api/v1/auth/logout')
    expect(logout.status).toBe(200)

    const replay = await agent.post('/api/v1/auth/refresh')
    expect(replay.status).toBe(401)
  })

  it('rejects duplicate registration and wrong passwords', async () => {
    await request(app).post('/api/v1/auth/register').send({
      phone: CUSTOMER_PHONE,
      password: CUSTOMER_PASSWORD,
      fullName: 'Sita Sharma',
    })

    const duplicate = await request(app).post('/api/v1/auth/register').send({
      phone: CUSTOMER_PHONE,
      password: CUSTOMER_PASSWORD,
      fullName: 'Sita Sharma',
    })

    expect(duplicate.status).toBe(409)

    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ phone: CUSTOMER_PHONE, password: 'not-the-password' })

    expect(wrong.status).toBe(401)
  })
})

describe('checkout and inventory', () => {
  it('places a guest COD order, reserves stock and replays idempotent requests', async () => {
    const response = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'checkout-1')
      .send(checkoutPayload(fixtures.variantId))

    expect(response.status).toBe(201)
    expect(response.body.data.order.orderNumber).toMatch(/^SW-\d{8}-\d{4}$/)
    expect(response.body.data.order.deliveryZoneName).toBe('Madhesh')
    expect(response.body.data.order.totals).toEqual({
      subtotalMinor: 90_000,
      discountMinor: 0,
      deliveryFeeMinor: 15_000,
      totalMinor: 105_000,
    })

    const product = await ProductModel.findById(fixtures.productId).lean()
    const variant = product?.variants.find((entry) => entry._id.toString() === fixtures.variantId)

    expect(variant?.reserved).toBe(2)
    expect(variant?.onHand).toBe(10)

    const replay = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'checkout-1')
      .send(checkoutPayload(fixtures.variantId))

    expect(replay.status).toBe(201)
    expect(replay.body.data.order.orderNumber).toBe(response.body.data.order.orderNumber)

    const conflicting = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'checkout-1')
      .send(checkoutPayload(fixtures.variantId, 1))

    expect(conflicting.status).toBe(409)
    expect(conflicting.body.error.code).toBe('IDEMPOTENCY_CONFLICT')
  })

  it('gives free delivery within Birgunj municipality and keeps the district fee elsewhere', async () => {
    const base = checkoutPayload(fixtures.variantId, 1)
    const baseAddress = base.address as Record<string, unknown>

    for (const city of ['Birgunj', '  birgunj   metropolitan city  ']) {
      const response = await request(app)
        .post('/api/v1/orders')
        .send({ ...base, address: { ...baseAddress, city } })

      expect(response.status).toBe(201)
      expect(response.body.data.order.deliveryZoneName).toBe('Birgunj Metropolitan City')
      expect(response.body.data.order.totals.deliveryFeeMinor).toBe(0)
      expect(response.body.data.order.totals.totalMinor).toBe(45_000)
    }

    const elsewhere = await request(app)
      .post('/api/v1/orders')
      .send({ ...base, address: { ...baseAddress, city: 'Parsagadhi' } })

    expect(elsewhere.status).toBe(201)
    expect(elsewhere.body.data.order.deliveryZoneName).toBe('Madhesh')
    expect(elsewhere.body.data.order.totals.deliveryFeeMinor).toBe(15_000)
    expect(elsewhere.body.data.order.totals.totalMinor).toBe(60_000)

    const zones = await request(app).get('/api/v1/delivery/zones')
    expect(zones.status).toBe(200)

    const birgunj = (zones.body.data as Array<{ name: string; cities: string[] }>).find(
      (zone) => zone.name === 'Birgunj Metropolitan City',
    )
    expect(birgunj?.cities).toContain('Birgunj Municipality')
  })

  it('lets the owner create and update a city-targeted delivery zone', async () => {
    const token = await ownerToken()
    const name = `Lalitpur City ${Date.now()}`
    const created = await request(app)
      .post('/api/v1/admin/delivery-zones')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name,
        districts: ['Lalitpur'],
        cities: ['Lalitpur', 'Lalitpur Metropolitan City'],
        feeMinor: 5_000,
        freeDeliveryThresholdMinor: 200_000,
        estimatedDays: '1-2',
      })

    expect(created.status).toBe(201)
    const id = created.body.data.id as string

    const updated = await request(app)
      .patch(`/api/v1/admin/delivery-zones/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name,
        districts: ['Lalitpur'],
        cities: ['Lalitpur', 'Patan'],
        feeMinor: 0,
        freeDeliveryThresholdMinor: null,
        estimatedDays: '1-2',
        codEnabled: true,
        isActive: true,
      })

    expect(updated.status).toBe(200)

    const zones = await request(app)
      .get('/api/v1/admin/delivery-zones')
      .set('Authorization', `Bearer ${token}`)
    const zone = (zones.body.data as Array<Record<string, unknown>>).find(
      (entry) => entry.id === id,
    )

    expect(zone?.cities).toEqual(['Lalitpur', 'Patan'])
    expect(zone?.feeMinor).toBe(0)
    expect(zone?.freeDeliveryThresholdMinor).toBeNull()
  })

  it('rejects orders outside a delivery zone and above the COD limit', async () => {
    const outside = await request(app)
      .post('/api/v1/orders')
      .send({
        ...checkoutPayload(fixtures.variantId),
        address: {
          ...(checkoutPayload(fixtures.variantId).address as object),
          district: 'Mustang',
        },
      })

    expect(outside.status).toBe(400)
    expect(outside.body.error.code).toBe('NOT_SERVICEABLE')

    const overLimit = await request(app)
      .post('/api/v1/orders')
      .send(checkoutPayload(fixtures.variantId, 6))

    expect(overLimit.status).toBe(400)
    expect(overLimit.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('applies a promo code and enforces its minimum', async () => {
    const discounted = await request(app)
      .post('/api/v1/orders')
      .send({ ...checkoutPayload(fixtures.variantId, 3), promoCode: 'test10' })

    expect(discounted.status).toBe(201)
    expect(discounted.body.data.order.totals.discountMinor).toBe(13_500)
    expect(discounted.body.data.order.totals.totalMinor).toBe(136_500)

    const belowMinimum = await request(app)
      .post('/api/v1/orders')
      .send({ ...checkoutPayload(fixtures.variantId, 1), promoCode: 'TEST10' })

    expect(belowMinimum.status).toBe(400)
  })

  it('lets a guest track an order with the matching phone only', async () => {
    const { orderNumber } = await placeOrder()

    const ok = await request(app)
      .post('/api/v1/orders/lookup')
      .send({ orderNumber, phone: '9812345678' })

    expect(ok.status).toBe(200)
    expect(ok.body.data.order.orderNumber).toBe(orderNumber)

    const denied = await request(app)
      .post('/api/v1/orders/lookup')
      .send({ orderNumber, phone: '9800000099' })

    expect(denied.status).toBe(404)
  })
})

describe('order lifecycle', () => {
  it('moves an order through shipping, delivery and COD collection', async () => {
    const token = await ownerToken()
    const { id, orderNumber } = await placeOrder()

    for (const status of ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED']) {
      const response = await request(app)
        .patch(`/api/v1/admin/orders/${id}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status })

      expect(response.status).toBe(200)
    }

    const product = await ProductModel.findById(fixtures.productId).lean()
    const variant = product?.variants.find((entry) => entry._id.toString() === fixtures.variantId)

    expect(variant?.onHand).toBe(8)
    expect(variant?.reserved).toBe(0)

    const delivered = await request(app)
      .patch(`/api/v1/admin/orders/${id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'DELIVERED' })

    expect(delivered.status).toBe(200)

    const payment = await request(app)
      .post(`/api/v1/admin/orders/${id}/payment`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amountMinor: 105_000 })

    expect(payment.status).toBe(200)
    expect(payment.body.data.order.paymentStatus).toBe('COLLECTED')

    const invoice = await request(app)
      .get(`/api/v1/admin/orders/${id}/invoice`)
      .set('Authorization', `Bearer ${token}`)

    expect(invoice.status).toBe(200)
    expect(invoice.headers['content-type']).toContain('application/pdf')

    expect(existsSync(`storage/test-invoices/${orderNumber}.pdf`)).toBe(true)
  })

  it('releases reserved stock when an order is cancelled', async () => {
    const { id } = await placeOrder()
    const token = await ownerToken()

    const cancelled = await request(app)
      .patch(`/api/v1/admin/orders/${id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'CANCELLED', note: 'Customer changed their mind' })

    expect(cancelled.status).toBe(200)

    const product = await ProductModel.findById(fixtures.productId).lean()
    const variant = product?.variants.find((entry) => entry._id.toString() === fixtures.variantId)

    expect(variant?.reserved).toBe(0)
    expect(variant?.onHand).toBe(10)
  })

  it('rejects invalid status transitions', async () => {
    const { id } = await placeOrder()
    const token = await ownerToken()

    const invalid = await request(app)
      .patch(`/api/v1/admin/orders/${id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'DELIVERED' })

    expect(invalid.status).toBe(400)
  })
})

describe('admin catalogue contract', () => {
  it('publishes admin catalogue and inventory changes through the storefront API', async () => {
    const token = await ownerToken()
    const name = `E2E Sesame Oil ${Date.now()}`

    const created = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name,
        shortDescription: 'Small-batch sesame oil for the contract test.',
        description:
          'A full description long enough to satisfy the admin product validation rules.',
        categoryId: fixtures.categoryId,
        images: [{ url: 'https://example.test/sesame.jpg', alt: 'Sesame seeds' }],
        variants: [
          { sku: `E2E-${Date.now()}`, label: '500 ml', sizeMl: 500, priceMinor: 55_000, onHand: 4 },
        ],
      })

    expect(created.status).toBe(201)

    const productId = created.body.data.id as string
    const slug = created.body.data.slug as string
    const variantId = created.body.data.variants[0].id as string

    const listed = await request(app).get(`/api/v1/products?search=${encodeURIComponent(name)}`)
    expect(listed.status).toBe(200)
    expect(listed.body.data).toHaveLength(1)
    expect(listed.body.data[0].priceFromMinor).toBe(55_000)
    expect(listed.body.data[0].availableStock).toBe(4)
    expect(listed.body.data[0].inStock).toBe(true)

    const repriced = await request(app)
      .patch(`/api/v1/admin/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        variants: [
          {
            id: variantId,
            sku: created.body.data.variants[0].sku,
            label: '500 ml',
            sizeMl: 500,
            priceMinor: 60_000,
          },
        ],
      })

    expect(repriced.status).toBe(200)

    const detail = await request(app).get(`/api/v1/products/${slug}`)
    expect(detail.status).toBe(200)
    expect(detail.body.data.product.priceFromMinor).toBe(60_000)

    const soldOut = await request(app)
      .post(`/api/v1/admin/inventory/${productId}/${variantId}/adjust`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'STOCK_ADJUSTED', quantity: -4, reason: 'Contract test sell-out' })

    expect(soldOut.status).toBe(200)

    const empty = await request(app).get(`/api/v1/products/${slug}`)
    expect(empty.status).toBe(200)
    expect(empty.body.data.product.availableStock).toBe(0)
    expect(empty.body.data.product.inStock).toBe(false)

    const restocked = await request(app)
      .post(`/api/v1/admin/inventory/${productId}/${variantId}/adjust`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'STOCK_RECEIVED', quantity: 3 })

    expect(restocked.status).toBe(200)

    const archived = await request(app)
      .delete(`/api/v1/admin/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(archived.status).toBe(200)

    const hidden = await request(app).get(`/api/v1/products/${slug}`)
    expect(hidden.status).toBe(404)
  })
})

describe('reviews', () => {
  it('only allows verified purchasers to review, then moderates', async () => {
    const customer = request.agent(app)
    await customer.post('/api/v1/auth/register').send({
      phone: CUSTOMER_PHONE,
      password: CUSTOMER_PASSWORD,
      fullName: 'Sita Sharma',
    })
    const login = await customer
      .post('/api/v1/auth/login')
      .send({ phone: CUSTOMER_PHONE, password: CUSTOMER_PASSWORD })
    const token = login.body.data.accessToken as string

    const before = await request(app)
      .post('/api/v1/products/groundnut-oil/reviews')
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 5, body: 'Wonderful oil for everyday cooking.' })

    expect(before.status).toBe(403)

    const payload = {
      ...checkoutPayload(fixtures.variantId),
      address: {
        ...(checkoutPayload(fixtures.variantId).address as object),
        phone: CUSTOMER_PHONE,
      },
    }
    const order = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)

    expect(order.status).toBe(201)

    const owner = await ownerToken()
    const orderId = order.body.data.order.id as string

    for (const status of ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED']) {
      await request(app)
        .patch(`/api/v1/admin/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${owner}`)
        .send({ status })
    }

    const submit = await request(app)
      .post('/api/v1/products/groundnut-oil/reviews')
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 5, title: 'Daily favourite', body: 'Wonderful oil for everyday cooking.' })

    expect(submit.status).toBe(201)

    const pending = await request(app)
      .get('/api/v1/admin/reviews?status=PENDING')
      .set('Authorization', `Bearer ${owner}`)

    expect(pending.status).toBe(200)
    expect(pending.body.data).toHaveLength(1)

    const approve = await request(app)
      .patch(`/api/v1/admin/reviews/${pending.body.data[0].id}`)
      .set('Authorization', `Bearer ${owner}`)
      .send({ status: 'APPROVED' })

    expect(approve.status).toBe(200)

    const publicReviews = await request(app).get('/api/v1/products/groundnut-oil/reviews')
    expect(publicReviews.status).toBe(200)
    expect(publicReviews.body.data).toHaveLength(1)
    expect(publicReviews.body.data[0].rating).toBe(5)

    const product = await ProductModel.findById(fixtures.productId).lean()
    expect(product?.ratingAverage).toBe(5)
    expect(product?.ratingCount).toBe(1)
  })
})

describe('admin authorization', () => {
  it('blocks customers from admin endpoints', async () => {
    const register = await request(app).post('/api/v1/auth/register').send({
      phone: CUSTOMER_PHONE,
      password: CUSTOMER_PASSWORD,
      fullName: 'Sita Sharma',
    })
    const token = register.body.data.accessToken as string

    const response = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('FORBIDDEN')
  })
})
