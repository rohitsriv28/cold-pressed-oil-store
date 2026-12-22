import { buildPaginationMeta } from '@swarika/shared'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import { BulkEnquiryModel, ContactMessageModel } from '../../models/enquiry.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

export function createAdminEnquiryRouter(): Router {
  const router = Router()

  router.get('/bulk', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          status: z.enum(['NEW', 'CONTACTED', 'QUOTED', 'CONVERTED', 'CLOSED']).optional(),
        }),
        req.query,
      )
      const filter = query.status === undefined ? {} : { status: query.status }
      const [total, enquiries] = await Promise.all([
        BulkEnquiryModel.countDocuments(filter),
        BulkEnquiryModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
      ])

      sendSuccess(
        res,
        enquiries.map((enquiry) => ({
          id: enquiry._id.toString(),
          name: enquiry.name,
          phone: enquiry.phone,
          email: enquiry.email ?? null,
          organization: enquiry.organization ?? null,
          productInterest: enquiry.productInterest ?? null,
          estimatedQuantity: enquiry.estimatedQuantity ?? null,
          message: enquiry.message,
          status: enquiry.status,
          adminNotes: enquiry.adminNotes ?? null,
          createdAt: enquiry.createdAt.toISOString(),
        })),
        {
          pagination: buildPaginationMeta({ page: query.page, limit: query.limit, total }),
        },
      )
    } catch (error) {
      next(error)
    }
  })

  router.patch('/bulk/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(
        z.object({
          status: z.enum(['NEW', 'CONTACTED', 'QUOTED', 'CONVERTED', 'CLOSED']).optional(),
          adminNotes: z.string().trim().max(2000).optional(),
        }),
        req.body,
      )
      const enquiry = await BulkEnquiryModel.findByIdAndUpdate(id, body, {
        returnDocument: 'after',
      })

      if (enquiry === null) {
        throw AppError.notFound('Enquiry not found.')
      }

      sendSuccess(res, { id: enquiry.id, status: enquiry.status })
    } catch (error) {
      next(error)
    }
  })

  router.get('/contact', async (req, res, next) => {
    try {
      const query = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(20),
          status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']).optional(),
        }),
        req.query,
      )
      const filter = query.status === undefined ? {} : { status: query.status }
      const [total, messages] = await Promise.all([
        ContactMessageModel.countDocuments(filter),
        ContactMessageModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
      ])

      sendSuccess(
        res,
        messages.map((message) => ({
          id: message._id.toString(),
          name: message.name,
          phone: message.phone,
          email: message.email ?? null,
          subject: message.subject,
          message: message.message,
          status: message.status,
          adminNotes: message.adminNotes ?? null,
          createdAt: message.createdAt.toISOString(),
        })),
        {
          pagination: buildPaginationMeta({ page: query.page, limit: query.limit, total }),
        },
      )
    } catch (error) {
      next(error)
    }
  })

  router.patch('/contact/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(
        z.object({
          status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']).optional(),
          adminNotes: z.string().trim().max(2000).optional(),
        }),
        req.body,
      )
      const message = await ContactMessageModel.findByIdAndUpdate(id, body, {
        returnDocument: 'after',
      })

      if (message === null) {
        throw AppError.notFound('Message not found.')
      }

      sendSuccess(res, { id: message.id, status: message.status })
    } catch (error) {
      next(error)
    }
  })

  return router
}
