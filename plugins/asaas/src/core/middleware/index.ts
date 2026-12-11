/**
 * @bunyaan/asaas — Middleware Exports
 *
 * Security and utility middleware for server actions and API endpoints.
 *
 * This module provides:
 * - **Rate Limiting**: Sliding window algorithm with configurable stores
 * - **CSRF Protection**: Signed token pattern with double-submit cookie support
 *
 * @packageDocumentation
 */

// ============================================================================
// Rate Limiting
// ============================================================================

export {
  // Core Rate Limiting
  checkRateLimit,
  consumeRateLimit,
  resetRateLimit,
  configureRateLimiter,
  setRateLimitStore,

  // Rate Limiter Factory
  createRateLimiter,
  RateLimiters,

  // Action & Handler Wrappers
  rateLimitAction,
  rateLimitedHandler,
  withRateLimit,

  // Utilities
  getClientIp,
  defaultKeyGenerator,
  getRateLimitHeaders,

  // Store Implementations
  InMemoryRateLimitStore,

  // Types
  type RateLimitResult,
  type RateLimitOptions,
  type RateLimitStore,
  type RateLimiterConfig,
} from './rateLimiter'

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

  // Action & Handler Wrappers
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
} from './csrf'
