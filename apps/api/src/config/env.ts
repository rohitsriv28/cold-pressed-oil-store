import { z } from 'zod'

export type Environment = 'development' | 'test' | 'production'

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required.'),
  STOREFRONT_ORIGIN: z.url().default('http://localhost:5173'),
  ADMIN_ORIGIN: z.url().default('http://localhost:5174'),
  API_BASE_URL: z.url().default('http://127.0.0.1:4000/api/v1'),

  /** Origin the browser uses to reach the API directly (product images, invoices). */
  PUBLIC_API_URL: z.url().optional(),

  /**
   * Where locally uploaded product images are written. Served at /uploads.
   * Ignored when Cloudinary is configured.
   */
  UPLOAD_DIR: z.string().trim().default('storage/uploads'),

  /** Curated, read-only media shipped with the project. Served at /media. */
  MEDIA_DIR: z.string().trim().default('media'),

  /** Signs access tokens. At least 32 characters; rotate deliberately. */
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters.'),

  /** Optional Cloudinary account. When absent, images are referenced by URL. */
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),

  /** Absolute or relative directory for generated invoice PDFs. */
  INVOICE_DIR: z.string().trim().default('storage/invoices'),

  /** Comma-separated extra origins, e.g. a LAN address for phone testing. */
  EXTRA_CORS_ORIGINS: z.string().optional(),
})

export type LogLevel = z.infer<typeof environmentSchema>['LOG_LEVEL']

export interface AppConfig {
  readonly environment: Environment
  readonly host: string
  readonly port: number
  readonly logLevel: LogLevel
  readonly mongoUri: string
  readonly apiBaseUrl: string
  readonly publicUrl: string
  readonly corsOrigins: readonly string[]
  readonly jwtSecret: string
  readonly cookieSecure: boolean
  readonly cloudinary:
    { readonly cloudName: string; readonly apiKey: string; readonly apiSecret: string } | undefined
  readonly invoiceDir: string
  readonly uploadDir: string
  readonly mediaDir: string
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

/** Reads and validates the environment once at startup. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = environmentSchema.safeParse(source)

  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    )

    throw new ConfigError(`Invalid environment configuration:\n- ${issues.join('\n- ')}`)
  }

  const parsed = result.data
  const extraOrigins = (parsed.EXTRA_CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)

  const corsOrigins = [...new Set([parsed.STOREFRONT_ORIGIN, parsed.ADMIN_ORIGIN, ...extraOrigins])]

  const cloudinary =
    parsed.CLOUDINARY_CLOUD_NAME !== undefined &&
    parsed.CLOUDINARY_API_KEY !== undefined &&
    parsed.CLOUDINARY_API_SECRET !== undefined
      ? {
          cloudName: parsed.CLOUDINARY_CLOUD_NAME,
          apiKey: parsed.CLOUDINARY_API_KEY,
          apiSecret: parsed.CLOUDINARY_API_SECRET,
        }
      : undefined

  return {
    environment: parsed.NODE_ENV,
    host: parsed.HOST,
    port: parsed.PORT,
    logLevel: parsed.LOG_LEVEL,
    mongoUri: parsed.MONGODB_URI,
    apiBaseUrl: parsed.API_BASE_URL,
    publicUrl:
      parsed.PUBLIC_API_URL ??
      `http://${parsed.HOST === '0.0.0.0' ? '127.0.0.1' : parsed.HOST}:${parsed.PORT}`,
    corsOrigins,
    jwtSecret: parsed.JWT_SECRET,
    cookieSecure: parsed.NODE_ENV === 'production',
    cloudinary,
    invoiceDir: parsed.INVOICE_DIR,
    uploadDir: parsed.UPLOAD_DIR,
    mediaDir: parsed.MEDIA_DIR,
  }
}
