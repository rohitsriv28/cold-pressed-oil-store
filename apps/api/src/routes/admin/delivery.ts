import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { DeliveryZoneModel } from '../../models/delivery.ts'
import { recordAudit } from '../../services/audit.service.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

const zoneSchema = z.object({
  name: z.string().trim().min(2).max(120),
  districts: z.array(z.string().trim().min(2).max(80)).min(1),
  cities: z.array(z.string().trim().min(2).max(80)).max(100).optional(),
  feeMinor: z.coerce.number().int().min(0),
  freeDeliveryThresholdMinor: z.union([z.null(), z.coerce.number().int().min(0)]).optional(),
  codEnabled: z.boolean().optional(),
  estimatedDays: z.string().trim().max(60).optional(),
  isActive: z.boolean().optional(),
})

export function createAdminDeliveryRouter(): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      const zones = await DeliveryZoneModel.find().sort({ feeMinor: 1, name: 1 }).lean()

      sendSuccess(
        res,
        zones.map((zone) => ({
          id: zone._id.toString(),
          name: zone.name,
          districts: zone.districts,
          cities: zone.cities ?? [],
          feeMinor: zone.feeMinor,
          freeDeliveryThresholdMinor: zone.freeDeliveryThresholdMinor ?? null,
          codEnabled: zone.codEnabled,
          estimatedDays: zone.estimatedDays,
          isActive: zone.isActive,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/', async (req, res, next) => {
    try {
      const body = parse(zoneSchema, req.body)
      const zone = await DeliveryZoneModel.create(body)

      await recordAudit(req, {
        action: 'DELIVERY_ZONE_UPDATED',
        entityType: 'DeliveryZone',
        entityId: zone.id,
        summary: `Zone "${zone.name}" created`,
      })

      sendSuccess(res, { id: zone.id }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(zoneSchema.partial(), req.body)
      const zone = await DeliveryZoneModel.findByIdAndUpdate(id, body, { returnDocument: 'after' })

      if (zone === null) {
        throw AppError.notFound('Delivery zone not found.')
      }

      await recordAudit(req, {
        action: 'DELIVERY_ZONE_UPDATED',
        entityType: 'DeliveryZone',
        entityId: id,
        summary: `Zone "${zone.name}" updated`,
      })

      sendSuccess(res, { id: zone.id })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const zone = await DeliveryZoneModel.findByIdAndUpdate(
        id,
        { isActive: false },
        { returnDocument: 'after' },
      )

      if (zone === null) {
        throw AppError.notFound('Delivery zone not found.')
      }

      sendSuccess(res, { message: 'Delivery zone deactivated.' })
    } catch (error) {
      next(error)
    }
  })

  return router
}
