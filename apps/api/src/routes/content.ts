import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../http/errors.ts'
import { sendSuccess } from '../http/respond.ts'
import { parse } from '../http/validate.ts'
import {
  AnnouncementModel,
  ContentPageModel,
  FaqModel,
  TestimonialModel,
} from '../models/content.ts'
import { DeliveryZoneModel } from '../models/delivery.ts'
import { getSettings } from '../models/settings.ts'

export function createContentRouter(): Router {
  const router = Router()

  router.get('/pages', async (_req, res, next) => {
    try {
      const pages = await ContentPageModel.find({ isPublished: true })
        .select('slug title type updatedAt')
        .sort({ title: 1 })
        .lean()

      sendSuccess(
        res,
        pages.map((page) => ({
          slug: page.slug,
          title: page.title,
          type: page.type,
          updatedAt: page.updatedAt.toISOString(),
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/pages/:slug', async (req, res, next) => {
    try {
      const { slug } = parse(z.object({ slug: z.string().min(1) }), req.params)
      const page = await ContentPageModel.findOne({ slug, isPublished: true }).lean()

      if (page === null) {
        throw AppError.notFound('Page not found.')
      }

      sendSuccess(res, {
        slug: page.slug,
        title: page.title,
        body: page.body,
        type: page.type,
        seoTitle: page.seoTitle ?? null,
        seoDescription: page.seoDescription ?? null,
        updatedAt: page.updatedAt.toISOString(),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/faqs', async (_req, res, next) => {
    try {
      const faqs = await FaqModel.find({ isPublished: true }).sort({ displayOrder: 1 }).lean()

      sendSuccess(
        res,
        faqs.map((faq) => ({ id: faq._id.toString(), question: faq.question, answer: faq.answer })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/testimonials', async (_req, res, next) => {
    try {
      const testimonials = await TestimonialModel.find({ isPublished: true })
        .sort({ displayOrder: 1 })
        .lean()

      sendSuccess(
        res,
        testimonials.map((testimonial) => ({
          id: testimonial._id.toString(),
          name: testimonial.name,
          location: testimonial.location ?? null,
          quote: testimonial.quote,
          rating: testimonial.rating ?? null,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  router.get('/announcements', async (req, res, next) => {
    try {
      const placement = z
        .enum(['HEADER', 'HOMEPAGE', 'CHECKOUT'])
        .optional()
        .parse(req.query.placement)
      const now = new Date()
      const announcements = await AnnouncementModel.find({
        isActive: true,
        ...(placement === undefined ? {} : { placement }),
        $and: [
          {
            $or: [
              { startsAt: { $exists: false } },
              { startsAt: null },
              { startsAt: { $lte: now } },
            ],
          },
          { $or: [{ endsAt: { $exists: false } }, { endsAt: null }, { endsAt: { $gte: now } }] },
        ],
      })
        .sort({ createdAt: -1 })
        .lean()

      sendSuccess(
        res,
        announcements.map((announcement) => ({
          id: announcement._id.toString(),
          message: announcement.message,
          type: announcement.type,
          placement: announcement.placement,
          linkLabel: announcement.linkLabel ?? null,
          linkUrl: announcement.linkUrl ?? null,
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}

export function createDeliveryRouter(): Router {
  const router = Router()

  router.get('/zones', async (_req, res, next) => {
    try {
      const zones = await DeliveryZoneModel.find({ isActive: true })
        .sort({ feeMinor: 1, name: 1 })
        .lean()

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
        })),
      )
    } catch (error) {
      next(error)
    }
  })

  return router
}

export function createPublicSettingsRouter(): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      const settings = await getSettings()

      sendSuccess(res, {
        storeName: settings.storeName,
        tagline: settings.tagline,
        phone: settings.phone,
        altPhone: settings.altPhone ?? null,
        email: settings.email,
        addressLine: settings.addressLine,
        mapUrl: settings.mapUrl ?? null,
        socials: settings.socials ?? {},
        supportHours: settings.supportHours,
        maxCodMinor: settings.maxCodMinor,
        maintenanceMode: settings.maintenanceMode,
        announcementFallback: settings.announcementFallback ?? null,
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}
