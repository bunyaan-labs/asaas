import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'

export interface LoginOptions {
  page: Page
  serverURL?: string
  user: {
    email: string
    password: string
  }
}

/**
 * Logs the user into the admin panel via the Asaas Better Auth login page.
 */
export async function login({ page, serverURL = '', user }: LoginOptions): Promise<void> {
  const prefix = serverURL.replace(/\/+$/, '')
  await page.goto(`${prefix}/admin/login`)

  await page.fill('#email', user.email)
  await page.fill('#password', user.password)
  await page.click('button[type="submit"]')

  await page.waitForURL(/\/admin\/?$/)

  const dashboardHeading = page.getByRole('heading', { name: /Admin Dashboard|لوحة التحكم/i })
  await expect(dashboardHeading).toBeVisible()
}
