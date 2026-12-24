import { defineConfig, devices } from '@playwright/test'

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
import 'dotenv/config'

const explicitBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim()
const port = Number.parseInt(process.env.PLAYWRIGHT_PORT || '3031', 10)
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
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Keep tests sequential against the single dev server and in-memory database */
  workers: 1,
  /* Reporter to use. Never auto-open the HTML report so CLI/Turbo runs exit cleanly. */
  reporter: [['list'], ['html', { open: 'never' }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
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
            // Use an isolated in-memory MongoDB by default so E2E tests never mutate
            // a developer's configured remote database or trigger admin emails.
            DATABASE_URL: process.env.PLAYWRIGHT_DATABASE_URL ?? '',
            SMTP_HOST: '',
            MULTISITES_ENABLED: 'false',
            ADMIN_LOGIN_PROTECTION: '',
          },
        },
      }),
})
