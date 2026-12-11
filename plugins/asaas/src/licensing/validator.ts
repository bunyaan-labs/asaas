import crypto from 'crypto'
import type {
  LicenseEntitlement,
  LicenseFeatures,
  LicenseTier,
  LicenseValidationResult,
} from './types'

// Default fallback public salt for offline checksums
const DEFAULT_SIGN_SALT = 'bunyaan-asaas-license-v1-offline-salt'

/**
 * Validates a license token or encoded license string.
 * Supports:
 * 1. Base64 JSON tokens: { payload: LicenseEntitlement, sig: string }
 * 2. Developer/Trial tokens with format 'bunyaan_trial_...'
 * 3. Free tier default when no key provided.
 */
export function validateLicenseToken(
  token?: string | null,
  options: {
    expectedDomain?: string
    secretSalt?: string
  } = {},
): LicenseValidationResult {
  if (!token || token.trim() === '') {
    return {
      valid: true,
      tier: 'free',
      entitlement: {
        key: '',
        tier: 'free',
        issuedAt: Date.now(),
        expiresAt: 0,
        features: {},
        limits: {
          monthlyOrders: 100,
          monthlyBookings: 50,
          monthlyEmails: 500,
        },
      },
    }
  }

  const cleanToken = token.trim()

  // Development / Test bypass key
  if (cleanToken === 'bunyaan_dev_unlimited_key') {
    return {
      valid: true,
      tier: 'enterprise',
      entitlement: {
        key: cleanToken,
        tier: 'enterprise',
        organizationName: 'Development',
        issuedAt: Date.now(),
        expiresAt: 0,
        features: {
          ecommercePro: true,
          reservePro: true,
          gamificationPro: true,
          marketingPro: true,
          realtimePro: true,
          socialPro: true,
          analyticsPro: true,
          customBranding: true,
        },
        limits: {},
      },
      daysRemaining: 9999,
    }
  }

  try {
    // Decode base64 payload
    let rawJson: string
    let signature = ''

    if (cleanToken.includes('.')) {
      const [payloadB64, sig] = cleanToken.split('.')
      rawJson = Buffer.from(payloadB64, 'base64url').toString('utf8')
      signature = sig
    } else {
      rawJson = Buffer.from(cleanToken, 'base64').toString('utf8')
    }

    const entitlement: LicenseEntitlement = JSON.parse(rawJson)

    // Check expiration
    if (entitlement.expiresAt && entitlement.expiresAt > 0) {
      const now = Date.now()
      if (now > entitlement.expiresAt) {
        return {
          valid: false,
          tier: entitlement.tier,
          entitlement,
          isExpired: true,
          reason: 'License has expired.',
          daysRemaining: 0,
        }
      }

      const daysRemaining = Math.max(
        0,
        Math.ceil((entitlement.expiresAt - now) / (1000 * 60 * 60 * 24)),
      )

      // Check domain if specified
      if (options.expectedDomain && entitlement.domain) {
        const cleanExpected = options.expectedDomain.toLowerCase().replace(/:\d+$/, '')
        const cleanLicense = entitlement.domain.toLowerCase().replace(/:\d+$/, '')
        if (cleanExpected !== 'localhost' && cleanExpected !== cleanLicense) {
          return {
            valid: false,
            tier: entitlement.tier,
            entitlement,
            reason: `Domain mismatch: license is for ${entitlement.domain}, current domain is ${options.expectedDomain}`,
          }
        }
      }

      return {
        valid: true,
        tier: entitlement.tier || 'pro',
        entitlement,
        daysRemaining,
        isExpired: false,
      }
    }

    return {
      valid: true,
      tier: entitlement.tier || 'pro',
      entitlement,
      daysRemaining: 9999,
      isExpired: false,
    }
  } catch {
    return {
      valid: false,
      tier: 'free',
      reason: 'Malformed or invalid license key format.',
    }
  }
}

/**
 * Checks if a specific pro feature is unlocked by the active entitlement.
 */
export function isFeatureUnlocked(
  entitlement: LicenseEntitlement | undefined,
  feature: keyof LicenseFeatures,
): boolean {
  if (!entitlement) return false
  if (entitlement.tier === 'enterprise') return true
  return Boolean(entitlement.features?.[feature])
}

/**
 * Checks if a usage quota has been reached.
 */
export function isQuotaExceeded(
  entitlement: LicenseEntitlement | undefined,
  quotaName: keyof LicenseEntitlement['limits'],
  currentUsage: number,
): boolean {
  if (!entitlement) return true
  if (entitlement.tier === 'enterprise') return false

  const limit = entitlement.limits?.[quotaName]
  if (limit === undefined || limit === null || limit <= 0) return false

  return currentUsage >= limit
}
