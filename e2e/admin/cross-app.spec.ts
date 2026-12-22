import type { APIRequestContext } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { API_URL, loginAsOwner, ownerToken, STOREFRONT_URL } from '../helpers'

async function findAnnouncementId(
  request: APIRequestContext,
  message: string,
): Promise<string | null> {
  const token = await ownerToken(request)
  const response = await request.get(`${API_URL}/admin/content/announcements`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  expect(response.ok()).toBe(true)

  const body = (await response.json()) as {
    data: Array<{ id: string; message: string }>
  }

  return body.data.find((entry) => entry.message === message)?.id ?? null
}

async function deleteAnnouncement(request: APIRequestContext, message: string): Promise<void> {
  const id = await findAnnouncementId(request, message)

  if (id === null) {
    return
  }

  const token = await ownerToken(request)
  const response = await request.delete(`${API_URL}/admin/content/announcements/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  expect(response.ok()).toBe(true)
}

test.describe('cross-app integration', () => {
  test('an announcement published in the admin appears in the storefront header', async ({
    page,
    request,
  }) => {
    const message = `E2E harvest notice ${Date.now()}`

    try {
      await loginAsOwner(page)
      await page.goto('/content')
      await expect(page.getByRole('heading', { level: 1, name: 'Content' })).toBeVisible()

      await page.getByRole('button', { name: 'Announcements', exact: true }).click()
      await page.getByRole('button', { name: 'New announcement' }).click()
      await page.getByLabel('Message').fill(message)
      await page.getByLabel('Placement').selectOption('HEADER')
      await page.getByRole('button', { name: 'Save announcement' }).click()

      // The admin list reloads from the API; wait for the saved row, not the
      // transient toast, so the assertion is stable on slower machines.
      await expect(page.getByText(message)).toBeVisible()

      // The storefront reads the active announcement from the same API.
      await page.goto(`${STOREFRONT_URL}/`)
      await expect(page.getByText(message)).toBeVisible()
    } finally {
      await deleteAnnouncement(request, message)
    }
  })
})
