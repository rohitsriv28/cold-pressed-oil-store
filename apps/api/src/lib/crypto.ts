import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import type { ScryptOptions } from 'node:crypto'

function scrypt(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derivedKey) => {
      if (error !== null) {
        reject(error)
        return
      }

      resolve(derivedKey)
    })
  })
}

const SCRYPT_N = 16_384
const SCRYPT_R = 8
const SCRYPT_P = 1
const KEY_LENGTH = 64

/** Hashes a password with a fresh random salt using scrypt. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derived = (await scrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  })) as Buffer

  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`
}

/** Compares a candidate password with a stored scrypt hash in constant time. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')

  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false
  }

  const [, n, r, p, saltPart, hashPart] = parts

  if (
    n === undefined ||
    r === undefined ||
    p === undefined ||
    saltPart === undefined ||
    hashPart === undefined
  ) {
    return false
  }

  const salt = Buffer.from(saltPart, 'base64url')
  const expected = Buffer.from(hashPart, 'base64url')
  const derived = (await scrypt(password, salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })) as Buffer

  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

interface AccessTokenPayload {
  sub: string
  role: string
  iat: number
  exp: number
  jti: string
}

function hmac(secret: string, value: string): Buffer {
  return createHmac('sha256', secret).update(value).digest()
}

/** Issues a compact HS256 JWT. Access tokens are short-lived and stateless. */
export function signAccessToken(
  userId: string,
  role: string,
  secret: string,
  ttlSeconds: number,
): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const now = Math.floor(Date.now() / 1000)
  const payload = base64url(
    JSON.stringify({
      sub: userId,
      role,
      iat: now,
      exp: now + ttlSeconds,
      jti: randomUUID(),
    } satisfies AccessTokenPayload),
  )
  const signature = hmac(secret, `${header}.${payload}`).toString('base64url')

  return `${header}.${payload}.${signature}`
}

/** Verifies signature and expiry. Returns null for any invalid token. */
export function verifyAccessToken(token: string, secret: string): AccessTokenPayload | null {
  const parts = token.split('.')

  if (parts.length !== 3) {
    return null
  }

  const [header, payload, signature] = parts

  if (header === undefined || payload === undefined || signature === undefined) {
    return null
  }

  const expected = hmac(secret, `${header}.${payload}`)
  const actual = Buffer.from(signature, 'base64url')

  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString()) as AccessTokenPayload

    if (typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number') {
      return null
    }

    if (decoded.exp <= Math.floor(Date.now() / 1000)) {
      return null
    }

    return decoded
  } catch {
    return null
  }
}

/** Opaque refresh token. Only its hash is persisted. */
export function createRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')

  return { token, hash: hashToken(token) }
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

/** Readable temporary password for owner-driven resets. */
export function generateTemporaryPassword(length = 12): string {
  const bytes = randomBytes(length)

  return Array.from(
    bytes,
    (byte) => TEMP_PASSWORD_ALPHABET[byte % TEMP_PASSWORD_ALPHABET.length],
  ).join('')
}
