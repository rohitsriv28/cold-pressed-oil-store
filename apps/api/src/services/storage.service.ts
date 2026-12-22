import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { AppConfig } from '../config/env.ts'
import { AppError } from '../http/errors.ts'

const MAX_BYTES = 5 * 1024 * 1024

const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/avif': '.avif',
}

export interface StoredImage {
  /** Absolute URL the storefront and admin panel can render directly. */
  readonly url: string
  /** Provider identifier when a remote image service is configured. */
  readonly publicId: string | null
}

interface DecodedImage {
  readonly mime: string
  readonly bytes: Buffer
}

function decodeDataUrl(dataUrl: string): DecodedImage {
  const match = /^data:(image\/(?:png|jpeg|webp|avif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)

  if (match === null) {
    throw AppError.badRequest('Choose a PNG, JPEG, WebP or AVIF image.')
  }

  const mime = match[1] ?? ''
  const bytes = Buffer.from(match[2] ?? '', 'base64')

  if (bytes.byteLength === 0) {
    throw AppError.badRequest('The selected image is empty.')
  }

  if (bytes.byteLength > MAX_BYTES) {
    throw AppError.badRequest('Images must be 5 MB or smaller.')
  }

  return { mime, bytes }
}

async function storeOnCloudinary(
  dataUrl: string,
  cloudinary: NonNullable<AppConfig['cloudinary']>,
): Promise<StoredImage> {
  const timestamp = Math.floor(Date.now() / 1000)
  const folder = 'swarika/products'
  const signature = createHash('sha1')
    .update(`folder=${folder}&timestamp=${timestamp}${cloudinary.apiSecret}`)
    .digest('hex')

  const form = new FormData()
  form.append('file', dataUrl)
  form.append('api_key', cloudinary.apiKey)
  form.append('timestamp', String(timestamp))
  form.append('folder', folder)
  form.append('signature', signature)

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinary.cloudName}/image/upload`,
    { method: 'POST', body: form },
  )

  if (!response.ok) {
    throw AppError.unavailable('The image could not be uploaded. Please try again.')
  }

  const result = (await response.json()) as { secure_url?: string; public_id?: string }

  if (result.secure_url === undefined) {
    throw AppError.unavailable('The image service returned an unexpected response.')
  }

  return { url: result.secure_url, publicId: result.public_id ?? null }
}

async function storeOnDisk(image: DecodedImage, config: AppConfig): Promise<StoredImage> {
  const extension = EXTENSIONS[image.mime] ?? '.jpg'
  const digest = createHash('sha256').update(image.bytes).digest('hex').slice(0, 24)
  const fileName = `${digest}${extension}`
  const directory = resolve(config.uploadDir)

  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, fileName), image.bytes)

  return { url: `${config.publicUrl}/uploads/${fileName}`, publicId: null }
}

/**
 * Persists an uploaded product image. Cloudinary is used when credentials are
 * configured; otherwise the image is written to the local uploads directory so
 * the store works end to end without any third-party account.
 */
export async function storeImage(dataUrl: string, config: AppConfig): Promise<StoredImage> {
  const image = decodeDataUrl(dataUrl)

  if (config.cloudinary !== undefined) {
    return storeOnCloudinary(dataUrl, config.cloudinary)
  }

  return storeOnDisk(image, config)
}
