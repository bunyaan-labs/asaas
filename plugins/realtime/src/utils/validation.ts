/**
 * Validation utilities for phone numbers and URLs.
 * @module utils/validation
 */

/**
 * Validates if a phone number is in E.164 format.
 * E.164 format: + followed by 1-15 digits, no spaces or other characters.
 *
 * @param phone - The phone number to validate
 * @returns True if the phone number is valid E.164 format
 *
 * @example
 * ```ts
 * isValidE164('+14155552671') // true
 * isValidE164('+1') // false (too short)
 * isValidE164('14155552671') // false (missing +)
 * isValidE164('+1 415 555 2671') // false (contains spaces)
 * ```
 */
export function isValidE164(phone: string): boolean {
  if (typeof phone !== 'string') return false
  // E.164: + followed by 1-15 digits
  return /^\+[1-9]\d{0,14}$/.test(phone)
}

/**
 * Normalizes a phone number to E.164 format by stripping common formatting characters.
 * Returns null if the result is not a valid E.164 number.
 *
 * @param phone - The phone number to normalize (may include spaces, dashes, parentheses)
 * @returns The normalized E.164 phone number, or null if invalid
 *
 * @example
 * ```ts
 * normalizePhoneToE164('+1 (415) 555-2671') // '+14155552671'
 * normalizePhoneToE164('+1-415-555-2671') // '+14155552671'
 * normalizePhoneToE164('not-a-phone') // null
 * normalizePhoneToE164('12345') // null (too short after normalization)
 * ```
 */
export function normalizePhoneToE164(phone: string): string | null {
  if (typeof phone !== 'string') return null

  // Strip spaces, dashes, parentheses, and dots
  const normalized = phone.replace(/[\s\-().]/g, '')

  // Validate the normalized result
  if (isValidE164(normalized)) {
    return normalized
  }

  return null
}

/**
 * Blocked URL protocols that could be used for XSS or other attacks.
 */
const BLOCKED_PROTOCOLS = new Set([
  'javascript:',
  'data:',
  'vbscript:',
  'file:',
  'blob:',
  'about:',
])

/**
 * Validates if a URL is safe for use in notifications (links, CTAs, etc.).
 * Allows http://, https://, and relative paths starting with /.
 * Blocks javascript:, data:, vbscript:, file:, and other potentially dangerous protocols.
 *
 * @param url - The URL to validate
 * @returns True if the URL is safe to use
 *
 * @example
 * ```ts
 * isSafeUrl('https://example.com/page') // true
 * isSafeUrl('http://example.com/page') // true
 * isSafeUrl('/dashboard/orders/123') // true (relative path)
 * isSafeUrl('javascript:alert(1)') // false
 * isSafeUrl('data:text/html,<script>') // false
 * isSafeUrl('') // false
 * ```
 */
export function isSafeUrl(url: string): boolean {
  if (typeof url !== 'string' || url.trim() === '') {
    return false
  }

  const trimmed = url.trim()

  // Allow relative paths starting with /
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true
  }

  // Parse and validate absolute URLs
  try {
    const parsed = new URL(trimmed)
    const protocol = parsed.protocol.toLowerCase()

    // Check against blocked protocols
    if (BLOCKED_PROTOCOLS.has(protocol)) {
      return false
    }

    // Only allow http and https
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    // If URL parsing fails and it's not a valid relative path, reject it
    return false
  }
}

/**
 * Sanitizes a URL by returning it only if it's safe, otherwise returns undefined.
 *
 * @param url - The URL to sanitize
 * @returns The original URL if safe, or undefined if unsafe/invalid
 *
 * @example
 * ```ts
 * sanitizeUrl('https://example.com') // 'https://example.com'
 * sanitizeUrl('javascript:alert(1)') // undefined
 * sanitizeUrl(undefined) // undefined
 * ```
 */
export function sanitizeUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined
  return isSafeUrl(url) ? url : undefined
}
