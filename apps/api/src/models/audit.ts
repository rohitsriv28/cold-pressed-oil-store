import type { HydratedDocument, InferSchemaType } from 'mongoose'
import { AUDIT_ACTIONS } from '@swarika/shared'
import { model, Schema } from 'mongoose'

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorName: { type: String, trim: true, maxlength: 120 },
    action: { type: String, required: true, enum: AUDIT_ACTIONS, index: true },
    entityType: { type: String, required: true, trim: true, maxlength: 60 },
    entityId: { type: String, trim: true, maxlength: 120 },
    summary: { type: String, trim: true, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String, maxlength: 60 },
    requestId: { type: String, maxlength: 100 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ entityType: 1, entityId: 1 })

export type AuditLog = InferSchemaType<typeof auditLogSchema>
export type AuditLogDocument = HydratedDocument<AuditLog>

export const AuditLogModel = model('AuditLog', auditLogSchema)
