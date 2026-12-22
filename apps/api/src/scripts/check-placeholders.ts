import { PLACEHOLDER_MARKERS } from '@swarika/shared'
import { loadConfig } from '../config/env.ts'
import { connectDatabase, disconnectDatabase } from '../db/mongo.ts'
import { ProductModel } from '../models/catalog.ts'
import { ContentPageModel, FaqModel, TestimonialModel } from '../models/content.ts'
import { SettingsModel } from '../models/settings.ts'

/**
 * Production deploy guard. Fails the build while any editable content still
 * contains sample copy, so placeholder text cannot reach customers.
 */

const markers = [...PLACEHOLDER_MARKERS, '+9779800000000', 'sample customer', 'replace every field']

function findMarker(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null
  }

  const lower = value.toLowerCase()

  return markers.find((marker) => lower.includes(marker.toLowerCase())) ?? null
}

const config = loadConfig()

await connectDatabase(config.mongoUri, { autoIndex: false })

const failures: string[] = []

const settings = await SettingsModel.findById('store').lean()

if (settings !== null) {
  for (const [field, value] of Object.entries({
    phone: settings.phone,
    email: settings.email,
    addressLine: settings.addressLine,
    tagline: settings.tagline,
  })) {
    const marker = findMarker(String(value ?? ''))

    if (marker !== null) {
      failures.push(`settings.${field} contains "${marker}"`)
    }
  }
}

const pages = await ContentPageModel.find().lean()

for (const page of pages) {
  const marker = findMarker(page.body)

  if (marker !== null) {
    failures.push(`page "${page.slug}" contains "${marker}"`)
  }
}

const faqs = await FaqModel.find().lean()

for (const faq of faqs) {
  const marker = findMarker(`${faq.question} ${faq.answer}`)

  if (marker !== null) {
    failures.push(`FAQ "${faq.question.slice(0, 40)}" contains "${marker}"`)
  }
}

const testimonials = await TestimonialModel.find().lean()

for (const testimonial of testimonials) {
  const marker = findMarker(`${testimonial.name} ${testimonial.quote}`)

  if (marker !== null) {
    failures.push(`testimonial "${testimonial.name}" contains "${marker}"`)
  }
}

const products = await ProductModel.find().lean()

for (const product of products) {
  const marker = findMarker(`${product.name} ${product.shortDescription} ${product.description}`)

  if (marker !== null) {
    failures.push(`product "${product.slug}" contains "${marker}"`)
  }
}

await disconnectDatabase()

if (failures.length > 0) {
  process.stderr.write(`Placeholder content detected (${failures.length}):\n`)
  for (const failure of failures) {
    process.stderr.write(`- ${failure}\n`)
  }
  process.stderr.write('\nReplace this content in the admin panel before deploying.\n')
  process.exit(1)
}

process.stdout.write('No placeholder content detected.\n')
