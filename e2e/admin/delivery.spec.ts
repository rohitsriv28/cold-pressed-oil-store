import { expect, test } from '@playwright/test'
import { loginAsOwner } from '../helpers'

test.describe('admin delivery zones', () => {
  test('shows city-targeted zones and their cities in the editor', async ({ page }) => {
    await loginAsOwner(page)

    await page.goto('/delivery-zones')
    await expect(page.getByRole('heading', { name: 'Delivery zones' })).toBeVisible()

    const row = page.getByRole('row', { name: /Birgunj Metropolitan City/ })
    await expect(row).toBeVisible()
    await expect(row).toContainText('Birgunj Municipality')

    await page.getByRole('button', { name: 'Edit Birgunj Metropolitan City' }).click()
    await expect(page.getByLabel('Districts')).toHaveValue('Parsa')
    await expect(page.getByLabel('Cities or municipalities (optional)')).toHaveValue(
      /Birgunj Municipality/,
    )
  })
})
