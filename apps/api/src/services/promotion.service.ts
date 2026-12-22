import { AppError } from '../http/errors.ts'
import { OrderModel } from '../models/order.ts'
import { PromoCodeModel } from '../models/promotion.ts'

export interface PromoApplication {
  code: string
  discountMinor: number
}

/**
 * Validates a promo code against the subtotal, dates, global usage and the
 * signed-in customer's own usage. Fixed discounts are capped at the subtotal.
 */
export async function validatePromo(
  rawCode: string,
  subtotalMinor: number,
  userId?: string,
): Promise<PromoApplication> {
  const code = rawCode.trim().toUpperCase()
  const promo = await PromoCodeModel.findOne({ code, isActive: true })

  if (promo === null) {
    throw AppError.badRequest('This promo code is not valid.', {
      code: ['This promo code is not valid.'],
    })
  }

  const now = new Date()

  if (promo.startsAt > now) {
    throw AppError.badRequest('This promo code is not active yet.', {
      code: ['This promo code is not active yet.'],
    })
  }

  if (promo.endsAt !== null && promo.endsAt !== undefined && promo.endsAt < now) {
    throw AppError.badRequest('This promo code has expired.', {
      code: ['This promo code has expired.'],
    })
  }

  if (
    promo.usageLimit !== null &&
    promo.usageLimit !== undefined &&
    promo.usedCount >= promo.usageLimit
  ) {
    throw AppError.badRequest('This promo code has reached its usage limit.', {
      code: ['This promo code has reached its usage limit.'],
    })
  }

  if (subtotalMinor < promo.minSubtotalMinor) {
    throw AppError.badRequest('Your order does not meet the minimum for this code.', {
      code: ['Your order does not meet the minimum for this code.'],
    })
  }

  if (userId !== undefined && promo.perCustomerLimit > 0) {
    const used = await OrderModel.countDocuments({
      userId,
      promoCode: code,
      status: { $nin: ['CANCELLED', 'RETURNED'] },
    })

    if (used >= promo.perCustomerLimit) {
      throw AppError.badRequest('You have already used this promo code.', {
        code: ['You have already used this promo code.'],
      })
    }
  }

  const rawDiscount =
    promo.discountType === 'PERCENTAGE'
      ? Math.round((subtotalMinor * promo.value) / 100)
      : promo.value

  const discountMinor = Math.min(
    rawDiscount,
    promo.maxDiscountMinor ?? Number.MAX_SAFE_INTEGER,
    subtotalMinor,
  )

  return { code: promo.code, discountMinor }
}
