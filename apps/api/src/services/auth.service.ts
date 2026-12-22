import type { UserDocument } from '../models/user.ts'
import type { UserRole, UserStatus } from '@swarika/shared'
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS, USER_ROLES } from '@swarika/shared'
import { AppError } from '../http/errors.ts'
import {
  createRefreshToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../lib/crypto.ts'
import { SessionModel } from '../models/session.ts'
import { UserModel } from '../models/user.ts'

export interface PublicUser {
  id: string
  phone: string
  fullName: string
  email?: string
  role: UserRole
  status: UserStatus
  createdAt: string
}

export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    ...(user.email === undefined || user.email === null ? {} : { email: user.email }),
    role: user.role as UserRole,
    status: user.status as UserStatus,
    createdAt: user.createdAt.toISOString(),
  }
}

export async function findUserById(id: string): Promise<UserDocument | null> {
  return UserModel.findById(id)
}

export async function findUserByPhone(phone: string): Promise<UserDocument | null> {
  return UserModel.findOne({ phone })
}

export interface RegisterInput {
  phone: string
  password: string
  fullName: string
  email?: string
}

export async function registerCustomer(input: RegisterInput): Promise<UserDocument> {
  const existing = await UserModel.exists({ phone: input.phone })

  if (existing !== null) {
    throw AppError.conflict('An account with this phone number already exists.')
  }

  const passwordHash = await hashPassword(input.password)

  return UserModel.create({
    phone: input.phone,
    passwordHash,
    fullName: input.fullName,
    email: input.email,
    role: USER_ROLES.CUSTOMER,
    passwordChangedAt: new Date(),
  })
}

export interface LoginInput {
  phone: string
  password: string
}

export async function authenticate(input: LoginInput): Promise<UserDocument> {
  const user = await findUserByPhone(input.phone)

  // Always run a verification step so timing does not reveal existing phones.
  const valid =
    user === null
      ? await verifyPassword(
          input.password,
          'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAA',
        )
      : await verifyPassword(input.password, user.passwordHash)

  if (user === null || !valid) {
    throw AppError.unauthenticated('The phone number or password is incorrect.')
  }

  if (user.status !== 'ACTIVE') {
    throw AppError.forbidden('This account has been suspended. Contact the store for help.')
  }

  user.lastLoginAt = new Date()
  await user.save()

  return user
}

export interface IssuedTokens {
  accessToken: string
  accessTokenExpiresIn: number
  refreshToken: string
  refreshTokenExpiresAt: Date
}

export async function issueSession(
  user: UserDocument,
  secret: string,
  context: { userAgent?: string; ip?: string },
): Promise<IssuedTokens> {
  const { token, hash } = createRefreshToken()
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000)

  await SessionModel.create({
    userId: user._id,
    tokenHash: hash,
    expiresAt,
    userAgent: context.userAgent?.slice(0, 300),
    ip: context.ip?.slice(0, 60),
  })

  return {
    accessToken: signAccessToken(user.id, user.role, secret, ACCESS_TOKEN_TTL_SECONDS),
    accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken: token,
    refreshTokenExpiresAt: expiresAt,
  }
}

export async function rotateSession(
  refreshToken: string,
  secret: string,
  context: { userAgent?: string; ip?: string },
): Promise<IssuedTokens & { user: UserDocument }> {
  const tokenHash = hashToken(refreshToken)
  const session = await SessionModel.findOne({ tokenHash })

  if (session === null) {
    throw AppError.unauthenticated('Your session has expired. Please sign in again.')
  }

  if (session.revokedAt !== null && session.revokedAt !== undefined) {
    // A revoked token being replayed suggests theft: drop every live session.
    await SessionModel.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    )
    throw AppError.unauthenticated('Your session has expired. Please sign in again.')
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    throw AppError.unauthenticated('Your session has expired. Please sign in again.')
  }

  const user = await UserModel.findById(session.userId)

  if (user === null || user.status !== 'ACTIVE') {
    throw AppError.unauthenticated('This account is not available.')
  }

  const issued = await issueSession(user, secret, context)

  session.revokedAt = new Date()
  session.replacedByHash = hashToken(issued.refreshToken)
  await session.save()

  return { ...issued, user }
}

export async function revokeSession(refreshToken: string): Promise<void> {
  await SessionModel.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  )
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await SessionModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } })
}

export interface ProfileUpdate {
  fullName?: string
  email?: string | null
}

export async function updateProfile(userId: string, input: ProfileUpdate): Promise<UserDocument> {
  const user = await UserModel.findById(userId)

  if (user === null) {
    throw AppError.notFound('Your account could not be found.')
  }

  if (input.fullName !== undefined) {
    user.fullName = input.fullName
  }

  if (input.email !== undefined) {
    user.email = input.email ?? undefined
  }

  await user.save()

  return user
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await UserModel.findById(userId)

  if (user === null) {
    throw AppError.notFound('Your account could not be found.')
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash)

  if (!valid) {
    throw AppError.badRequest('The current password is incorrect.', {
      currentPassword: ['The current password is incorrect.'],
    })
  }

  user.passwordHash = await hashPassword(newPassword)
  user.passwordChangedAt = new Date()
  await user.save()

  await revokeAllSessions(userId)
}

export async function resetPasswordByOwner(userId: string, newPassword: string): Promise<void> {
  const user = await UserModel.findById(userId)

  if (user === null) {
    throw AppError.notFound('Customer not found.')
  }

  user.passwordHash = await hashPassword(newPassword)
  user.passwordChangedAt = new Date()
  user.resetByOwnerAt = new Date()
  await user.save()

  await revokeAllSessions(userId)
}
