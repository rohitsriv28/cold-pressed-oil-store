import { expect, test } from '@playwright/test'
import { API_URL, TEST_CUSTOMER } from '../helpers'

test.describe('storefront customer account', () => {
  test('a customer can register or sign in and sign out again', async ({ page, request }) => {
    // The suite is repeatable: register the fixture customer the first time and
    // sign in with the same credentials afterwards.
    const probe = await request.post(`${API_URL}/auth/login`, {
      data: { phone: TEST_CUSTOMER.phone, password: TEST_CUSTOMER.password },
    })

    if (probe.ok()) {
      await page.goto('/login')
      await page.getByLabel('Mobile number').fill(TEST_CUSTOMER.phone)
      await page.getByLabel('Password').fill(TEST_CUSTOMER.password)
      await page.getByRole('button', { name: 'Sign in' }).click()
    } else {
      await page.goto('/register')
      await page.getByLabel('Full name').fill(TEST_CUSTOMER.fullName)
      await page.getByLabel('Mobile number').fill(TEST_CUSTOMER.phone)
      await page.getByLabel(/^Password\b/).fill(TEST_CUSTOMER.password)
      await page.getByLabel('Confirm password').fill(TEST_CUSTOMER.password)
      await page.getByRole('button', { name: /Create account/ }).click()
    }

    await expect(page).toHaveURL(/\/account/)
    await expect(
      page.getByRole('heading', { level: 1, name: TEST_CUSTOMER.fullName }),
    ).toBeVisible()

    await page
      .getByRole('navigation', { name: 'Account sections' })
      .getByRole('button', { name: 'Password' })
      .click()
    await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible()

    await page.getByRole('button', { name: /Sign out/ }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  })
})
