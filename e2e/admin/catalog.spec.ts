import { expect, test } from '@playwright/test'
import { loginAsOwner } from '../helpers'

test.describe('admin catalogue', () => {
  test('the seeded product photography is visible in the product editor', async ({ page }) => {
    await loginAsOwner(page)

    await page.goto('/products')
    await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
    await expect(page.getByText('Groundnut Oil').first()).toBeVisible()

    await page.getByRole('link', { name: 'Edit Groundnut Oil' }).click()
    await expect(page).toHaveURL(/\/products\/[a-f\d]{24}\/edit$/)
    await expect(page.getByRole('heading', { name: /Edit Groundnut Oil/ })).toBeVisible()

    const imageUrl = page.getByLabel('Image 1 URL')
    await expect(imageUrl).toHaveValue(/\/media\/products\/groundnut-oil\.jpg$/)
    await expect(page.getByLabel('Image 1 alt text')).toHaveValue('Peanuts ready for cold pressing')

    await page.goto('/inventory')
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible()
    await expect(page.getByText('GNO-500').first()).toBeVisible()
  })
})
