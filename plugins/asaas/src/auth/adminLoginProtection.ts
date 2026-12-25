import { matchesPathPrefix } from './twoFactorPaths'

export const ADMIN_LOGIN_PROTECTED_PREFIXES = [
  '/admin/login',
  '/admin/create-first-user',
] as const

export const ADMIN_LOGIN_PASS_QUERY_PARAM = 'pass'
export const ADMIN_LOGIN_PASS_COOKIE_NAME = 'asaas_admin_login_pass'
export const ADMIN_LOGIN_PASS_TTL_SECONDS = 15 * 60

const DISABLED_FLAG_VALUES = new Set(['false', '0', 'off', 'no'])
const textEncoder = new TextEncoder()

/**
 * Returns the trimmed `ADMIN_LOGIN_PROTECTION` value when enabled, or `null`
 * when unset, empty, whitespace-only, or set to an explicit disable token
 * (`false`, `0`, `off`, `no`).
 */
export function getAdminLoginProtectionSecret(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = env.ADMIN_LOGIN_PROTECTION
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (DISABLED_FLAG_VALUES.has(trimmed.toLowerCase())) return null
  return trimmed
}

/**
 * Returns `true` when `ADMIN_LOGIN_PROTECTION` is enabled.
 */
export function isAdminLoginProtectionEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getAdminLoginProtectionSecret(env) !== null
}

/**
 * Matches the admin login and first-admin signup routes (`/admin/login`, `/admin/create-first-user`),
 * including trailing slashes and subpaths.
 */
export function isAdminLoginOrSignupPath(pathname: string): boolean {
  return ADMIN_LOGIN_PROTECTED_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a)
  const bBytes = textEncoder.encode(b)
  const maxLen = Math.max(aBytes.length, bBytes.length)
  let diff = aBytes.length ^ bBytes.length
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0)
  }
  return diff === 0
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(message))
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Constant-time check comparing a single `?pass=` query parameter value against
 * `ADMIN_LOGIN_PROTECTION`. Rejects arrays, missing values, and empty strings.
 */
export function isValidAdminLoginPass(
  candidate: unknown,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const secret = getAdminLoginProtectionSecret(env)
  if (!secret || typeof candidate !== 'string' || !candidate) return false
  return constantTimeEqual(candidate, secret)
}

/**
 * Creates a short-lived HMAC-signed cookie value (`<expiresAt>.<hexSignature>`)
 * derived from `ADMIN_LOGIN_PROTECTION` without storing the plaintext pass value.
 */
export async function createAdminLoginPassCookieValue(
  env: Record<string, string | undefined> = process.env,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string | null> {
  const secret = getAdminLoginProtectionSecret(env)
  if (!secret) return null
  const expiresAt = nowSeconds + ADMIN_LOGIN_PASS_TTL_SECONDS
  const signature = await hmacSha256Hex(secret, `admin-login-pass:${expiresAt}`)
  return `${expiresAt}.${signature}`
}

/**
 * Verifies a signed `asaas_admin_login_pass` cookie value against the active
 * `ADMIN_LOGIN_PROTECTION` secret and ensures it has not expired.
 */
export async function verifyAdminLoginPassCookieValue(
  cookieValue: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const secret = getAdminLoginProtectionSecret(env)
  if (!secret || typeof cookieValue !== 'string') return false
  const parts = cookieValue.split('.')
  if (parts.length !== 2) return false
  const [expiresAtStr, signature] = parts
  if (!/^\d+$/.test(expiresAtStr) || !/^[0-9a-f]{64}$/.test(signature)) return false
  const expiresAt = Number(expiresAtStr)
  if (!Number.isSafeInteger(expiresAt)) return false
  if (expiresAt <= nowSeconds || expiresAt > nowSeconds + ADMIN_LOGIN_PASS_TTL_SECONDS + 60) {
    return false
  }
  const expected = await hmacSha256Hex(secret, `admin-login-pass:${expiresAtStr}`)
  return constantTimeEqual(signature, expected)
}

/**
 * Extracts a named cookie's value from a raw `Cookie` HTTP header.
 */
export function readCookieValue(
  cookieHeader: string | null | undefined,
  name: string,
): string | null {
  if (!cookieHeader || !name) return null
  const entries = cookieHeader.split(';')
  for (const entry of entries) {
    const eqIdx = entry.indexOf('=')
    if (eqIdx === -1) continue
    const key = entry.slice(0, eqIdx).trim()
    if (key === name) {
      return entry.slice(eqIdx + 1).trim()
    }
  }
  return null
}

/**
 * Returns `true` when the raw `Cookie` header contains a valid, unexpired
 * `asaas_admin_login_pass` cookie matching the current `ADMIN_LOGIN_PROTECTION` value.
 */
export async function hasValidAdminLoginPassCookie(
  cookieHeader: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
  nowSeconds?: number,
): Promise<boolean> {
  const cookieValue = readCookieValue(cookieHeader, ADMIN_LOGIN_PASS_COOKIE_NAME)
  return verifyAdminLoginPassCookieValue(cookieValue, env, nowSeconds)
}
