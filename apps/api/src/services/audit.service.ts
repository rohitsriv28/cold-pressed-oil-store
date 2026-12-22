import type { AuditAction } from '@swarika/shared'
import type { Request } from 'express'
import { AUDIT_ACTIONS } from '@swarika/shared'
import { logger } from '../logger.ts'
import { currentUser } from '../middleware/auth.ts'
import { AuditLogModel } from '../models/audit.ts'

export interface AuditEntry {
  action: AuditAction
  entityType: string
  entityId?: string
  summary?: string
  metadata?: Record<string, unknown>
}

/**
 * Writes an audit row. Failures are logged but never fail the business action
 * that triggered them, because the action itself already succeeded.
 */
export async function recordAudit(req: Request, entry: AuditEntry): Promise<void> {
  if (req.res === undefined) {
    return
  }

  try {
    const user = currentUser(req.res)

    await AuditLogModel.create({
      actorId: user?.id,
      actorName: user?.fullName,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary,
      metadata: entry.metadata,
      ip: req.ip,
      requestId: req.res?.locals.requestId as string | undefined,
    })
  } catch (error) {
    logger.error('audit.write.failed', { action: entry.action, error })
  }
}

export { AUDIT_ACTIONS }
