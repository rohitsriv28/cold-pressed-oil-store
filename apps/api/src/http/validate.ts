import { z } from 'zod'

export const idParamSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })
export const slugParamSchema = z.object({ slug: z.string().min(1).max(120) })
export const orderNumberParamSchema = z.object({
  orderNumber: z.string().regex(/^SW-\d{8}-\d{4,}$/),
})

export const emptySchema = z.object({}).default({})

/** Parses a request section and throws a ZodError handled by the error middleware. */
export function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  return schema.parse(value)
}

export const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true')
  .optional()

export const isoDateSchema = z.iso.datetime({ offset: true })
