import type { PayloadRequest } from 'payload'
import { evaluateUserTwoFactorPolicy, type EvaluatedTwoFactorPolicy, type TwoFactorUserShape, type AuthSettingsTwoFactorShape } from '../twoFactorPolicy'
import {
  extractVerifiedSessionTokenFromCookies,
  hasVerifiedHubSsoSession,
  resolveAuthSecret,
} from '../twoFactorSsoBypass'
import { resolveTwoFactorPathsFromSettings } from '../twoFactorPaths'

/**
 * Resolves the authenticated Payload/Better Auth user AND active session token.
 * Falls back to `betterAuth.api.getSession` when `req.user` is not populated
 * and reloads the fresh document from `users` so `twoFactorEnabled` and
 * `twoFactorPolicy` reflect database state immediately after mutations.
 */
async function resolveSessionUserAndToken(
  req: PayloadRequest,
): Promise<{ user: Record<string, any> | null; sessionToken: string | null }> {
  const payload = req.payload
  let candidate: any = req.user ?? null
  let sessionToken: string | null = null

  if ((payload as any)?.betterAuth?.api?.getSession) {
    try {
      const session = await (payload as any).betterAuth.api.getSession({
        headers: req.headers,
      })
      if (typeof session?.session?.token === 'string' && session.session.token) {
        sessionToken = session.session.token
      }
      if (!candidate?.id && session?.user?.id) {
        candidate = session.user
      }
    } catch {
      // Ignore session resolution errors and fall back to req.user
    }
  }

  if (!candidate?.id) {
    return { user: null, sessionToken: null }
  }

  if (!sessionToken) {
    const secret = resolveAuthSecret(payload)
    if (secret) {
      sessionToken = await extractVerifiedSessionTokenFromCookies(req, payload, secret)
    }
  }

  if (payload && typeof payload.findByID === 'function') {
    try {
      const fresh = await payload.findByID({
        collection: 'users' as any,
        id: candidate.id,
        depth: 0,
        overrideAccess: true,
      })
      if (fresh) {
        return { user: fresh as Record<string, any>, sessionToken }
      }
    } catch {
      // Fall back to request/session user if DB reload is unavailable (e.g., mocked tests)
    }
  }

  return { user: candidate as Record<string, any>, sessionToken }
}

/**
 * Resolves the authenticated Payload/Better Auth user for custom endpoints.
 * Falls back to `betterAuth.api.getSession` when `req.user` is not populated
 * and reloads the fresh document from `users` so `twoFactorEnabled` and
 * `twoFactorPolicy` reflect database state immediately after mutations.
 */
export async function resolveRequestUser(req: PayloadRequest): Promise<Record<string, any> | null> {
  const { user } = await resolveSessionUserAndToken(req)
  return user
}

/**
 * Loads `auth-settings` safely with `overrideAccess: true`.
 */
export async function resolveAuthSettingsGlobal(
  req: PayloadRequest,
): Promise<AuthSettingsTwoFactorShape | null> {
  if (!req.payload || typeof req.payload.findGlobal !== 'function') {
    return null
  }

  try {
    const authSettings = await req.payload.findGlobal({
      slug: 'auth-settings' as any,
      overrideAccess: true,
    })
    return (authSettings as AuthSettingsTwoFactorShape) ?? null
  } catch {
    return null
  }
}

/**
 * Resolves a target user and evaluates their effective 2FA policy.
 */
export async function resolveUserTwoFactorContext(
  req: PayloadRequest,
  targetUserId?: string | number | null,
): Promise<{
  currentUser: Record<string, any> | null
  targetUser: Record<string, any> | null
  authSettings: AuthSettingsTwoFactorShape | null
  policy: EvaluatedTwoFactorPolicy
  ssoBypass: boolean
}> {
  const [{ user: currentUser, sessionToken }, authSettings] = await Promise.all([
    resolveSessionUserAndToken(req),
    resolveAuthSettingsGlobal(req),
  ])

  const isSelf =
    targetUserId === undefined ||
    targetUserId === null ||
    String(targetUserId).trim() === '' ||
    String(targetUserId) === String(currentUser?.id ?? '')

  let targetUser = currentUser
  if (!isSelf) {
    try {
      const found = await req.payload.findByID({
        collection: 'users' as any,
        id: targetUserId as any,
        depth: 0,
        overrideAccess: true,
      })
      targetUser = (found as Record<string, any>) ?? null
    } catch {
      targetUser = null
    }
  }

  const rawPolicy = evaluateUserTwoFactorPolicy({
    user: (targetUser ?? null) as TwoFactorUserShape | null,
    authSettings,
  })

  // Hub Super-Admin SSO logins enter the spoke Admin panel seamlessly without triggering 2FA
  // setup redirects on the spoke while leaving other users' inspections untouched.
  const ssoBypass =
    isSelf && currentUser?.id
      ? await hasVerifiedHubSsoSession({
          req,
          user: currentUser,
          activeSessionToken: sessionToken,
        })
      : false

  const policy: EvaluatedTwoFactorPolicy = ssoBypass
    ? {
        ...rawPolicy,
        requiredForUser: false,
        needsSetup: false,
        reason: 'multisites_hub_sso',
      }
    : rawPolicy

  return { currentUser, targetUser, authSettings, policy, ssoBypass }
}

/**
 * Verifies whether an authenticated server-action caller is allowed to execute
 * non-setup operations or must first complete mandatory 2FA enrollment.
 */
export async function enforceActionTwoFactorSetup(
  payload: any,
  requestHeaders: Headers | Record<string, any> | null | undefined,
): Promise<
  | { blocked: false }
  | { blocked: true; error: string; code: 'TWO_FACTOR_SETUP_REQUIRED'; setupPath: string }
> {
  try {
    const authRes =
      requestHeaders && typeof payload?.auth === 'function'
        ? await payload.auth({ headers: requestHeaders as any }).catch(() => null)
        : null
    const { currentUser, policy } = await resolveUserTwoFactorContext({
      payload,
      headers: requestHeaders,
      user: authRes?.user ?? null,
    } as any)

    if (!currentUser?.id || currentUser.mustResetPassword || !policy.needsSetup) {
      return { blocked: false }
    }

    let setupPath = '/two-factor/setup'
    if (payload && typeof payload.findGlobal === 'function') {
      try {
        const settings = (await payload.findGlobal({
          slug: 'settings' as any,
          depth: 0,
          overrideAccess: true,
        })) as any
        setupPath = resolveTwoFactorPathsFromSettings(settings).twoFactorSetupPath
      } catch {
        // use default setupPath
      }
    }

    return {
      blocked: true,
      code: 'TWO_FACTOR_SETUP_REQUIRED',
      setupPath,
      error: 'Two-factor authentication setup is required before performing this action.',
    }
  } catch {
    return { blocked: false }
  }
}
