import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('can load homepage without runtime errors', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const response = await page.goto('/')
    // On a fresh unseeded database the homepage may render the branded 404 page;
    // any non-5xx response confirms Next.js + Payload SSR completed cleanly.
    expect(response).not.toBeNull()
    expect(response!.status()).toBeLessThan(500)
    await expect(page.locator('body')).toBeVisible()
    await expect(page).toHaveTitle(/Asaas|Page Not Found/i)
    expect(pageErrors).toEqual([])
  })
})
