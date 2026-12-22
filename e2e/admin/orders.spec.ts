import type { CreatedOrder } from '../helpers'
import { expect, test } from '@playwright/test'
import {
  cancelOrder,
  createGuestOrder,
  loginAsOwner,
  STOREFRONT_URL,
  uniqueName,
  uniquePhone,
} from '../helpers'

test.describe('admin order operations', () => {
  let created: CreatedOrder | null = null

  test.afterEach(async ({ request }) => {
    if (created !== null) {
      await cancelOrder(request, created)
      created = null
    }
  })

  test('the owner can find an order, confirm it and download its invoice', async ({
    page,
    request,
  }) => {
    const customer = uniqueName()
    const phone = uniquePhone()
    created = await createGuestOrder(request, { fullName: customer, phone })

    await loginAsOwner(page)

    await page.goto('/orders')
    await page.getByLabel('Search orders').fill(created.orderNumber)
    await page.getByRole('button', { name: 'Apply' }).click()

    const orderLink = page.getByRole('link', { name: created.orderNumber })
    await expect(orderLink).toBeVisible()
    await orderLink.click()

    await expect(page.getByRole('heading', { level: 1, name: created.orderNumber })).toBeVisible()
    await expect(page.getByText(customer).first()).toBeVisible()

    await page.getByLabel('New status').selectOption({ label: 'Confirmed' })
    await page.getByRole('button', { name: 'Update status' }).click()

    await expect(page.getByText('Order marked confirmed.')).toBeVisible()
    await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible()

    // Recording cash posts to /payment (not PATCH) and marks the order collected.
    await page.getByRole('button', { name: 'Record payment' }).click()
    const paymentDialog = page.getByRole('dialog', { name: 'Record a cash payment' })
    await paymentDialog.getByLabel('Amount received (NPR)').fill('550')
    await paymentDialog.getByRole('button', { name: 'Record payment' }).click()
    await expect(page.getByText('Payment recorded.')).toBeVisible()
    await expect(page.getByText('collected', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)

    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Invoice/ }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/\.pdf$/i)

    // The status change made in the admin is immediately visible to the customer.
    await page.goto(`${STOREFRONT_URL}/track?order=${created.orderNumber}`)
    await page.getByLabel('Mobile number').fill(phone)
    await page.getByRole('button', { name: /^Track$/ }).click()
    await expect(page.getByRole('heading', { name: created.orderNumber })).toBeVisible()
    await expect(page.getByText('Confirmed', { exact: true }).first()).toBeVisible()
  })
})
