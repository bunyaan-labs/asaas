export const testUser = {
  email: 'e2e-admin@example.com',
  password: 'TestPassword123!',
  name: 'E2E Admin',
} as const

/**
 * Seeds the first admin user via Better Auth's HTTP sign-up endpoint against the
 * running app server so it shares the server's exact database instance (including
 * isolated in-memory MongoDB during E2E runs) and creates a valid credential account.
 *
 * When the database has no users yet, Asaas automatically promotes the first user
 * to an approved, email-verified admin.
 */
export async function seedTestUser(baseURL: string): Promise<void> {
  const origin = baseURL.replace(/\/+$/, '')
  const response = await fetch(`${origin}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
    },
    body: JSON.stringify({
      email: testUser.email,
      password: testUser.password,
      name: testUser.name,
      agreed: true,
    }),
  })

  if (response.ok) {
    return
  }

  const bodyText = await response.text().catch(() => '')
  // Allow idempotent re-runs against an existing E2E database.
  if (
    response.status === 400 ||
    response.status === 422 ||
    bodyText.includes('emailAlreadyExists') ||
    bodyText.toLowerCase().includes('already exists')
  ) {
    return
  }

  throw new Error(
    `Failed to seed E2E test user (${response.status} ${response.statusText}): ${bodyText}`,
  )
}

/**
 * No-op cleanup hook for isolated in-memory E2E runs (kept for backwards compatibility).
 */
export async function cleanupTestUser(): Promise<void> {
  // Intentionally left empty: E2E tests run against an isolated in-memory MongoDB
  // by default and must not delete users from a developer's shared database.
}
