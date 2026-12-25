import { defineConfig, devices } from '@playwright/test'

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
import 'dotenv/config'

const explicitBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim()
const port = Number.parseInt(process.env.PLAYWRIGHT_PORT || '3051', 10)
const baseURL = explicitBaseURL || `http://localhost:${port}`

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests/e2e',
  /* Generous timeout to accommodate cold Next.js dev route compilation */
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  ...(explicitBaseURL
    ? {}
    : {
        webServer: {
          command: `node ./node_modules/next/dist/bin/next dev --turbo --port ${port}`,
          url: `${baseURL}/api/maintenance-status`,
          timeout: 180_000,
          reuseExistingServer: false,
          stdout: 'pipe',
          stderr: 'pipe',
          env: {
            NODE_OPTIONS: '--no-deprecation --dns-result-order=ipv4first',
            NEXT_PUBLIC_SERVER_URL: baseURL,
            PAYLOAD_SECRET:
              process.env.PAYLOAD_SECRET || 'e2e-test-secret-change-me-32-chars!!',
            DATABASE_URL: process.env.PLAYWRIGHT_DATABASE_URL ?? '',
            SMTP_HOST: '',
            ADMIN_LOGIN_PROTECTION: '',
          },
        },
      }),
})
