import { expect, test } from '@playwright/test'

test.describe('storefront browsing', () => {
  test('home page renders the live catalogue and hero photography', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toContainText(/oil/i)
    await expect(page.getByRole('img', { name: /cold-pressed oil glowing/i })).toBeVisible()

    // Featured products come from the seeded API, not a hard-coded list.
    const featured = page.getByRole('heading', { name: 'Groundnut Oil' })
    await expect(featured).toBeVisible()

    await page.getByRole('link', { name: 'Shop the oils' }).click()
    await expect(page).toHaveURL(/\/shop$/)
    await expect(page.getByRole('heading', { name: 'All oils' })).toBeVisible()
  })

  test('search narrows the catalogue and the product page shows stock and sizes', async ({
    page,
  }) => {
    await page.goto('/shop')

    await page.getByPlaceholder('Search groundnut, mustard, coconut...').fill('mustard')
    await page.getByRole('button', { name: 'Search', exact: true }).click()

    await expect(page).toHaveURL(/[?&]q=mustard/)
    await expect(page.getByRole('heading', { name: 'Mustard Oil' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Groundnut Oil' })).toHaveCount(0)

    await page.getByRole('link', { name: 'Mustard Oil', exact: true }).first().click()

    await expect(page.getByRole('heading', { level: 1, name: 'Mustard Oil' })).toBeVisible()
    await expect(page.getByRole('img', { name: /black mustard seeds/i }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /500 ml/ })).toBeEnabled()
    await expect(page.getByRole('button', { name: /Add to cart/ })).toBeVisible()
  })
})
