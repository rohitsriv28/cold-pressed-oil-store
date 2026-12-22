import type { AppConfig } from '../config/env.ts'
import type { ErrorCode, ErrorFields } from '@swarika/shared'
import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { USER_STATUSES } from '@swarika/shared'
import { sendError } from '../http/respond.ts'
import { verifyAccessToken } from '../lib/crypto.ts'
import { findUserById } from '../services/auth.service.ts'

export interface AuthenticatedUser {
  id: string
  role: string
  phone: string
  fullName: string
}

export function currentUser(res: Response): AuthenticatedUser | undefined {
  const user: unknown = res.locals.user

  return typeof user === 'object' && user !== null ? (user as AuthenticatedUser) : undefined
}

function readBearerToken(req: Request): string | undefined {
  const header = req.get('authorization')

  if (header === undefined) {
    return undefined
  }

  const [scheme, token] = header.split(' ')

  return scheme?.toLowerCase() === 'bearer' && token !== undefined ? token : undefined
}

/**
 * Resolves the bearer token to a live, active user. Returns null and writes a
 * response for every invalid case so callers can stop immediately.
 */
async function resolveUser(
  req: Request,
  res: Response,
  config: AppConfig,
): Promise<AuthenticatedUser | null> {
  const token = readBearerToken(req)

  if (token === undefined) {
    sendError(res, 401, 'UNAUTHENTICATED', 'Please sign in to continue.')
    return null
  }

  const payload = verifyAccessToken(token, config.jwtSecret)

  if (payload === null) {
    sendError(res, 401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.')
    return null
  }

  const user = await findUserById(payload.sub)

  if (user === null || user.status !== USER_STATUSES.ACTIVE) {
    sendError(res, 401, 'UNAUTHENTICATED', 'This account is not available.')
    return null
  }

  const authenticated: AuthenticatedUser = {
    id: user.id,
    role: user.role,
    phone: user.phone,
    fullName: user.fullName,
  }

  res.locals.user = authenticated

  return authenticated
}

export function requireAuth(config: AppConfig): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    void resolveUser(req, res, config)
      .then((user) => {
        if (user !== null) {
          next()
        }
      })
      .catch(next)
  }
}

export function optionalAuth(config: AppConfig): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const token = readBearerToken(req)

    if (token === undefined) {
      next()
      return
    }

    void resolveUser(req, res, config)
      .then((user) => {
        if (user !== null) {
          next()
        }
      })
      .catch(next)
  }
}

export function requireRole(...roles: string[]): RequestHandler {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const user = currentUser(res)

    if (user === undefined) {
      sendError(res, 401, 'UNAUTHENTICATED', 'Please sign in to continue.')
      return
    }

    if (!roles.includes(user.role)) {
      sendError(res, 403, 'FORBIDDEN', 'You do not have permission to perform this action.')
      return
    }

    next()
  }
}

export function errorPayload(
  status: number,
  code: ErrorCode,
  message: string,
  fields?: ErrorFields,
): { status: number; code: ErrorCode; message: string; fields?: ErrorFields } {
  return { status, code, message, fields }
}
