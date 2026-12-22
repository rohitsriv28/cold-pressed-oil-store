import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { USER_ROLES, USER_STATUSES } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const userSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.CUSTOMER,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(USER_STATUSES),
      default: USER_STATUSES.ACTIVE,
      required: true,
    },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date, required: true, default: () => new Date() },
    resetByOwnerAt: { type: Date },
  },
  { timestamps: true },
)

userSchema.index({ role: 1, status: 1 })
userSchema.index({ createdAt: -1 })

export type User = InferSchemaType<typeof userSchema> & { createdAt: Date; updatedAt: Date }
export type UserDocument = HydratedDocument<User>

export const UserModel = model<User>('User', userSchema)
