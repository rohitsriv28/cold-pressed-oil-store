import type { AppConfig } from '../config/env.ts'
import type { Response } from 'express'
import { normalizeNepalPhone } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { clearRefreshCookie, REFRESH_COOKIE, setRefreshCookie } from '../http/cookies.ts'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import { currentUser, requireAuth } from '../middleware/auth.ts'
import { authRateLimiter } from '../middleware/rate-limit.ts'
import {
  authenticate,
  changePassword,
  findUserById,
  issueSession,
  registerCustomer,
  revokeSession,
  rotateSession,
  toPublicUser,
  updateProfile,
} from '../services/auth.service.ts'

const phoneField = z
  .string()
  .trim()
  .transform(normalizeNepalPhone)
  .refine((value) => /^\+9779[678]\d{8}$/.test(value), 'Enter a valid Nepal mobile number.')

const passwordField = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')

const registerSchema = z.object({
  phone: phoneField,
  password: passwordField,
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.email('Enter a valid email address.').optional(),
})

const loginSchema = z.object({
  phone: phoneField,
  password: z.string().min(1, 'Enter your password.'),
})

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z
    .union([z.email('Enter a valid email address.'), z.literal('')])
    .nullable()
    .optional(),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: passwordField,
})

/** Issues an access token and sets the rotating refresh cookie. */
async function startSession(
  res: Response,
  user: Parameters<typeof issueSession>[0],
  config: AppConfig,
  context: { userAgent?: string; ip?: string },
  status: number = 200,
): Promise<void> {
  const tokens = await issueSession(user, config.jwtSecret, context)

  setRefreshCookie(res, tokens.refreshToken, tokens.refreshTokenExpiresAt, config.cookieSecure)

  sendSuccess(
    res,
    {
      user: toPublicUser(user),
      accessToken: tokens.accessToken,
      expiresIn: tokens.accessTokenExpiresIn,
    },
    { status },
  )
}

export function createAuthRouter(config: AppConfig): Router {
  const router = Router()

  router.post('/register', authRateLimiter, async (req, res, next) => {
    try {
      const body = parse(registerSchema, req.body)
      const user = await registerCustomer(body)

      await startSession(
        res,
        user,
        config,
        {
          userAgent: req.get('user-agent'),
          ip: req.ip,
        },
        201,
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/login', authRateLimiter, async (req, res, next) => {
    try {
      const body = parse(loginSchema, req.body)
      const user = await authenticate(body)

      await startSession(res, user, config, {
        userAgent: req.get('user-agent'),
        ip: req.ip,
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/refresh', async (req, res, next) => {
    try {
      const token: unknown = req.cookies?.[REFRESH_COOKIE]

      if (typeof token !== 'string' || token.length === 0) {
        throw AppError.unauthenticated('Your session has expired. Please sign in again.')
      }

      const rotated = await rotateSession(token, config.jwtSecret, {
        userAgent: req.get('user-agent'),
        ip: req.ip,
      })

      setRefreshCookie(
        res,
        rotated.refreshToken,
        rotated.refreshTokenExpiresAt,
        config.cookieSecure,
      )

      sendSuccess(res, {
        user: toPublicUser(rotated.user),
        accessToken: rotated.accessToken,
        expiresIn: rotated.accessTokenExpiresIn,
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/logout', async (req, res, next) => {
    try {
      const token: unknown = req.cookies?.[REFRESH_COOKIE]

      if (typeof token === 'string' && token.length > 0) {
        await revokeSession(token)
      }

      clearRefreshCookie(res, config.cookieSecure)
      sendSuccess(res, { message: 'Signed out.' })
    } catch (error) {
      next(error)
    }
  })

  router.get('/me', requireAuth(config), async (_req, res, next) => {
    try {
      const user = currentUser(res)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const full = await findUserById(user.id)

      if (full === null) {
        throw AppError.unauthenticated()
      }

      sendSuccess(res, { user: toPublicUser(full) })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/me', requireAuth(config), async (req, res, next) => {
    try {
      const user = currentUser(res)
      const body = parse(profileSchema, req.body)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      const updated = await updateProfile(user.id, {
        fullName: body.fullName,
        email: body.email === undefined ? undefined : body.email === '' ? null : body.email,
      })

      sendSuccess(res, { user: toPublicUser(updated) })
    } catch (error) {
      next(error)
    }
  })

  router.post('/change-password', requireAuth(config), authRateLimiter, async (req, res, next) => {
    try {
      const user = currentUser(res)
      const body = parse(changePasswordSchema, req.body)

      if (user === undefined) {
        throw AppError.unauthenticated()
      }

      await changePassword(user.id, body.currentPassword, body.newPassword)

      clearRefreshCookie(res, config.cookieSecure)
      sendSuccess(res, { message: 'Password updated. Please sign in again.' })
    } catch (error) {
      next(error)
    }
  })

  return router
}
