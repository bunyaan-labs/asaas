import crypto from 'node:crypto'

/**
 * Pusher protocol socket_id format: `<digits>.<digits>`.
 * Prevents delimiter injection (`:`), whitespace, or newlines into HMAC signing strings.
 */
export const PUSHER_SOCKET_ID_RE = /^\d{1,32}\.\d{1,32}$/

/**
 * Pusher protocol channel name format: ASCII alphanumerics and `_-=@,.;`, max 200 chars.
 * Disallows `:`, whitespace, control chars, newlines, query/path separators, and braces.
 */
export const PUSHER_CHANNEL_NAME_RE = /^[A-Za-z0-9_\-=@,.;]{1,200}$/

/**
 * Matches protected Pusher channel prefixes that require authentication,
 * including `cache-*` and `private-encrypted-*` variants.
 */
export const PROTECTED_CHANNEL_PREFIX_RE = /^(?:cache-)?(?:private|presence)-/

/**
 * Matches admin-scoped protected channels (`private-admin`, `private-admin-*`,
 * `presence-admin-*`, `private-encrypted-admin-*`, `cache-private-admin-*`, etc.).
 */
export const ADMIN_CHANNEL_RE = /^(?:cache-)?(?:private|presence)-(?:(?:encrypted|cache)-)?admin(?:$|[-.])/

/**
 * Matches user-scoped protected channels (`private-user-<id>`, `presence-user-<id>`,
 * `private-encrypted-user-<id>`, `cache-private-user-<id>`, etc.).
 */
export const USER_CHANNEL_RE = /^(?:cache-)?(?:private|presence)-(?:(?:encrypted|cache)-)?user-(.+)$/

export function isValidPusherSocketId(value: unknown): value is string {
  return typeof value === 'string' && PUSHER_SOCKET_ID_RE.test(value)
}

export function isValidPusherChannelName(value: unknown): value is string {
  return typeof value === 'string' && PUSHER_CHANNEL_NAME_RE.test(value)
}

export function isProtectedPusherChannel(channelName: string): boolean {
  return PROTECTED_CHANNEL_PREFIX_RE.test(channelName)
}

export function isPresencePusherChannel(channelName: string): boolean {
  return /^(?:cache-)?presence-/.test(channelName)
}

/**
 * Constant-time string comparison backed by `crypto.timingSafeEqual`.
 * Returns `false` for non-strings or mismatched UTF-8 byte lengths without throwing.
 */
export function timingSafeEqualString(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}
