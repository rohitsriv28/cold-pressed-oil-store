import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './helpers/database.ts'
import { createFixtures, OWNER_PASSWORD } from './helpers/fixtures.ts'
import { createTestConfig } from './helpers/test-config.ts'

const config = createTestConfig()
const app = createApp({ config })

/** A 1×1 transparent PNG. */
const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

beforeAll(async () => {
  await startTestDatabase()
}, 180_000)

afterAll(async () => {
  await stopTestDatabase()
  await rm(resolve(config.uploadDir), { recursive: true, force: true })
})

beforeEach(async () => {
  await clearTestDatabase()
  await createFixtures()
})

async function ownerToken(): Promise<string> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ phone: '9800000011', password: OWNER_PASSWORD })

  expect(response.status).toBe(200)

  return response.body.data.accessToken as string
}

describe('product media', () => {
  it('serves the curated product photography with cross-origin access', async () => {
    const response = await request(app).get('/media/products/groundnut-oil.jpg')

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toContain('image/jpeg')
    expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin')
    expect(response.body.byteLength).toBeGreaterThan(1000)
  })

  it('stores an admin upload on disk and serves it back', async () => {
    const upload = await request(app)
      .post('/api/v1/admin/uploads')
      .set('Authorization', `Bearer ${await ownerToken()}`)
      .send({ dataUrl: PIXEL, alt: 'A single pixel' })

    expect(upload.status).toBe(201)

    const url = upload.body.data.url as string
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:4000\/uploads\/[a-f\d]{24}\.png$/)

    const fileName = url.split('/uploads/')[1] ?? ''
    const served = await request(app).get(`/uploads/${fileName}`)

    expect(served.status).toBe(200)
    expect(served.headers['content-type']).toContain('image/png')
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin')
  })

  it('rejects uploads that are not images', async () => {
    const response = await request(app)
      .post('/api/v1/admin/uploads')
      .set('Authorization', `Bearer ${await ownerToken()}`)
      .send({ dataUrl: 'data:text/plain;base64,aGVsbG8=' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })
})
