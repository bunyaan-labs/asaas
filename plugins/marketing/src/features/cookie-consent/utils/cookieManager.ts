import type { ConsentState, CookieCategory, ConsentRegion } from '../types'

const CONSENT_COOKIE_NAME = 'cookie-consent'

/** Valid cookie categories for validation */
const VALID_CATEGORIES: readonly CookieCategory[] = [
  'necessary',
  'analytics',
  'marketing',
  'preferences',
]

/** Valid consent regions for validation */
const VALID_REGIONS: readonly ConsentRegion[] = ['gdpr', 'ccpa', 'lgpd', 'pipeda', 'other']

/**
 * Validates that a parsed object conforms to the ConsentState shape.
 * Prevents malformed or malicious cookie data from being accepted.
 */
function isValidConsentState(obj: unknown): obj is ConsentState {
  if (typeof obj !== 'object' || obj === null) return false

  const o = obj as Record<string, unknown>

  // Validate hasConsented
  if (typeof o.hasConsented !== 'boolean') return false

  // Validate region
  if (typeof o.region !== 'string' || !VALID_REGIONS.includes(o.region as ConsentRegion)) {
    return false
  }

  // Validate timestamp
  if (typeof o.timestamp !== 'number' || !Number.isFinite(o.timestamp)) return false

  // Validate categories object
  if (typeof o.categories !== 'object' || o.categories === null) return false

  const categories = o.categories as Record<string, unknown>

  // Ensure all required categories exist and are booleans
  for (const cat of VALID_CATEGORIES) {
    if (typeof categories[cat] !== 'boolean') return false
  }

  // Ensure no extra keys in categories (prevent prototype pollution attempts)
  const categoryKeys = Object.keys(categories)
  if (categoryKeys.length !== VALID_CATEGORIES.length) return false
  if (!categoryKeys.every((key) => VALID_CATEGORIES.includes(key as CookieCategory))) return false

  return true
}

export function getStoredConsent(): ConsentState | null {
  if (typeof document === 'undefined') return null

  const cookies = document.cookie.split(';')
  for (const cookie of cookies) {
    const eqIndex = cookie.indexOf('=')
    if (eqIndex === -1) continue
    const name = cookie.slice(0, eqIndex).trim()
    const value = cookie.slice(eqIndex + 1).trim()
    if (name === CONSENT_COOKIE_NAME && value) {
      try {
        const parsed: unknown = JSON.parse(decodeURIComponent(value))
        if (isValidConsentState(parsed)) {
          return parsed
        }
        // Invalid structure — treat as no consent
        return null
      } catch {
        return null
      }
    }
  }
  return null
}

export function storeConsent(consent: ConsentState, durationDays: number): void {
  if (typeof document === 'undefined') return

  const expires = new Date()
  expires.setDate(expires.getDate() + durationDays)

  const value = encodeURIComponent(JSON.stringify(consent))

  // Add Secure flag when on HTTPS to prevent cookie transmission over insecure connections
  const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:'
  const secureFlag = isSecure ? '; Secure' : ''

  document.cookie = `${CONSENT_COOKIE_NAME}=${value}; expires=${expires.toUTCString()}; path=/; SameSite=Lax${secureFlag}`
}

export function clearNonEssentialCookies(allowedCategories: CookieCategory[]): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  const analyticsPatterns = [/^_ga/, /^_gid/, /^_gat/, /^__utm/]
  const marketingPatterns = [/^_fbp/, /^_fbc/, /^fr$/, /^IDE/, /^DSID/]
  const preferencesPatterns = [/^_hjAbsoluteSession/, /^_hjIncluded/, /^intercom-/]

  const patternsToRemove: RegExp[] = []

  if (!allowedCategories.includes('analytics')) {
    patternsToRemove.push(...analyticsPatterns)
  }
  if (!allowedCategories.includes('marketing')) {
    patternsToRemove.push(...marketingPatterns)
  }
  if (!allowedCategories.includes('preferences')) {
    patternsToRemove.push(...preferencesPatterns)
  }

  if (patternsToRemove.length === 0) return

  const cookies = document.cookie.split(';')
  for (const cookie of cookies) {
    const name = cookie.trim().split('=')[0]
    if (name && patternsToRemove.some((pattern) => pattern.test(name))) {
      const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax'
      document.cookie = `${name}=; ${expired}`
      document.cookie = `${name}=; ${expired}; domain=${window.location.hostname}`
    }
  }
}

export function isCategoryAllowed(category: CookieCategory): boolean {
  if (typeof document === 'undefined') return false

  if (category === 'necessary') return true

  const consent = getStoredConsent()
  if (!consent) return false

  return Boolean(consent.categories[category])
}
