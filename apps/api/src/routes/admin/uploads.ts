import type { AppConfig } from '../../config/env.ts'
import { Router } from 'express'
import { z } from 'zod'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { storeImage } from '../../services/storage.service.ts'

const uploadSchema = z.object({
  /** Base64 data URL produced by the admin file picker. */
  dataUrl: z
    .string()
    .regex(
      /^data:image\/(png|jpeg|webp|avif);base64,[A-Za-z0-9+/=]+$/,
      'Choose a PNG, JPEG, WebP or AVIF image.',
    ),
  alt: z.string().trim().max(200).optional(),
})

export function createAdminUploadRouter(config: AppConfig): Router {
  const router = Router()

  router.post('/', async (req, res, next) => {
    try {
      const body = parse(uploadSchema, req.body)
      const stored = await storeImage(body.dataUrl, config)

      sendSuccess(
        res,
        { url: stored.url, publicId: stored.publicId, alt: body.alt ?? null },
        { status: 201 },
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}
