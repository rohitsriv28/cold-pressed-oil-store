import type { AppConfig } from '../../src/config/env.ts'

export function createTestConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    environment: 'test',
    host: '127.0.0.1',
    port: 0,
    logLevel: 'error',
    mongoUri: 'mongodb://127.0.0.1:27017/swarika-test',
    apiBaseUrl: 'http://127.0.0.1:4000/api/v1',
    corsOrigins: ['http://localhost:5173', 'http://localhost:5174'],
    jwtSecret: 'test-secret-that-is-longer-than-thirty-two-characters',
    cookieSecure: false,
    cloudinary: undefined,
    invoiceDir: 'storage/test-invoices',
    uploadDir: 'storage/test-uploads',
    mediaDir: 'media',
    publicUrl: 'http://127.0.0.1:4000',
    ...overrides,
  }
}
