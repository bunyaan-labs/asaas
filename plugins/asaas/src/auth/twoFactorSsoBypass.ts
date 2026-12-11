import crypto from 'node:crypto'
import type { PayloadRequest } from 'payload'
import { makeSignature } from 'better-auth/crypto'
import { resolveBetterAuthCookiePrefix, sanitizeCookiePrefix } from './cookiePrefix'
import { getRoleChecks } from './roleChecks'

export const MULTISITES_SSO_BYPASS_COOKIE_SUFFIX = 'multisites_sso'
const SSO_BYPASS_VERSION = 'v1'

interface MultisitesSsoBypassPayload {
  mode: 'hub-sso'
  sid: string
  uid: string
  exp: number
}

/**
 * Resolves the Better Auth cookie prefix configured on the running Payload instance.
 */
export function resolveAuthCookiePrefix(payload?: any): string {
  const explicitFromAuth = sanitizeCookiePrefix(payload?.betterAuth?.options?.advanced?.cookiePrefix)
  if (explicitFromAuth) return explicitFromAuth

  const resolved = resolveBetterAuthCookiePrefix({
    envPrefix: process.env.BETTER_AUTH_COOKIE_PREFIX,
  })
  return resolved || 'better-auth'
}

/**
 * Resolves the shared HMAC secret used to sign Better Auth session & SSO cookies.
 */
export function resolveAuthSecret(payload?: any): string {
  return String(
    payload?.betterAuth?.options?.secret ||
      process.env.BETTER_AUTH_SECRET ||
      process.env.PAYLOAD_SECRET ||
      '',
  )
}

/**
 * Resolves the exact Better Auth session & pending-2FA cookie names for the prefix.
 */
export function getAuthCookieNames(cookiePrefix: string) {
  return {
    sessionToken: `${cookiePrefix}.session_token`,
    secureSessionToken: `__Secure-${cookiePrefix}.session_token`,
    twoFactor: `${cookiePrefix}.two_factor`,
    secureTwoFactor: `__Secure-${cookiePrefix}.two_factor`,
    ssoBypass: `${cookiePrefix}.${MULTISITES_SSO_BYPASS_COOKIE_SUFFIX}`,
    secureSsoBypass: `__Secure-${cookiePrefix}.${MULTISITES_SSO_BYPASS_COOKIE_SUFFIX}`,
  }
}

export function getCookieHeaderString(req: Pick<PayloadRequest, 'headers'> | any): string {
  if (!req?.headers) return ''
  if (typeof req.headers.get === 'function') {
    return req.headers.get('cookie') || ''
  }
  if (typeof req.headers.cookie === 'string') {
    return req.headers.cookie
  }
  return ''
}

export function parseCookieHeader(cookieHeader: string): Array<[string, string]> {
  if (!cookieHeader || typeof cookieHeader !== 'string') return []
  const pairs: Array<[string, string]> = []
  for (const rawPart of cookieHeader.split(';')) {
    const trimmed = rawPart.trim()
    if (!trimmed) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx <= 0) continue
    const name = trimmed.slice(0, eqIdx).trim()
    const rawVal = trimmed.slice(eqIdx + 1).trim()
    let decoded = rawVal
    try {
      decoded = decodeURIComponent(rawVal)
    } catch {
      decoded = rawVal
    }
    pairs.push([name, decoded])
  }
  return pairs
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Signs an unforgeable Hub SSO bypass proof bound to an exact Better Auth `sessionToken` and `userId`.
 */
export function createMultisitesSsoBypassValue({
  sessionToken,
  userId,
  expiresAtMs,
  secret,
}: {
  sessionToken: string
  userId: string | number
  expiresAtMs: number
  secret: string
}): string {
  const payload: MultisitesSsoBypassPayload = {
    mode: 'hub-sso',
    sid: sessionToken,
    uid: String(userId),
    exp: expiresAtMs,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signingInput = `${SSO_BYPASS_VERSION}.${encodedPayload}`
  const sig = crypto.createHmac('sha256', secret).update(signingInput, 'utf8').digest('base64url')
  return `${signingInput}.${sig}`
}

/**
 * Verifies a signed Hub SSO bypass proof against the active `sessionToken`, `userId`, and server `secret`.
 */
export function verifyMultisitesSsoBypassValue({
  rawValue,
  sessionToken,
  userId,
  secret,
  nowMs = Date.now(),
}: {
  rawValue: string
  sessionToken: string
  userId: string | number
  secret: string
  nowMs?: number
}): boolean {
  if (!rawValue || !sessionToken || !secret) return false
  const parts = rawValue.trim().split('.')
  if (parts.length !== 3 || parts[0] !== SSO_BYPASS_VERSION) return false

  const [version, encodedPayload, providedSig] = parts
  if (!encodedPayload || !providedSig) return false

  const signingInput = `${version}.${encodedPayload}`
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(signingInput, 'utf8')
    .digest('base64url')
  if (!constantTimeStringEqual(expectedSig, providedSig)) {
    return false
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<MultisitesSsoBypassPayload>
    if (
      !parsed ||
      parsed.mode !== 'hub-sso' ||
      typeof parsed.sid !== 'string' ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return false
    }
    if (parsed.exp <= nowMs) return false
    if (parsed.uid !== String(userId)) return false
    if (!constantTimeStringEqual(parsed.sid, sessionToken)) return false
    return true
  } catch {
    return false
  }
}

/**
 * Extracts and verifies a Better Auth `session_token` cookie when Better Auth's
 * `getSession()` did not directly populate `session.token` on the request object.
 */
export async function extractVerifiedSessionTokenFromCookies(
  req: any,
  payload: any,
  secret: string,
): Promise<string | null> {
  if (!secret) return null
  const cookieHeader = getCookieHeaderString(req)
  if (!cookieHeader) return null

  const cookiePrefix = resolveAuthCookiePrefix(payload)
  const names = getAuthCookieNames(cookiePrefix)
  const preferredNames = [names.sessionToken, names.secureSessionToken]
  const parsed = parseCookieHeader(cookieHeader)

  const candidates = [
    ...parsed.filter(([name]) => preferredNames.includes(name)),
    ...parsed.filter(
      ([name]) => !preferredNames.includes(name) && name.endsWith('.session_token'),
    ),
  ]

  for (const [, rawCookie] of candidates) {
    const dotIdx = rawCookie.lastIndexOf('.')
    if (dotIdx <= 0) continue
    const token = rawCookie.slice(0, dotIdx)
    const sig = rawCookie.slice(dotIdx + 1)
    if (!token || !sig) continue
    try {
      const expectedSig = await makeSignature(token, secret)
      if (constantTimeStringEqual(expectedSig, sig)) {
        return token
      }
    } catch {
      // ignore signature verification failures
    }
  }

  return null
}

/**
 * Returns true strictly when the request belongs to an Admin user whose active
 * session token matches an unexpired, HMAC-signed Hub Super-Admin SSO bypass cookie.
 */
export async function hasVerifiedHubSsoSession({
  req,
  user,
  activeSessionToken,
}: {
  req: any
  user: Record<string, any> | null | undefined
  activeSessionToken: string | null | undefined
}): Promise<boolean> {
  if (!user?.id || !activeSessionToken) return false

  const checks = getRoleChecks()
  if (!checks.isAdmin(user as any)) {
    return false
  }

  const secret = resolveAuthSecret(req?.payload)
  if (!secret) return false

  const cookieHeader = getCookieHeaderString(req)
  if (!cookieHeader) return false

  const cookiePrefix = resolveAuthCookiePrefix(req?.payload)
  const names = getAuthCookieNames(cookiePrefix)
  const acceptedNames = new Set([names.ssoBypass, names.secureSsoBypass])

  const parsed = parseCookieHeader(cookieHeader)
  for (const [name, rawValue] of parsed) {
    if (!acceptedNames.has(name) && !name.endsWith(`.${MULTISITES_SSO_BYPASS_COOKIE_SUFFIX}`)) {
      continue
    }
    if (
      verifyMultisitesSsoBypassValue({
        rawValue,
        sessionToken: activeSessionToken,
        userId: String(user.id),
        secret,
      })
    ) {
      return true
    }
  }

  return false
}

/**
 * Appends `Set-Cookie` headers to expire Hub SSO bypass and stale pending-2FA cookies.
 */
export function appendClearCookies(
  headers: Headers,
  names: string[],
  isHttps: boolean,
): void {
  for (const name of names) {
    const secureFlag = isHttps || name.startsWith('__Secure-') ? '; Secure' : ''
    headers.append(
      'Set-Cookie',
      `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secureFlag}`,
    )
  }
}
