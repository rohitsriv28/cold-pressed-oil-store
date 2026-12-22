import { Types } from 'mongoose'
import { hashPassword } from '../../src/lib/crypto.ts'
import { CategoryModel, ProductModel } from '../../src/models/catalog.ts'
import { DeliveryZoneModel } from '../../src/models/delivery.ts'
import { PromoCodeModel } from '../../src/models/promotion.ts'
import { SettingsModel } from '../../src/models/settings.ts'
import { UserModel } from '../../src/models/user.ts'

export const OWNER_PHONE = '+9779800000011'
export const OWNER_PASSWORD = 'owner-password-123'
export const CUSTOMER_PHONE = '+9779812345678'
export const CUSTOMER_PASSWORD = 'customer-password-123'
export const DISTRICT = 'Parsa'

export interface Fixtures {
  ownerId: string
  categoryId: string
  productId: string
  variantId: string
  otherVariantId: string
  zoneId: string
  cityZoneId: string
}

/** Minimal but complete reference data for integration tests. */
export async function createFixtures(): Promise<Fixtures> {
  const owner = await UserModel.create({
    phone: OWNER_PHONE,
    passwordHash: await hashPassword(OWNER_PASSWORD),
    fullName: 'Test Owner',
    role: 'OWNER',
    status: 'ACTIVE',
    passwordChangedAt: new Date(),
  })

  await SettingsModel.create({
    _id: 'store',
    storeName: 'Swarika Test',
    phone: '+9779800000022',
    email: 'store@swarika.test',
    addressLine: 'Test address, Birgunj',
    maxCodMinor: 200_000,
    lowStockThreshold: 5,
    invoicePrefix: 'SW',
  })

  const category = await CategoryModel.create({
    name: 'Groundnut Oil',
    slug: 'groundnut-oil',
    isActive: true,
  })

  const product = await ProductModel.create({
    name: 'Groundnut Oil',
    slug: 'groundnut-oil',
    shortDescription: 'Cold-pressed groundnut oil for daily cooking.',
    description: 'A test product used by the integration suite for end-to-end order flows.',
    categoryId: category._id,
    images: [
      {
        url: '/images/products/groundnut-oil.jpg',
        alt: 'Peanuts ready for cold pressing',
        displayOrder: 0,
      },
    ],
    variants: [
      { sku: 'GNO-500', label: '500 ml', sizeMl: 500, priceMinor: 45_000, onHand: 10, reserved: 0 },
      {
        sku: 'GNO-1000',
        label: '1 litre',
        sizeMl: 1000,
        priceMinor: 85_000,
        onHand: 5,
        reserved: 0,
      },
    ],
    isActive: true,
    isFeatured: true,
  })

  const zone = await DeliveryZoneModel.create({
    name: 'Madhesh',
    districts: [DISTRICT],
    feeMinor: 15_000,
    freeDeliveryThresholdMinor: 400_000,
    codEnabled: true,
    estimatedDays: '2-4',
    isActive: true,
  })

  const cityZone = await DeliveryZoneModel.create({
    name: 'Birgunj Metropolitan City',
    districts: [DISTRICT],
    cities: [
      'Birgunj',
      'Birganj',
      'Birgunj Metropolitan City',
      'Birgunj Municipality',
      'Birgunj Nagar Palika',
    ],
    feeMinor: 0,
    codEnabled: true,
    estimatedDays: '1-2',
    isActive: true,
  })

  await PromoCodeModel.create({
    code: 'TEST10',
    discountType: 'PERCENTAGE',
    value: 10,
    minSubtotalMinor: 100_000,
    maxDiscountMinor: 50_000,
    startsAt: new Date(Date.now() - 60_000),
    perCustomerLimit: 2,
    isActive: true,
  })

  return {
    ownerId: owner.id,
    categoryId: category.id,
    productId: product.id,
    variantId: (product.variants[0]?._id as Types.ObjectId).toString(),
    otherVariantId: (product.variants[1]?._id as Types.ObjectId).toString(),
    zoneId: zone.id,
    cityZoneId: cityZone.id,
  }
}

export function checkoutPayload(variantId: string, quantity = 2): Record<string, unknown> {
  return {
    items: [{ variantId, quantity }],
    address: {
      fullName: 'Sita Sharma',
      phone: '9812345678',
      province: 'Madhesh',
      district: DISTRICT,
      city: 'Pokhariya',
      area: 'Ward 12',
      street: 'Main Road, near the clock tower',
      landmark: 'Opposite the school',
    },
  }
}
