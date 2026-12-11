/**
 * @bunyaan/asaas/security
 *
 * Consolidated security utilities for the Asaas platform.
 * Import from this module to access all security features:
 * - Custom error classes
 * - Options validation
 * - Rate limiting middleware
 * - CSRF protection
 * - License enforcement
 *
 * @example
 * ```ts
 * import {
 *   // Errors
 *   AsaasError,
 *   AsaasConfigurationError,
 *   AsaasRateLimitError,
 *
 *   // Rate Limiting
 *   RateLimiters,
 *   rateLimitAction,
 *   createRateLimiter,
 *
 *   // CSRF Protection
 *   csrfProtectedAction,
 *   requireCsrfToken,
 *   generateCsrfToken,
 *
 *   // License Enforcement
 *   requireProFeature,
 *   withQuotaEnforcement,
 *
 *   // Validation
 *   validateAsaasOptions,
 *   assertValidAsaasOptions,
 * } from '@bunyaan/asaas/security'
 * ```
 */

// ============================================================================
// Error Classes
// ============================================================================
export {
  AsaasError,
  AsaasConfigurationError,
  AsaasAuthorizationError,
  AsaasValidationError,
  AsaasPaymentError,
  AsaasLicenseError,
  AsaasRateLimitError,
  AsaasErrorCodes,
  getErrorMessage,
  withAsaasErrorHandling,
  isAsaasErrorOfType,
  type AsaasErrorCode,
  type AsaasErrorContext,
} from '../core/errors'

// ============================================================================
// Options Validation
// ============================================================================
export {
  validateAsaasOptions,
  assertValidAsaasOptions,
  formatZodErrors,
  createLazyValidator,
  validateOption,
  AsaasPluginOptionsSchema,
  type OptionsValidationResult,
  type AsaasPluginOptionsInput,
  type AsaasPluginOptionsOutput,
} from '../core/validation/optionsSchema'

// ============================================================================
// Rate Limiting
// ============================================================================
export {
  // Core Functions
  checkRateLimit,
  consumeRateLimit,
  resetRateLimit,
  configureRateLimiter,
  setRateLimitStore,

  // Factory & Presets
  createRateLimiter,
  RateLimiters,

  // Action Wrappers
  rateLimitAction,
  rateLimitedHandler,
  withRateLimit,

  // Utilities
  getClientIp,
  defaultKeyGenerator,
  getRateLimitHeaders,

  // Store
  InMemoryRateLimitStore,

  // Types
  type RateLimitResult,
  type RateLimitOptions,
  type RateLimitStore,
  type RateLimiterConfig,
} from '../core/middleware'

// ============================================================================
// CSRF Protection
// ============================================================================
export {
  // Configuration
  configureCsrf,

  // Token Generation
  generateCsrfToken,
  generateCsrfTokenCookie,

  // Token Validation
  validateCsrfToken,
  requireCsrfToken,
  checkCsrfToken,

  // Request Helpers
  getCsrfTokenFromRequest,
  validateOrigin,

  // Action Wrappers
  csrfProtectedAction,
  csrfProtectedHandler,
  withCsrf,

  // Form Helpers
  getCsrfTokenForForm,
  createCsrfFetchOptions,

  // Types
  type CsrfTokenPayload,
  type CsrfValidationResult,
  type CsrfOptions,
  type CsrfConfig,
} from '../core/middleware'

// ============================================================================
// License Enforcement
// ============================================================================
export {
  LicenseManager,
  licenseManager,
  requireProFeature,
  withQuotaEnforcement,
  type LicenseEnforcementMode,
  type LicenseEnforcementOptions,
} from '../licensing/LicenseManager'

export { validateLicenseToken, isFeatureUnlocked, isQuotaExceeded } from '../licensing/validator'

export type {
  LicenseTier,
  LicenseFeatures,
  LicenseLimits,
  LicenseEntitlement,
  LicenseValidationResult,
} from '../licensing/types'
