import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('can load LiveKit demo hub, server connection guide, room creator, and calls page without runtime errors', async ({
    page,
  }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const hubRes = await page.goto('/')
    expect(hubRes).not.toBeNull()
    expect(hubRes!.status()).toBe(200)
    await expect(page.getByRole('heading', { name: /LiveKit Demo Hub/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /LiveKit Server Connection/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Create a Conference Room/i })).toBeVisible()

    const callsRes = await page.goto('/calls')
    expect(callsRes).not.toBeNull()
    expect(callsRes!.status()).toBe(200)
    await expect(page.getByRole('heading', { name: /1:1 Audio & Video Calls/i })).toBeVisible()

    expect(pageErrors).toEqual([])
  })
})
