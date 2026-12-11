import type { LicenseEntitlement, LicenseFeatures, LicenseValidationResult } from './types'
import { isFeatureUnlocked, isQuotaExceeded, validateLicenseToken } from './validator'
import { syncLicenseWithPortal } from './portalClient'
import { AsaasLicenseError } from '../core/errors'

/**
 * License enforcement mode.
 * - 'strict': Throw errors immediately for violations
 * - 'warn': Log warnings but allow operation to proceed
 * - 'disabled': No enforcement (useful for development)
 */
export type LicenseEnforcementMode = 'strict' | 'warn' | 'disabled'

/**
 * Options for license enforcement configuration.
 */
export interface LicenseEnforcementOptions {
  /** Enforcement mode (default: 'strict' in production, 'warn' in development) */
  mode?: LicenseEnforcementMode
  /** Callback when a feature is blocked */
  onFeatureBlocked?: (feature: string, tier: string) => void
  /** Callback when a quota is exceeded */
  onQuotaExceeded?: (quota: string, current: number, limit: number) => void
  /** Grace period in days after license expiration (default: 7) */
  expirationGracePeriodDays?: number
}

export class LicenseManager {
  private static instance: LicenseManager | null = null
  private currentResult: LicenseValidationResult
  private lastSyncedAt: number = 0
  private syncIntervalMs: number = 1000 * 60 * 60 * 6 // 6 hours
  private enforcementOptions: LicenseEnforcementOptions = {}

  /** In-memory quota usage tracking (resets on server restart) */
  private quotaUsage: Map<string, number> = new Map()

  private constructor(licenseKey?: string) {
    const key = licenseKey || process.env.BUNYAAN_LICENSE_KEY || ''
    this.currentResult = validateLicenseToken(key)

    // Default enforcement mode based on environment
    this.enforcementOptions.mode = process.env.NODE_ENV === 'production' ? 'strict' : 'warn'
    this.enforcementOptions.expirationGracePeriodDays = 7
  }

  public static getInstance(licenseKey?: string): LicenseManager {
    if (!LicenseManager.instance) {
      LicenseManager.instance = new LicenseManager(licenseKey)
    } else if (
      licenseKey &&
      LicenseManager.instance.currentResult.entitlement?.key !== licenseKey
    ) {
      LicenseManager.instance.updateKey(licenseKey)
    }
    return LicenseManager.instance
  }

  /**
   * Configure license enforcement behavior.
   */
  public configure(options: LicenseEnforcementOptions): void {
    this.enforcementOptions = { ...this.enforcementOptions, ...options }
  }

  /**
   * Get current enforcement mode.
   */
  public getEnforcementMode(): LicenseEnforcementMode {
    return this.enforcementOptions.mode || 'strict'
  }

  public updateKey(newKey: string): LicenseValidationResult {
    this.currentResult = validateLicenseToken(newKey)
    return this.currentResult
  }

  public getStatus(): LicenseValidationResult {
    return this.currentResult
  }

  public isFeatureEnabled(feature: keyof LicenseFeatures): boolean {
    return isFeatureUnlocked(this.currentResult.entitlement, feature)
  }

  public checkQuota(quotaName: keyof LicenseEntitlement['limits'], currentUsage: number): boolean {
    return !isQuotaExceeded(this.currentResult.entitlement, quotaName, currentUsage)
  }

  // ============================================================================
  // Active Enforcement Methods
  // ============================================================================

  /**
   * Assert that the license is valid. Throws if invalid or expired.
   *
   * @throws AsaasLicenseError if the license is invalid or expired
   *
   * @example
   * ```ts
   * // At the start of a premium operation
   * licenseManager.assertValidLicense()
   * // ... proceed with operation
   * ```
   */
  public assertValidLicense(): void {
    const { valid, isExpired, reason, daysRemaining, tier, entitlement } = this.currentResult
    const mode = this.getEnforcementMode()

    if (mode === 'disabled') return

    // Check if license is invalid
    if (!valid) {
      const error = AsaasLicenseError.invalid(reason)
      if (mode === 'strict') throw error
      console.warn(`[LicenseManager] ${error.message}`)
      return
    }

    // Check if license is expired (with grace period)
    if (isExpired) {
      const graceDays = this.enforcementOptions.expirationGracePeriodDays || 7
      const expiresAt = entitlement?.expiresAt || 0
      const daysSinceExpiration = Math.ceil((Date.now() - expiresAt) / (1000 * 60 * 60 * 24))

      if (daysSinceExpiration > graceDays) {
        const error = AsaasLicenseError.expired(expiresAt ? new Date(expiresAt) : undefined)
        if (mode === 'strict') throw error
        console.warn(`[LicenseManager] ${error.message}`)
      } else {
        console.warn(
          `[LicenseManager] License expired ${daysSinceExpiration} days ago. ` +
            `Grace period: ${graceDays - daysSinceExpiration} days remaining.`,
        )
      }
    }

    // Warn if expiring soon
    if (daysRemaining !== undefined && daysRemaining <= 14 && daysRemaining > 0) {
      console.warn(`[LicenseManager] License expiring in ${daysRemaining} days. Please renew soon.`)
    }
  }

  /**
   * Assert that a specific feature is available. Throws if the feature is locked.
   *
   * @param feature - The feature to check
   * @throws AsaasLicenseError if the feature is not available in the current tier
   *
   * @example
   * ```ts
   * // Before using a pro feature
   * licenseManager.assertFeature('analyticsPro')
   * // ... use analytics pro features
   * ```
   */
  public assertFeature(feature: keyof LicenseFeatures): void {
    const mode = this.getEnforcementMode()
    if (mode === 'disabled') return

    this.assertValidLicense()

    if (!this.isFeatureEnabled(feature)) {
      const currentTier = this.currentResult.tier
      const requiredTier = 'pro'

      // Call the callback if provided
      this.enforcementOptions.onFeatureBlocked?.(String(feature), currentTier)

      const error = AsaasLicenseError.featureLocked(String(feature), currentTier, requiredTier)
      if (mode === 'strict') throw error
      console.warn(`[LicenseManager] ${error.message}`)
    }
  }

  /**
   * Assert that a quota has not been exceeded. Throws if over limit.
   *
   * @param quotaName - The quota to check
   * @param currentUsage - Current usage count
   * @throws AsaasLicenseError if the quota is exceeded
   *
   * @example
   * ```ts
   * // Before processing an order
   * const monthlyOrders = await getMonthlyOrderCount()
   * licenseManager.assertQuota('monthlyOrders', monthlyOrders)
   * // ... process the order
   * ```
   */
  public assertQuota(quotaName: keyof LicenseEntitlement['limits'], currentUsage: number): void {
    const mode = this.getEnforcementMode()
    if (mode === 'disabled') return

    this.assertValidLicense()

    const limit = this.currentResult.entitlement?.limits?.[quotaName]

    if (isQuotaExceeded(this.currentResult.entitlement, quotaName, currentUsage)) {
      const currentTier = this.currentResult.tier

      // Call the callback if provided
      this.enforcementOptions.onQuotaExceeded?.(String(quotaName), currentUsage, limit || 0)

      const error = AsaasLicenseError.quotaExceeded(
        String(quotaName),
        limit || 0,
        currentUsage,
        currentTier,
      )
      if (mode === 'strict') throw error
      console.warn(`[LicenseManager] ${error.message}`)
    }
  }

  /**
   * Increment and check a tracked quota. Uses in-memory tracking.
   *
   * @param quotaName - The quota to increment
   * @param increment - Amount to increment (default: 1)
   * @returns Current usage after increment
   * @throws AsaasLicenseError if incrementing would exceed the quota
   *
   * @example
   * ```ts
   * // Track and enforce email sending quota
   * const currentUsage = licenseManager.incrementQuota('monthlyEmails')
   * console.log(`Emails sent this month: ${currentUsage}`)
   * ```
   */
  public incrementQuota(
    quotaName: keyof LicenseEntitlement['limits'],
    increment: number = 1,
  ): number {
    const currentUsage = this.quotaUsage.get(String(quotaName)) || 0
    const newUsage = currentUsage + increment

    // Check before incrementing
    this.assertQuota(quotaName, newUsage)

    // Increment if assertion passed
    this.quotaUsage.set(String(quotaName), newUsage)
    return newUsage
  }

  /**
   * Get current tracked usage for a quota.
   */
  public getQuotaUsage(quotaName: keyof LicenseEntitlement['limits']): number {
    return this.quotaUsage.get(String(quotaName)) || 0
  }

  /**
   * Reset tracked quota usage (e.g., at the start of a new billing period).
   */
  public resetQuotaUsage(quotaName?: keyof LicenseEntitlement['limits']): void {
    if (quotaName) {
      this.quotaUsage.delete(String(quotaName))
    } else {
      this.quotaUsage.clear()
    }
  }

  /**
   * Check domain validity against the license.
   *
   * @param currentDomain - The domain to check
   * @throws AsaasLicenseError if the domain doesn't match the license
   */
  public assertDomain(currentDomain: string): void {
    const mode = this.getEnforcementMode()
    if (mode === 'disabled') return

    const licensedDomain = this.currentResult.entitlement?.domain
    if (!licensedDomain) return // No domain restriction

    const cleanCurrent = currentDomain.toLowerCase().replace(/:\d+$/, '')
    const cleanLicensed = licensedDomain.toLowerCase().replace(/:\d+$/, '')

    // Allow localhost for development
    if (cleanCurrent === 'localhost' || cleanCurrent === '127.0.0.1') return

    if (cleanCurrent !== cleanLicensed) {
      const error = AsaasLicenseError.domainMismatch(licensedDomain, currentDomain)
      if (mode === 'strict') throw error
      console.warn(`[LicenseManager] ${error.message}`)
    }
  }

  // ============================================================================
  // Higher-Order Enforcement Wrappers
  // ============================================================================

  /**
   * Wrap a function to require a valid license.
   *
   * @example
   * ```ts
   * const protectedFn = licenseManager.requireLicense(async () => {
   *   // This only runs if license is valid
   * })
   * ```
   */
  public requireLicense<T extends (...args: any[]) => any>(fn: T): T {
    const self = this
    return ((...args: Parameters<T>) => {
      self.assertValidLicense()
      return fn(...args)
    }) as T
  }

  /**
   * Wrap a function to require a specific feature.
   *
   * @example
   * ```ts
   * const proAnalytics = licenseManager.requireFeature('analyticsPro', async () => {
   *   return getAdvancedAnalytics()
   * })
   * ```
   */
  public requireFeature<T extends (...args: any[]) => any>(
    feature: keyof LicenseFeatures,
    fn: T,
  ): T {
    const self = this
    return ((...args: Parameters<T>) => {
      self.assertFeature(feature)
      return fn(...args)
    }) as T
  }

  /**
   * Wrap a function with quota enforcement.
   *
   * @example
   * ```ts
   * const sendEmail = licenseManager.withQuota('monthlyEmails', async (to, subject, body) => {
   *   // Quota is automatically incremented and checked
   *   await emailService.send(to, subject, body)
   * })
   * ```
   */
  public withQuota<T extends (...args: any[]) => any>(
    quotaName: keyof LicenseEntitlement['limits'],
    fn: T,
  ): T {
    const self = this
    return ((...args: Parameters<T>) => {
      self.incrementQuota(quotaName)
      return fn(...args)
    }) as T
  }

  public async syncWithPortal(force: boolean = false): Promise<LicenseValidationResult> {
    const key = this.currentResult.entitlement?.key
    if (!key) return this.currentResult

    const now = Date.now()
    if (!force && now - this.lastSyncedAt < this.syncIntervalMs) {
      return this.currentResult
    }

    const updatedEntitlement = await syncLicenseWithPortal(key)
    if (updatedEntitlement) {
      this.currentResult = {
        valid: true,
        tier: updatedEntitlement.tier,
        entitlement: updatedEntitlement,
        daysRemaining: updatedEntitlement.expiresAt
          ? Math.max(0, Math.ceil((updatedEntitlement.expiresAt - now) / (1000 * 60 * 60 * 24)))
          : 9999,
        isExpired: updatedEntitlement.expiresAt ? now > updatedEntitlement.expiresAt : false,
      }
      this.lastSyncedAt = now
    }

    return this.currentResult
  }
}

export const licenseManager = LicenseManager.getInstance()

// ============================================================================
// Convenience Guards for Server Actions
// ============================================================================

/**
 * Guard decorator for protecting premium server actions.
 *
 * @example
 * ```ts
 * 'use server'
 *
 * async function _getAdvancedAnalytics() {
 *   // Implementation
 * }
 *
 * export const getAdvancedAnalytics = requireProFeature('analyticsPro', _getAdvancedAnalytics)
 * ```
 */
export function requireProFeature<TArgs extends unknown[], TResult>(
  feature: keyof LicenseFeatures,
  action: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    const manager = LicenseManager.getInstance()
    manager.assertFeature(feature)
    return action(...args)
  }
}

/**
 * Guard for protecting actions that consume a quota.
 *
 * @example
 * ```ts
 * 'use server'
 *
 * async function _sendBulkEmail(emails: string[]) {
 *   // Implementation
 * }
 *
 * export const sendBulkEmail = withQuotaEnforcement('monthlyEmails', _sendBulkEmail, {
 *   getIncrement: (emails) => emails.length,
 * })
 * ```
 */
export function withQuotaEnforcement<TArgs extends unknown[], TResult>(
  quotaName: keyof LicenseEntitlement['limits'],
  action: (...args: TArgs) => Promise<TResult>,
  options?: {
    /** Function to calculate increment from action args (default: 1) */
    getIncrement?: (...args: TArgs) => number
  },
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    const manager = LicenseManager.getInstance()
    const increment = options?.getIncrement?.(...args) ?? 1
    manager.incrementQuota(quotaName, increment)
    return action(...args)
  }
}
