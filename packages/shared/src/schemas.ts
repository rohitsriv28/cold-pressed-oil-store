import { z } from 'zod'
import { PHONE_COUNTRY_CODE } from './constants.js'

/** Nepali mobile numbers: 10 digits starting 96, 97 or 98. */
const NEPAL_MOBILE_PATTERN = /^(?:\+977[- ]?)?9[678]\d{8}$/

export const nepalPhoneSchema = z
  .string()
  .trim()
  .regex(NEPAL_MOBILE_PATTERN, 'Enter a valid Nepal mobile number.')

/** Normalises to +977XXXXXXXXXX, the storage format used for matching. */
export function normalizeNepalPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, '').replace(/^977/, '')

  return `${PHONE_COUNTRY_CODE}${digits}`
}

/** Masks a phone for display and logs: +97798******01. */
export function maskPhone(input: string): string {
  const normalized = normalizeNepalPhone(input)
  const local = normalized.slice(PHONE_COUNTRY_CODE.length)

  return `${PHONE_COUNTRY_CODE}${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 4, 0))}${local.slice(-2)}`
}

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'))

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Enter a valid identifier.')

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.')
