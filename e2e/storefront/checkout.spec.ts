import type { CreatedOrder } from '../helpers'
import { expect, test } from '@playwright/test'
import { cancelOrder, lookupOrder, uniquePhone } from '../helpers'

test.describe('storefront checkout', () => {
  let created: CreatedOrder | null = null

  test.afterEach(async ({ request }) => {
    if (created !== null) {
      await cancelOrder(request, created)
      created = null
    }
  })

  test('a guest can buy an oil, see the confirmation and track the order', async ({
    page,
    request,
  }) => {
    const phone = uniquePhone()
    const fullName = 'Sita Gurung'

    await page.goto('/shop')
    await page.getByRole('link', { name: 'Groundnut Oil', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Groundnut Oil' })).toBeVisible()

    await page.getByRole('button', { name: /500 ml/ }).click()
    await page.getByRole('button', { name: /Add to cart/ }).click()

    await page.getByRole('link', { name: 'Cart, 1 items' }).click()
    await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible()
    await page.getByRole('link', { name: /Continue to checkout/ }).click()
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()

    await page.getByLabel('Recipient name').fill(fullName)
    await page.getByLabel('Mobile number').fill(phone)
    await page.getByLabel('District').fill('Kathmandu')
    await page.getByLabel('City or municipality').fill('Kathmandu')
    await page.getByLabel('Area or ward').fill('Baneshwor')
    await page.getByLabel('Street address').fill('E2E Marga 12')

    // The delivery fee is resolved from the seeded Kathmandu Valley zone.
    await expect(page.getByText(/Kathmandu Valley · .* days ·/)).toBeVisible()

    await page.getByRole('button', { name: /Place order/ }).click()
    await expect(page).toHaveURL(/\/order-confirmation$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Thank you, Sita')

    const orderNumber =
      (
        await page
          .getByText(/^SW-\d{8}-\d{4,}$/)
          .first()
          .textContent()
      )?.trim() ?? ''
    expect(orderNumber).toMatch(/^SW-\d{8}-\d{4,}$/)

    created = await lookupOrder(request, orderNumber, phone)

    await page.getByRole('link', { name: /Track this order/ }).click()
    await expect(page).toHaveURL(new RegExp(`/track\\?order=${orderNumber}`))
    await page.getByLabel('Mobile number').fill(phone)
    await page.getByRole('button', { name: /^Track$/ }).click()

    await expect(page.getByRole('heading', { name: orderNumber })).toBeVisible()
    await expect(page.getByText(fullName).first()).toBeVisible()
  })

  test('checkout shows free delivery inside Birgunj Metropolitan City', async ({ page }) => {
    await page.goto('/shop')
    await page.getByRole('link', { name: 'Groundnut Oil', exact: true }).click()
    await page.getByRole('button', { name: /500 ml/ }).click()
    await page.getByRole('button', { name: /Add to cart/ }).click()

    await page.getByRole('link', { name: 'Cart, 1 items' }).click()
    await page.getByRole('link', { name: /Continue to checkout/ }).click()
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()

    await page.getByLabel('District').fill('Parsa')
    await page.getByLabel('City or municipality').fill('Birgunj')

    await expect(
      page.getByText(/Birgunj Metropolitan City .* 1-2 days .* Free delivery/),
    ).toBeVisible()
    await expect(page.getByText('Free', { exact: true })).toBeVisible()
  })

  test('an empty cart redirects checkout to the catalogue', async ({ page }) => {
    await page.goto('/checkout')
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
    await page.getByRole('link', { name: 'Browse the oils' }).click()
    await expect(page).toHaveURL(/\/shop$/)
  })
})
