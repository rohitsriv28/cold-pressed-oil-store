import { normalizeNepalPhone } from '@swarika/shared'
import { loadConfig } from '../config/env.ts'
import { connectDatabase, disconnectDatabase } from '../db/mongo.ts'
import { hashPassword } from '../lib/crypto.ts'
import { CategoryModel, ProductModel } from '../models/catalog.ts'
import { ContentPageModel, FaqModel, TestimonialModel } from '../models/content.ts'
import { DeliveryZoneModel } from '../models/delivery.ts'
import { PromoCodeModel } from '../models/promotion.ts'
import { SettingsModel } from '../models/settings.ts'
import { UserModel } from '../models/user.ts'

/**
 * Idempotent seed. Creates the owner account, reference categories, delivery
 * zones, legal pages and clearly-marked sample catalogue content so every
 * admin screen can be exercised before real data exists.
 *
 * Owner credentials are read from OWNER_PHONE and OWNER_PASSWORD and are never
 * hard-coded. Re-running updates the owner password deliberately.
 */

const config = loadConfig()

const ownerPhone = process.env.OWNER_PHONE
const ownerPassword = process.env.OWNER_PASSWORD

if (ownerPhone === undefined || ownerPassword === undefined) {
  process.stderr.write('OWNER_PHONE and OWNER_PASSWORD must be set to seed the owner account.\n')
  process.exit(1)
}

await connectDatabase(config.mongoUri, { autoIndex: true })

const phone = normalizeNepalPhone(ownerPhone)
const existingOwner = await UserModel.findOne({ phone })

if (existingOwner === null) {
  await UserModel.create({
    phone,
    passwordHash: await hashPassword(ownerPassword),
    fullName: 'Store Owner',
    role: 'OWNER',
    status: 'ACTIVE',
    passwordChangedAt: new Date(),
  })
  process.stdout.write('Created owner account.\n')
} else {
  existingOwner.role = 'OWNER'
  existingOwner.status = 'ACTIVE'
  existingOwner.passwordHash = await hashPassword(ownerPassword)
  existingOwner.passwordChangedAt = new Date()
  await existingOwner.save()
  process.stdout.write('Updated owner account.\n')
}

await SettingsModel.findByIdAndUpdate(
  'store',
  {
    $set: {
      storeName: 'Swarika',
      tagline: 'Pure cold-pressed oils, bottled in small batches in Nepal.',
      phone: '+9779800000000',
      email: 'hello@swarika.example.com',
      addressLine: 'Townhall, Birgunj, Madhesh, Nepal',
      supportHours: 'Sunday to Saturday, 09:00-18:00',
      maxCodMinor: 1_000_000,
      lowStockThreshold: 10,
      invoicePrefix: 'SW',
      maintenanceMode: false,
    },
  },
  { upsert: true, setDefaultsOnInsert: true },
)

const categories = [
  {
    name: 'Cold-Pressed Oils',
    slug: 'cold-pressed-oils',
    description: 'Single-ingredient oils pressed without heat or chemicals.',
    displayOrder: 1,
  },
  {
    name: 'Cooking Oils',
    slug: 'cooking-oils',
    description: 'Everyday oils for Nepali kitchens.',
    displayOrder: 2,
  },
  {
    name: 'Wellness Oils',
    slug: 'wellness-oils',
    description: 'Traditional oils for hair, skin and daily rituals.',
    displayOrder: 3,
  },
  {
    name: 'Gift Sets',
    slug: 'gift-sets',
    description: 'Curated sets for gifting and festivals.',
    displayOrder: 4,
  },
]

for (const category of categories) {
  await CategoryModel.updateOne(
    { slug: category.slug },
    { $setOnInsert: { ...category, isActive: true } },
    { upsert: true },
  )
}

const zones = [
  {
    name: 'Birgunj Metropolitan City',
    districts: ['Parsa'],
    cities: [
      'Birgunj',
      'Birganj',
      'Birgunj Metropolitan City',
      'Birgunj Municipality',
      'Birgunj Nagar Palika',
    ],
    feeMinor: 0,
    estimatedDays: '1-2',
  },
  {
    name: 'Kathmandu Valley',
    districts: ['Kathmandu', 'Lalitpur', 'Bhaktapur'],
    feeMinor: 10_000,
    freeDeliveryThresholdMinor: 300_000,
    estimatedDays: '1-2',
  },
  {
    name: 'Madhesh',
    districts: [
      'Parsa',
      'Bara',
      'Rautahat',
      'Sarlahi',
      'Dhanusha',
      'Mahottari',
      'Siraha',
      'Saptari',
    ],
    feeMinor: 15_000,
    freeDeliveryThresholdMinor: 400_000,
    estimatedDays: '2-4',
  },
  {
    name: 'Major cities',
    districts: ['Kaski', 'Rupandehi', 'Chitwan', 'Banke', 'Sunsari', 'Morang', 'Jhapa'],
    feeMinor: 20_000,
    freeDeliveryThresholdMinor: 500_000,
    estimatedDays: '3-5',
  },
]

for (const zone of zones) {
  await DeliveryZoneModel.updateOne(
    { name: zone.name },
    { $setOnInsert: { ...zone, codEnabled: true, isActive: true } },
    { upsert: true },
  )
}

const pages = [
  {
    slug: 'about',
    title: 'Our story',
    type: 'ABOUT',
    body: [
      'Swarika began with a simple idea: good oil needs nothing added to it.',
      'We press single ingredients in small batches and bottle them without refining, deodorising or chemical extraction. Every jar carries the harvest it came from, the date it was pressed and the hands that made it.',
      'This is placeholder copy. Replace it with the founder story, pressing process, village partnerships and photographs through the admin panel before launch.',
    ].join('\n\n'),
  },
  {
    slug: 'shipping-policy',
    title: 'Shipping and delivery',
    type: 'POLICY',
    body: [
      'We deliver across Nepal through our courier partners, with free delivery inside Birgunj Metropolitan City. Elsewhere, delivery charges and free-delivery thresholds depend on the district and are shown at checkout before you order.',
      'Orders are usually dispatched within one to two business days. Delivery estimates are shown at checkout and are confirmed by phone when your order is packed.',
      'Placeholder policy. Confirm courier partners, dispatch cut-offs, remote-area surcharges and timelines, then update this page through the admin panel.',
    ].join('\n\n'),
  },
  {
    slug: 'return-policy',
    title: 'Returns and refunds',
    type: 'POLICY',
    body: [
      'Because we sell food, opened bottles cannot be returned. If a bottle arrives damaged or the wrong item was delivered, contact us within 48 hours with photographs of the package and we will arrange a replacement.',
      'Placeholder policy. Confirm the return window, replacement process and refund method with the owner before launch.',
    ].join('\n\n'),
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy policy',
    type: 'LEGAL',
    body: [
      'We collect only the information needed to take and deliver your order: your name, phone number, delivery address and order history. We do not sell your data and we do not use third-party advertising trackers.',
      'Placeholder policy. Have the final text reviewed for Nepalese data-protection requirements before launch.',
    ].join('\n\n'),
  },
  {
    slug: 'terms',
    title: 'Terms of service',
    type: 'LEGAL',
    body: [
      'By placing an order you confirm that the delivery details you provide are accurate and that you are able to pay the cash-on-delivery amount when the order arrives.',
      'Placeholder terms. Have the final text reviewed before launch.',
    ].join('\n\n'),
  },
]

for (const page of pages) {
  await ContentPageModel.updateOne(
    { slug: page.slug },
    { $setOnInsert: { ...page, isPublished: true } },
    { upsert: true },
  )
}

const faqs = [
  {
    question: 'How is cold-pressed oil different from refined oil?',
    answer:
      'Cold pressing extracts oil mechanically at low temperature, so the natural aroma, colour and nutrients stay in the bottle. Refining uses heat and solvents to make a neutral, longer-lasting oil. Placeholder answer - confirm the exact wording with the owner.',
    displayOrder: 1,
  },
  {
    question: 'Where do you deliver and what does it cost?',
    answer:
      'We deliver across Nepal. Delivery is free within Birgunj Metropolitan City; a delivery fee applies elsewhere in Madhesh and other serviceable districts, and free-delivery thresholds are shown at checkout before payment. Placeholder answer - confirm zones and fees.',
    displayOrder: 2,
  },
  {
    question: 'How should I store my oil?',
    answer:
      'Keep bottles in a cool, dark place with the cap tightly closed. Use a dry spoon and finish within the recommended period after opening. Placeholder answer - confirm shelf life.',
    displayOrder: 3,
  },
  {
    question: 'Can I pay cash on delivery?',
    answer:
      'Yes. Every order is currently cash on delivery. Please keep the exact amount ready for the courier. Placeholder answer - confirm limits and any advance-payment rules.',
    displayOrder: 4,
  },
]

for (const faq of faqs) {
  await FaqModel.updateOne(
    { question: faq.question },
    { $setOnInsert: { ...faq, isPublished: true } },
    { upsert: true },
  )
}

await TestimonialModel.updateOne(
  { name: 'Sample customer' },
  {
    $setOnInsert: {
      name: 'Sample customer',
      location: 'Kathmandu',
      quote: 'This is placeholder social proof. Replace with a real, consented customer quote.',
      rating: 5,
      displayOrder: 1,
      isPublished: false,
    },
  },
  { upsert: true },
)

const oilsCategory = await CategoryModel.findOne({ slug: 'cold-pressed-oils' })

const sampleProducts = [
  {
    name: 'Groundnut Oil',
    slug: 'groundnut-oil',
    shortDescription:
      'Placeholder product. Replace with the real groundnut oil description, price and photographs.',
    description:
      'This placeholder product exists so the catalogue, cart, checkout and invoice flows can be exercised end to end. Replace every field with the real product before launch.',
    categoryId: oilsCategory?._id,
    badges: ['Cold-pressed'],
    images: [
      {
        url: `${config.publicUrl}/media/products/groundnut-oil.jpg`,
        alt: 'Peanuts ready for cold pressing',
        displayOrder: 0,
      },
    ],
    benefits: ['Placeholder benefit one', 'Placeholder benefit two'],
    variants: [
      { sku: 'GNO-500', label: '500 ml', sizeMl: 500, priceMinor: 45_000, onHand: 40 },
      { sku: 'GNO-1000', label: '1 litre', sizeMl: 1000, priceMinor: 85_000, onHand: 25 },
    ],
  },
  {
    name: 'Mustard Oil',
    slug: 'mustard-oil',
    shortDescription:
      'Placeholder product. Replace with the real mustard oil description, price and photographs.',
    description:
      'This placeholder product exists so the catalogue, cart, checkout and invoice flows can be exercised end to end. Replace every field with the real product before launch.',
    categoryId: oilsCategory?._id,
    badges: ['Cold-pressed', 'Traditional'],
    images: [
      {
        url: `${config.publicUrl}/media/products/mustard-oil.jpg`,
        alt: 'Black mustard seeds used for cold-pressed mustard oil',
        displayOrder: 0,
      },
    ],
    benefits: ['Placeholder benefit one', 'Placeholder benefit two'],
    variants: [
      { sku: 'MSO-500', label: '500 ml', sizeMl: 500, priceMinor: 38_000, onHand: 35 },
      { sku: 'MSO-1000', label: '1 litre', sizeMl: 1000, priceMinor: 70_000, onHand: 20 },
    ],
  },
  {
    name: 'Coconut Oil',
    slug: 'coconut-oil',
    shortDescription:
      'Placeholder product. Replace with the real coconut oil description, price and photographs.',
    description:
      'This placeholder product exists so the catalogue, cart, checkout and invoice flows can be exercised end to end. Replace every field with the real product before launch.',
    categoryId: oilsCategory?._id,
    badges: ['Cold-pressed'],
    images: [
      {
        url: `${config.publicUrl}/media/products/coconut-oil.jpg`,
        alt: 'Halved coconuts beside a bottle of cold-pressed coconut oil',
        displayOrder: 0,
      },
    ],
    benefits: ['Placeholder benefit one', 'Placeholder benefit two'],
    variants: [
      { sku: 'CNO-250', label: '250 ml', sizeMl: 250, priceMinor: 30_000, onHand: 30 },
      { sku: 'CNO-500', label: '500 ml', sizeMl: 500, priceMinor: 55_000, onHand: 18 },
    ],
  },
]

for (const product of sampleProducts) {
  if (product.categoryId === undefined) {
    continue
  }

  const existing = await ProductModel.findOne({ slug: product.slug })

  if (existing === null) {
    const created = await ProductModel.create({
      ...product,
      variants: product.variants.map((variant) => ({
        ...variant,
        reserved: 0,
        isActive: true,
      })),
      isActive: true,
      isFeatured: true,
    })

    await ProductModel.updateOne(
      { _id: created._id },
      [
        {
          $set: {
            availableStock: {
              $sum: {
                $map: {
                  input: '$variants',
                  as: 'variant',
                  in: { $max: [{ $subtract: ['$$variant.onHand', '$$variant.reserved'] }, 0] },
                },
              },
            },
            priceFromMinor: {
              $min: {
                $map: {
                  input: '$variants',
                  as: 'variant',
                  in: '$$variant.priceMinor',
                },
              },
            },
          },
        },
      ],
      { updatePipeline: true },
    )
    process.stdout.write(`Created sample product: ${product.name}\n`)
  } else if (existing.images.some((image) => image.url.startsWith('/images/'))) {
    // Replace the original illustrated placeholders with the shipped photography.
    await ProductModel.updateOne({ _id: existing._id }, { $set: { images: product.images } })
    process.stdout.write(`Updated sample product imagery: ${product.name}\n`)
  }
}

await PromoCodeModel.updateOne(
  { code: 'WELCOME10' },
  {
    $setOnInsert: {
      code: 'WELCOME10',
      description: 'Placeholder welcome offer. Review before launch.',
      discountType: 'PERCENTAGE',
      value: 10,
      minSubtotalMinor: 100_000,
      maxDiscountMinor: 50_000,
      startsAt: new Date(),
      perCustomerLimit: 1,
      isActive: false,
    },
  },
  { upsert: true },
)

process.stdout.write('Seed complete.\n')

await disconnectDatabase()
