import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../http/errors.ts'
import { sendSuccess } from '../../http/respond.ts'
import { parse } from '../../http/validate.ts'
import {
  AnnouncementModel,
  ContentPageModel,
  FaqModel,
  TestimonialModel,
} from '../../models/content.ts'
import { recordAudit } from '../../services/audit.service.ts'
import { slugify } from '../../services/catalog.service.ts'

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) })

const pageSchema = z.object({
  slug: z.string().trim().max(120).optional(),
  title: z.string().trim().min(2).max(160),
  body: z.string().max(50_000),
  type: z.enum(['PAGE', 'POLICY', 'ABOUT', 'LEGAL']).optional(),
  isPublished: z.boolean().optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
})

export function createAdminContentRouter(): Router {
  const router = Router()

  router.get('/pages', async (_req, res, next) => {
    try {
      const pages = await ContentPageModel.find().sort({ type: 1, title: 1 }).lean()

      sendSuccess(
        res,
        pages.map((page) => ({
          id: page._id.toString(),
          slug: page.slug,
          title: page.title,
          body: page.body,
          type: page.type,
          isPublished: page.isPublished,
          seoTitle: page.seoTitle ?? null,
          seoDescription: page.seoDescription ?? null,
          updatedAt: page.updatedAt.toISOString(),
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/pages', async (req, res, next) => {
    try {
      const body = parse(pageSchema, req.body)
      const slug = slugify(body.slug ?? body.title)

      if ((await ContentPageModel.exists({ slug })) !== null) {
        throw AppError.conflict('A page with this slug already exists.')
      }

      const page = await ContentPageModel.create({ ...body, slug })

      await recordAudit(req, {
        action: 'CONTENT_UPDATED',
        entityType: 'ContentPage',
        entityId: page.id,
        summary: `Page "${page.title}" created`,
      })

      sendSuccess(res, { id: page.id, slug: page.slug }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/pages/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(pageSchema.partial(), req.body)
      const page = await ContentPageModel.findById(id)

      if (page === null) {
        throw AppError.notFound('Page not found.')
      }

      if (body.title !== undefined) page.title = body.title
      if (body.body !== undefined) page.body = body.body
      if (body.type !== undefined) page.type = body.type
      if (body.isPublished !== undefined) page.isPublished = body.isPublished
      if (body.seoTitle !== undefined) page.seoTitle = body.seoTitle
      if (body.seoDescription !== undefined) page.seoDescription = body.seoDescription
      if (body.slug !== undefined && slugify(body.slug) !== page.slug) {
        const slug = slugify(body.slug)
        if ((await ContentPageModel.exists({ slug, _id: { $ne: id } })) !== null) {
          throw AppError.conflict('A page with this slug already exists.')
        }
        page.slug = slug
      }

      await page.save()

      await recordAudit(req, {
        action: 'CONTENT_UPDATED',
        entityType: 'ContentPage',
        entityId: id,
        summary: `Page "${page.title}" updated`,
      })

      sendSuccess(res, { id: page.id, slug: page.slug })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/pages/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const page = await ContentPageModel.findByIdAndDelete(id)

      if (page === null) {
        throw AppError.notFound('Page not found.')
      }

      sendSuccess(res, { message: 'Page deleted.' })
    } catch (error) {
      next(error)
    }
  })

  const faqSchema = z.object({
    question: z.string().trim().min(3).max(300),
    answer: z.string().trim().min(3).max(5000),
    displayOrder: z.coerce.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })

  router.get('/faqs', async (_req, res, next) => {
    try {
      const faqs = await FaqModel.find().sort({ displayOrder: 1 }).lean()

      sendSuccess(
        res,
        faqs.map((faq) => ({
          id: faq._id.toString(),
          question: faq.question,
          answer: faq.answer,
          displayOrder: faq.displayOrder,
          isPublished: faq.isPublished,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/faqs', async (req, res, next) => {
    try {
      const body = parse(faqSchema, req.body)
      const faq = await FaqModel.create(body)

      sendSuccess(res, { id: faq.id }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/faqs/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(faqSchema.partial(), req.body)
      const faq = await FaqModel.findByIdAndUpdate(id, body, { returnDocument: 'after' })

      if (faq === null) {
        throw AppError.notFound('FAQ not found.')
      }

      sendSuccess(res, { id: faq.id })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/faqs/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      await FaqModel.findByIdAndDelete(id)

      sendSuccess(res, { message: 'FAQ deleted.' })
    } catch (error) {
      next(error)
    }
  })

  const testimonialSchema = z.object({
    name: z.string().trim().min(2).max(120),
    location: z.string().trim().max(120).optional(),
    quote: z.string().trim().min(5).max(1000),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    displayOrder: z.coerce.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })

  router.get('/testimonials', async (_req, res, next) => {
    try {
      const testimonials = await TestimonialModel.find().sort({ displayOrder: 1 }).lean()

      sendSuccess(
        res,
        testimonials.map((testimonial) => ({
          id: testimonial._id.toString(),
          name: testimonial.name,
          location: testimonial.location ?? null,
          quote: testimonial.quote,
          rating: testimonial.rating ?? null,
          displayOrder: testimonial.displayOrder,
          isPublished: testimonial.isPublished,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/testimonials', async (req, res, next) => {
    try {
      const body = parse(testimonialSchema, req.body)
      const testimonial = await TestimonialModel.create(body)

      sendSuccess(res, { id: testimonial.id }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/testimonials/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(testimonialSchema.partial(), req.body)
      const testimonial = await TestimonialModel.findByIdAndUpdate(id, body, {
        returnDocument: 'after',
      })

      if (testimonial === null) {
        throw AppError.notFound('Testimonial not found.')
      }

      sendSuccess(res, { id: testimonial.id })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/testimonials/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      await TestimonialModel.findByIdAndDelete(id)

      sendSuccess(res, { message: 'Testimonial deleted.' })
    } catch (error) {
      next(error)
    }
  })

  const announcementSchema = z.object({
    message: z.string().trim().min(3).max(300),
    type: z.enum(['INFO', 'PROMOTION', 'WARNING']),
    placement: z.enum(['HEADER', 'HOMEPAGE', 'CHECKOUT']),
    linkLabel: z.string().trim().max(60).optional(),
    linkUrl: z.string().trim().max(300).optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    endsAt: z.iso.datetime({ offset: true }).optional(),
    isActive: z.boolean().optional(),
  })

  router.get('/announcements', async (_req, res, next) => {
    try {
      const announcements = await AnnouncementModel.find().sort({ createdAt: -1 }).lean()

      sendSuccess(
        res,
        announcements.map((announcement) => ({
          id: announcement._id.toString(),
          message: announcement.message,
          type: announcement.type,
          placement: announcement.placement,
          linkLabel: announcement.linkLabel ?? null,
          linkUrl: announcement.linkUrl ?? null,
          startsAt: announcement.startsAt?.toISOString() ?? null,
          endsAt: announcement.endsAt?.toISOString() ?? null,
          isActive: announcement.isActive,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.post('/announcements', async (req, res, next) => {
    try {
      const body = parse(announcementSchema, req.body)
      const announcement = await AnnouncementModel.create(body)

      sendSuccess(res, { id: announcement.id }, { status: 201 })
    } catch (error) {
      next(error)
    }
  })

  router.patch('/announcements/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      const body = parse(announcementSchema.partial(), req.body)
      const announcement = await AnnouncementModel.findByIdAndUpdate(id, body, {
        returnDocument: 'after',
      })

      if (announcement === null) {
        throw AppError.notFound('Announcement not found.')
      }

      sendSuccess(res, { id: announcement.id })
    } catch (error) {
      next(error)
    }
  })

  router.delete('/announcements/:id', async (req, res, next) => {
    try {
      const { id } = parse(idSchema, req.params)
      await AnnouncementModel.findByIdAndDelete(id)

      sendSuccess(res, { message: 'Announcement deleted.' })
    } catch (error) {
      next(error)
    }
  })

  return router
}
