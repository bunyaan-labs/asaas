/**
 * Shared CSRF validation utility for inline-edit endpoints.
 *
 * Implements the double-submit cookie pattern:
 *   - The browser sends the CSRF token in both a cookie (__Host-csrf-token)
 *     and a request header (x-csrf-token).
 *   - The endpoint validates they match using constant-time comparison.
 */

import { timingSafeEqual } from 'node:crypto'
import { parseCookies, type PayloadRequest } from 'payload'
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from './csrfClient'

function extractCookieToken(req: PayloadRequest, name: string): string | undefined {
  const jar = (req as unknown as { cookies?: unknown }).cookies
  if (jar && typeof jar === 'object') {
    const getFn = (jar as { get?: (key: string) => unknown }).get
    if (typeof getFn === 'function') {
      const entry = getFn.call(jar, name)
      if (typeof entry === 'string') return entry
      if (entry && typeof entry === 'object' && 'value' in entry) {
        const val = (entry as { value?: unknown }).value
        if (typeof val === 'string') return val
      }
    } else if (name in (jar as Record<string, unknown>)) {
      const val = (jar as Record<string, unknown>)[name]
      if (typeof val === 'string') return val
    }
  }

  if (req.headers) {
    return parseCookies(req.headers).get(name)
  }

  return undefined
}

/**
 * Returns `true` when the double-submit CSRF check passes, `false` otherwise.
 *
 * Both the `x-csrf-token` header and the `__Host-csrf-token` cookie must be
 * non-empty strings with byte-identical values for the check to pass.
 */
export function checkCsrf(req: PayloadRequest): boolean {
  const headerToken = req.headers?.get(CSRF_HEADER_NAME)
  if (typeof headerToken !== 'string' || headerToken.length === 0) return false

  const cookieToken = extractCookieToken(req, CSRF_COOKIE_NAME)
  if (typeof cookieToken !== 'string' || cookieToken.length === 0) return false

  const headerBuf = Buffer.from(headerToken, 'utf8')
  const cookieBuf = Buffer.from(cookieToken, 'utf8')
  if (headerBuf.length !== cookieBuf.length) return false

  return timingSafeEqual(headerBuf, cookieBuf)
}
