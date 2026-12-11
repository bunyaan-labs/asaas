import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { deleteSessionCookie } from 'better-auth/cookies'
import { generateRandomString } from 'better-auth/crypto'
import { getPayload } from 'payload'
import {
  evaluateUserTwoFactorPolicy,
  type AuthSettingsTwoFactorShape,
  type TwoFactorUserShape,
} from './twoFactorPolicy'
import {
  hasVerifiedHubSsoSession,
  MULTISITES_SSO_BYPASS_COOKIE_SUFFIX,
} from './twoFactorSsoBypass'
import { extractSafeRedirectFromSearch, normalizeToSafeInternalRedirect } from './redirectSafety'
import { matchesPathPrefix, resolveTwoFactorPathsFromSettings } from './twoFactorPaths'

// Must match Better Auth's built-in plugin cookie name (`two-factor/constant.mjs`).
const TWO_FACTOR_COOKIE_NAME = 'two_factor'
const TWO_FACTOR_COOKIE_MAX_AGE = 60 * 5

const TWO_FACTOR_SETUP_LOCKED_PATHS = [
  '/change-password',
  '/set-password',
  '/update-user',
  '/change-email',
  '/delete-user',
  '/link-social',
  '/unlink-account',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
]

async function getPayloadClient() {
  const config = await import('@payload-config').then((m) => m.default)
  return getPayload({ config })
}

async function resolvePolicyContextForUserId(userId: string | number, ctx?: any) {
  const payload = await getPayloadClient()
  const [authSettings, fullUser] = await Promise.all([
    payload.findGlobal({
      slug: 'auth-settings',
      overrideAccess: true,
    }) as Promise<AuthSettingsTwoFactorShape | null>,
    payload.findByID({
      collection: 'users',
      id: String(userId),
      depth: 0,
      overrideAccess: true,
    }) as Promise<TwoFactorUserShape | null>,
  ])
  const rawPolicy = evaluateUserTwoFactorPolicy({ user: fullUser, authSettings })
  const sessionToken = ctx?.context?.session?.session?.token || undefined
  const ssoBypass = fullUser?.id
    ? await hasVerifiedHubSsoSession({
        req: { headers: ctx?.headers || ctx?.request?.headers, payload },
        user: fullUser as Record<string, any>,
        activeSessionToken: sessionToken,
      }).catch(() => false)
    : false
  const policy = ssoBypass
    ? {
        ...rawPolicy,
        requiredForUser: false,
        needsSetup: false,
        reason: 'multisites_hub_sso' as const,
      }
    : rawPolicy
  return { payload, fullUser, policy, ssoBypass }
}

async function resolvePolicyForUserId(userId: string | number, ctx?: any) {
  const { policy } = await resolvePolicyContextForUserId(userId, ctx)
  return policy
}

function resolveTwoFactorRedirectTarget(ctx: any, baseUrl: string): string {
  const keys = ['callbackURL', 'redirect', 'redirectTo'] as const
  const candidates: unknown[] = []

  const reqUrl = typeof ctx?.request?.url === 'string' ? ctx.request.url : ''
  if (reqUrl) {
    try {
      const parsed = new URL(reqUrl, baseUrl || 'http://localhost')
      const fromSearch = extractSafeRedirectFromSearch(parsed.search, '', keys)
      if (fromSearch) candidates.push(fromSearch)
      for (const key of keys) {
        const raw = parsed.searchParams.get(key)
        if (raw) candidates.push(raw)
      }
    } catch {
      // ignore malformed URL
    }
  }

  for (const source of [ctx?.query, ctx?.body]) {
    if (source && typeof source === 'object') {
      for (const key of keys) {
        if (source[key] !== undefined) candidates.push(source[key])
      }
    }
  }

  for (const candidate of candidates) {
    const safe = normalizeToSafeInternalRedirect(candidate, baseUrl, '')
    if (safe) return safe
  }
  return ''
}

const SIGN_IN_PATHS = [
  '/sign-in/email',
  '/sign-in/username',
  '/sign-in/phone-number',
  '/magic-link/verify',
  '/phone-number/verify',
]

function isSignInPath(path?: string): boolean {
  if (!path) return false
  return SIGN_IN_PATHS.includes(path) || path.startsWith('/callback/')
}

function clearMultisitesSsoBypassCookies(ctx: any): void {
  if (typeof ctx?.setCookie !== 'function') return
  try {
    const cookieObj = ctx?.context?.createAuthCookie?.(MULTISITES_SSO_BYPASS_COOKIE_SUFFIX, {
      maxAge: 0,
    })
    const cookieName = cookieObj?.name
    const attrs = {
      ...(cookieObj?.attributes || {}),
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 0,
      expires: new Date(0),
    }
    if (cookieName) {
      ctx.setCookie(cookieName, '', attrs)
    }
  } catch {
    // Non-fatal cookie cleanup in mocked/non-HTTP contexts
  }
}

/**
 * Policy enforcement plugin registered BEFORE Better Auth's `twoFactor` plugin:
 *
 * 1. Prevents regular members from enabling 2FA or generating backup codes when disabled by
 *    admin policy (`memberTwoFactorMode === 'disabled'`), while keeping Admins, Editors, and
 *    Moderators independently managed via `staffTwoFactor`.
 * 2. Prevents disabling 2FA via API while required by Admin policy (`memberTwoFactorMode === 'required'`
 *    for members, or staff policy / per-user override).
 * 3. On sign-in, masks `twoFactorEnabled = false` in memory if 2FA is disabled for that
 *    user/group so stale records never lock out users when an admin turns 2FA off.
 */
export const twoFactorAccessGuard = (): BetterAuthPlugin => ({
  id: 'two-factor-access-guard',
  hooks: {
    before: [
      {
        matcher: (ctx) =>
          ctx.path === '/two-factor/enable' ||
          ctx.path === '/two-factor/disable' ||
          ctx.path === '/two-factor/generate-backup-codes',
        handler: createAuthMiddleware(async (ctx) => {
          const session = await getSessionFromCtx(ctx).catch(() => null)
          if (!session?.user?.id) return

          const policy = await resolvePolicyForUserId(session.user.id, ctx).catch(() => null)
          if (!policy) return

          if (
            (ctx.path === '/two-factor/enable' || ctx.path === '/two-factor/generate-backup-codes') &&
            !policy.allowedForUser
          ) {
            throw new APIError('FORBIDDEN', {
              code: 'TWO_FACTOR_DISABLED_BY_ADMIN',
              message:
                'Two-factor authentication is currently disabled for your account by an administrator.',
            })
          }

          if (ctx.path === '/two-factor/disable' && policy.requiredForUser) {
            throw new APIError('FORBIDDEN', {
              code: 'TWO_FACTOR_REQUIRED_BY_POLICY',
              message:
                'Two-factor authentication is required by administrator policy and cannot be disabled.',
            })
          }
        }),
      },
      {
        matcher: (ctx) =>
          TWO_FACTOR_SETUP_LOCKED_PATHS.some(
            (lockedPath) => ctx.path === lockedPath || Boolean(ctx.path?.endsWith(lockedPath)),
          ),
        handler: createAuthMiddleware(async (ctx) => {
          const session = await getSessionFromCtx(ctx).catch(() => null)
          if (!session?.user?.id) return

          const policy = await resolvePolicyForUserId(session.user.id, ctx).catch(() => null)
          if (policy?.needsSetup) {
            throw new APIError('FORBIDDEN', {
              code: 'TWO_FACTOR_SETUP_REQUIRED',
              message: 'Two-factor authentication setup is required before performing this action.',
            })
          }
        }),
      },
    ],
    after: [
      {
        matcher: (ctx) => isSignInPath(ctx.path),
        handler: createAuthMiddleware(async (ctx) => {
          clearMultisitesSsoBypassCookies(ctx)
          const data = (ctx.context as any).newSession
          if (!data?.user?.twoFactorEnabled || !data?.user?.id) return

          const policy = await resolvePolicyForUserId(data.user.id, ctx).catch(() => null)
          if (policy && !policy.allowedForUser) {
            data.user.twoFactorEnabled = false
          }
        }),
      },
      {
        matcher: (ctx) => ctx.path === '/sign-out',
        handler: createAuthMiddleware(async (ctx) => {
          clearMultisitesSsoBypassCookies(ctx)
        }),
      },
    ],
  },
})

/**
 * Extends Better Auth's `twoFactor` gate to passwordless sign-in flows:
 * - `/magic-link/verify`
 * - `/phone-number/verify`
 * - `/callback/*` (social OAuth)
 *
 * Replicates Better Auth's pending `two_factor` cookie + `2fa-attempts-*` verification record
 * so built-in `/two-factor/verify-totp` and `/two-factor/verify-backup-code` complete any login.
 */
export const twoFactorGate = (): BetterAuthPlugin => ({
  id: 'two-factor-gate',
  hooks: {
    after: [
      {
        matcher: (ctx) =>
          ctx.path === '/magic-link/verify' ||
          ctx.path === '/phone-number/verify' ||
          Boolean(ctx.path?.startsWith('/callback/')),
        handler: createAuthMiddleware(async (ctx) => {
          const data = (ctx.context as any).newSession
          if (!data?.user?.twoFactorEnabled) return

          const policy = await resolvePolicyForUserId(data.user.id, ctx)
          if (!policy.allowedForUser) {
            if (typeof data.user === 'object') {
              data.user.twoFactorEnabled = false
            }
            return
          }

          deleteSessionCookie(ctx as any, true)
          await ctx.context.internalAdapter.deleteSession(data.session.token)
          ;(ctx.context as any).setNewSession?.(null)

          const maxAge = TWO_FACTOR_COOKIE_MAX_AGE
          const twoFactorCookie = (ctx.context as any).createAuthCookie(TWO_FACTOR_COOKIE_NAME, {
            maxAge,
          })
          const identifier = `2fa-${generateRandomString(20)}`
          const expiresAt = new Date(Date.now() + maxAge * 1000)

          await ctx.context.internalAdapter.createVerificationValue({
            value: data.user.id,
            identifier,
            expiresAt,
          })
          await ctx.context.internalAdapter.createVerificationValue({
            value: '0',
            identifier: `2fa-attempts-${identifier}`,
            expiresAt,
          })

          await ctx.setSignedCookie(
            twoFactorCookie.name,
            identifier,
            ctx.context.secret,
            twoFactorCookie.attributes,
          )

          if (ctx.path === '/phone-number/verify') {
            return ctx.json({ twoFactorRedirect: true, twoFactorMethods: ['totp'] })
          }

          const baseUrl = getServerSideOrigin(ctx)
          let twoFactorPath = '/two-factor'
          try {
            const payload = await getPayloadClient()
            const settings = (await payload
              .findGlobal({
                slug: 'settings' as any,
                overrideAccess: true,
              })
              .catch(() => null)) as any
            twoFactorPath = resolveTwoFactorPathsFromSettings(settings).twoFactorPath
          } catch {
            // fallback to default /two-factor path
          }
          const redirectTarget = resolveTwoFactorRedirectTarget(ctx, baseUrl)
          const challengeUrl =
            redirectTarget && !matchesPathPrefix(redirectTarget, twoFactorPath)
              ? `${baseUrl}${twoFactorPath}?redirect=${encodeURIComponent(redirectTarget)}`
              : `${baseUrl}${twoFactorPath}`
          throw ctx.redirect(challengeUrl)
        }),
      },
    ],
  },
})

function getServerSideOrigin(ctx: { context: { baseURL: string } }) {
  try {
    return new URL(ctx.context.baseURL).origin
  } catch {
    return ''
  }
}
