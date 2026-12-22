import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { createTestConfig } from './helpers/test-config.ts'

const app = createApp({ config: createTestConfig() })

describe('GET /api/v1/health', () => {
  it('returns the success envelope with a request id', async () => {
    const response = await request(app).get('/api/v1/health')

    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
    expect(response.body.data.status).toBe('ok')
    expect(response.body.data.service).toBe('@swarika/api')
    expect(response.body.meta.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    )
    expect(response.headers['x-request-id']).toBe(response.body.meta.requestId)
  })

  it('reuses a well-formed incoming request id', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', 'client-trace-123')

    expect(response.body.meta.requestId).toBe('client-trace-123')
    expect(response.headers['x-request-id']).toBe('client-trace-123')
  })

  it('replaces a malformed incoming request id', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', 'bad id with spaces')

    expect(response.body.meta.requestId).not.toBe('bad id with spaces')
  })
})

describe('GET /api/v1/health/ready', () => {
  it('reports 503 when MongoDB is not connected', async () => {
    const response = await request(app).get('/api/v1/health/ready')

    expect(response.status).toBe(503)
    expect(response.body.success).toBe(false)
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE')
    expect(response.body.meta.requestId).toBeTruthy()
  })
})

describe('unknown routes', () => {
  it('returns the error envelope', async () => {
    const response = await request(app).get('/api/v1/unknown')

    expect(response.status).toBe(404)
    expect(response.body.success).toBe(false)
    expect(response.body.error.code).toBe('NOT_FOUND')
    expect(response.body.error.message).toContain('GET /api/v1/unknown')
  })
})

describe('malformed JSON bodies', () => {
  it('returns a validation error instead of a server error', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken"')

    expect(response.status).toBe(400)
    expect(response.body.success).toBe(false)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })
})

describe('security headers', () => {
  it('sets baseline Helmet headers and hides Express', async () => {
    const response = await request(app).get('/api/v1/health')

    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-powered-by']).toBeUndefined()
    expect(Object.keys(response.headers).some((header) => header.startsWith('ratelimit'))).toBe(
      true,
    )
  })
})
