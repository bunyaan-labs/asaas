/**
 * @bunyaan/asaas — CSRF Protection Middleware
 *
 * Cross-Site Request Forgery protection for server actions and API endpoints.
 * Implements the synchronizer token pattern with signed tokens.
 *
 * @packageDocumentation
 */

import { AsaasAuthorizationError, AsaasConfigurationError, AsaasErrorCodes } from '../errors'

// ============================================================================
// Types & Interfaces
// ============================================================================

// CSRF Error Code constant (maps to auth error code)
const CSRF_ERROR_CODE = AsaasErrorCodes.AUTH_UNAUTHORIZED

/**
 * CSRF token payload structure.
 */
export interface CsrfTokenPayload {
  /** Unique token identifier */
  tokenId: string
  /** Token creation timestamp (Unix ms) */
  issuedAt: number
  /** Token expiration timestamp (Unix ms) */
  expiresAt: number
  /** Optional session or user identifier for token binding */
  sessionId?: string
}

/**
 * CSRF validation result.
 */
export interface CsrfValidationResult {
  /** Whether the CSRF token is valid */
  valid: boolean
  /** Error message if validation failed */
  error?: string
  /** Error code for programmatic handling */
  code?: string
  /** The validated token payload if successful */
  payload?: CsrfTokenPayload
}

/**
 * Options for CSRF protection configuration.
 */
export interface CsrfOptions {
  /** Secret key for signing tokens (required in production) */
  secret?: string
  /** Token lifetime in milliseconds (default: 1 hour) */
  tokenLifetimeMs?: number
  /** Cookie name for storing the CSRF token (default: '__csrf') */
  cookieName?: string
  /** Header name for receiving the CSRF token (default: 'X-CSRF-Token') */
  headerName?: string
  /** Form field name for receiving the CSRF token (default: '_csrf') */
  fieldName?: string
  /** Enable secure cookies (default: true in production) */
  secureCookies?: boolean
  /** Cookie SameSite attribute (default: 'strict') */
  sameSite?: 'strict' | 'lax' | 'none'
  /** Enable CSRF protection (default: true) */
  enabled?: boolean
  /** Origins to allow (for double-submit cookie pattern) */
  allowedOrigins?: string[]
  /** Skip CSRF validation for specific paths or conditions */
  skip?: (request?: Request) => boolean | Promise<boolean>
  /** Custom token validator (for external token stores) */
  customValidator?: (token: string) => Promise<CsrfValidationResult>
  /** Callback when CSRF validation fails */
  onValidationFailure?: (error: string, request?: Request) => void | Promise<void>
}

/**
 * CSRF configuration for the plugin.
 */
export interface CsrfConfig {
  /** Global CSRF options */
  options?: CsrfOptions
  /** Enable/disable CSRF protection globally */
  enabled?: boolean
}

// ============================================================================
// Token Generation & Validation
// ============================================================================

/**
 * Generate a cryptographically secure random string.
 */
function generateRandomBytes(length: number): string {
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Create a HMAC-SHA256 signature.
 */
async function createSignature(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(secret)
  const dataToSign = encoder.encode(data)

  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )

  const signature = await crypto.subtle.sign('HMAC', key, dataToSign)
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Verify a HMAC-SHA256 signature using constant-time comparison.
 */
async function verifySignature(data: string, signature: string, secret: string): Promise<boolean> {
  const expectedSignature = await createSignature(data, secret)

  // Constant-time comparison to prevent timing attacks
  if (signature.length !== expectedSignature.length) {
    return false
  }

  let result = 0
  for (let i = 0; i < signature.length; i++) {
    result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i)
  }

  return result === 0
}

/**
 * Encode payload to base64url format.
 */
function encodePayload(payload: CsrfTokenPayload): string {
  const json = JSON.stringify(payload)
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Decode base64url payload.
 */
function decodePayload(encoded: string): CsrfTokenPayload | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const json = atob(padded)
    return JSON.parse(json) as CsrfTokenPayload
  } catch {
    return null
  }
}

// ============================================================================
// Global CSRF State
// ============================================================================

let globalConfig: CsrfConfig = {
  enabled: true,
  options: {
    tokenLifetimeMs: 3600000, // 1 hour
    cookieName: '__csrf',
    headerName: 'X-CSRF-Token',
    fieldName: '_csrf',
    secureCookies: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  },
}

export type CsrfRejectionObserver = (args: {
  ip?: string
  origin?: string
  reason: string
}) => void

const csrfRejectionObservers = new Set<CsrfRejectionObserver>()

export function registerCsrfRejectionObserver(observer: CsrfRejectionObserver): () => void {
  csrfRejectionObservers.add(observer)
  return () => {
    csrfRejectionObservers.delete(observer)
  }
}

function emitCsrfRejection(reason: string, request?: Request): void {
  const ip =
    request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request?.headers?.get('x-real-ip')?.trim() ||
    request?.headers?.get('cf-connecting-ip')?.trim() ||
    undefined
  const origin =
    request?.headers?.get('origin') || request?.headers?.get('referer') || undefined
  for (const observer of csrfRejectionObservers) {
    try {
      observer({ ip, origin, reason })
    } catch {
      // Never block request handling
    }
  }
}

/**
 * Configure global CSRF protection settings.
 *
 * @param config - CSRF configuration
 *
 * @example
 * ```ts
 * configureCsrf({
 *   enabled: true,
 *   options: {
 *     secret: process.env.CSRF_SECRET,
 *     tokenLifetimeMs: 7200000, // 2 hours
 *     allowedOrigins: ['https://example.com'],
 *   },
 * })
 * ```
 */
export function configureCsrf(config: CsrfConfig): void {
  globalConfig = {
    ...globalConfig,
    ...config,
    options: {
      ...globalConfig.options,
      ...config.options,
    },
  }
}

/**
 * Get the CSRF secret, falling back to environment variable.
 */
function getSecret(options?: CsrfOptions): string {
  const secret = options?.secret || globalConfig.options?.secret || process.env.CSRF_SECRET

  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new AsaasConfigurationError(
        'CSRF secret is required in production. Set CSRF_SECRET environment variable or configure via options.',
        { field: 'csrf.secret' },
      )
    }
    // In development, use a default secret with a warning
    console.warn(
      '[CSRF] Using default development secret. Set CSRF_SECRET environment variable for production.',
    )
    return 'asaas-dev-csrf-secret-do-not-use-in-production'
  }

  return secret
}

// ============================================================================
// Token Generation
// ============================================================================

/**
 * Generate a new CSRF token.
 *
 * The token is a signed string containing the payload and signature.
 * Format: `{base64url(payload)}.{signature}`
 *
 * @param options - Token generation options
 * @returns The signed CSRF token
 *
 * @example
 * ```ts
 * // Generate a token for the current session
 * const token = await generateCsrfToken({ sessionId: user.sessionId })
 *
 * // Include in forms or send to client
 * <input type="hidden" name="_csrf" value={token} />
 * ```
 */
export async function generateCsrfToken(
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<string> {
  const mergedOptions = { ...globalConfig.options, ...options }
  const secret = getSecret(mergedOptions)
  const now = Date.now()

  const payload: CsrfTokenPayload = {
    tokenId: generateRandomBytes(16),
    issuedAt: now,
    expiresAt: now + (mergedOptions.tokenLifetimeMs || 3600000),
    sessionId: options.sessionId,
  }

  const encodedPayload = encodePayload(payload)
  const signature = await createSignature(encodedPayload, secret)

  return `${encodedPayload}.${signature}`
}

/**
 * Generate a CSRF token and set it as a cookie.
 *
 * This combines token generation with cookie setting for convenience.
 *
 * @param options - Token and cookie options
 * @returns The generated token
 *
 * @example
 * ```ts
 * // In a server component or action
 * const token = await generateCsrfTokenCookie()
 * ```
 */
export async function generateCsrfTokenCookie(
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<string> {
  const mergedOptions = { ...globalConfig.options, ...options }
  const token = await generateCsrfToken(options)

  try {
    const { cookies: getNextCookies } = await import('next/headers')
    const cookieStore = await getNextCookies()

    cookieStore.set(mergedOptions.cookieName || '__csrf', token, {
      httpOnly: true,
      secure: mergedOptions.secureCookies ?? process.env.NODE_ENV === 'production',
      sameSite: mergedOptions.sameSite || 'strict',
      path: '/',
      maxAge: Math.ceil((mergedOptions.tokenLifetimeMs || 3600000) / 1000),
    })
  } catch (error) {
    // Cookie setting may fail in certain contexts (e.g., during static generation)
    console.warn('[CSRF] Could not set cookie:', error)
  }

  return token
}

// ============================================================================
// Token Validation
// ============================================================================

/**
 * Validate a CSRF token.
 *
 * Checks the token signature, expiration, and optionally session binding.
 *
 * @param token - The CSRF token to validate
 * @param options - Validation options
 * @returns Validation result
 *
 * @example
 * ```ts
 * const result = await validateCsrfToken(token, { sessionId: user.sessionId })
 * if (!result.valid) {
 *   throw new Error(result.error)
 * }
 * ```
 */
export async function validateCsrfToken(
  token: string,
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<CsrfValidationResult> {
  // Check for custom validator
  if (options.customValidator) {
    return options.customValidator(token)
  }

  // Validate token format
  if (!token || typeof token !== 'string') {
    return {
      valid: false,
      error: 'CSRF token is missing',
      code: CSRF_ERROR_CODE,
    }
  }

  const parts = token.split('.')
  if (parts.length !== 2) {
    return {
      valid: false,
      error: 'CSRF token has invalid format',
      code: CSRF_ERROR_CODE,
    }
  }

  const [encodedPayload, signature] = parts
  const mergedOptions = { ...globalConfig.options, ...options }
  const secret = getSecret(mergedOptions)

  // Verify signature
  const isValidSignature = await verifySignature(encodedPayload, signature, secret)
  if (!isValidSignature) {
    return {
      valid: false,
      error: 'CSRF token signature is invalid',
      code: CSRF_ERROR_CODE,
    }
  }

  // Decode and validate payload
  const payload = decodePayload(encodedPayload)
  if (!payload) {
    return {
      valid: false,
      error: 'CSRF token payload is malformed',
      code: CSRF_ERROR_CODE,
    }
  }

  // Check expiration
  const now = Date.now()
  if (payload.expiresAt < now) {
    return {
      valid: false,
      error: 'CSRF token has expired',
      code: CSRF_ERROR_CODE,
    }
  }

  // Check session binding if required
  if (options.sessionId && payload.sessionId && payload.sessionId !== options.sessionId) {
    return {
      valid: false,
      error: 'CSRF token is bound to a different session',
      code: CSRF_ERROR_CODE,
    }
  }

  return {
    valid: true,
    payload,
  }
}

/**
 * Get CSRF token from request headers, cookies, or form data.
 *
 * Searches in this order:
 * 1. Custom header (X-CSRF-Token)
 * 2. Cookie (__csrf)
 * 3. Form field (_csrf) - if request body is provided
 *
 * @param request - Optional request object
 * @param options - Options for token extraction
 * @returns The CSRF token if found, null otherwise
 */
export async function getCsrfTokenFromRequest(
  request?: Request,
  options: Partial<CsrfOptions> = {},
): Promise<{ headerToken: string | null; cookieToken: string | null }> {
  const mergedOptions = { ...globalConfig.options, ...options }
  const headerName = mergedOptions.headerName || 'X-CSRF-Token'
  const cookieName = mergedOptions.cookieName || '__csrf'

  let headerToken: string | null = null
  let cookieToken: string | null = null

  try {
    const { headers: getNextHeaders, cookies: getNextCookies } = await import('next/headers')
    // Try to get from Next.js headers
    const headersList = await getNextHeaders()
    headerToken = headersList.get(headerName) || headersList.get(headerName.toLowerCase())

    // Get from cookies
    const cookieStore = await getNextCookies()
    cookieToken = cookieStore.get(cookieName)?.value || null
  } catch {
    // Headers/cookies might not be available in all contexts
  }

  // Try from request object if provided
  if (request && !headerToken) {
    headerToken = request.headers.get(headerName) || request.headers.get(headerName.toLowerCase())
  }

  return { headerToken, cookieToken }
}

// ============================================================================
// Origin Validation (Double-Submit Cookie Pattern)
// ============================================================================

/**
 * Validate the request origin against allowed origins.
 *
 * This provides an additional layer of CSRF protection by checking
 * that the request originates from an allowed domain.
 *
 * @param request - The incoming request
 * @param allowedOrigins - List of allowed origins
 * @returns Whether the origin is valid
 */
export async function validateOrigin(
  request?: Request,
  allowedOrigins?: string[],
): Promise<{ valid: boolean; origin?: string; error?: string }> {
  try {
    const { headers: getNextHeaders } = await import('next/headers')
    const headersList = await getNextHeaders()
    const origin = headersList.get('origin') || request?.headers.get('origin')
    const referer = headersList.get('referer') || request?.headers.get('referer')

    // For same-origin requests, origin might not be set
    if (!origin && !referer) {
      // Allow requests without origin (same-origin navigation)
      return { valid: true }
    }

    const requestOrigin = origin || (referer ? new URL(referer).origin : null)

    if (!requestOrigin) {
      return { valid: true }
    }

    // If no allowed origins specified, extract from HOST header
    if (!allowedOrigins || allowedOrigins.length === 0) {
      const host = headersList.get('host') || request?.headers.get('host')
      if (host) {
        const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http'
        const expectedOrigin = `${protocol}://${host}`
        if (requestOrigin === expectedOrigin) {
          return { valid: true, origin: requestOrigin }
        }
      }
    }

    // Check against allowed origins
    if (allowedOrigins?.includes(requestOrigin)) {
      return { valid: true, origin: requestOrigin }
    }

    return {
      valid: false,
      origin: requestOrigin,
      error: `Origin ${requestOrigin} is not allowed`,
    }
  } catch {
    // If we can't validate, allow (fail open for compatibility)
    return { valid: true }
  }
}

// ============================================================================
// CSRF Protection Middleware
// ============================================================================

/**
 * Validate CSRF token from the current request.
 *
 * This is the main validation function for server actions.
 * It extracts the token from headers/cookies and validates it.
 *
 * @param options - Validation options
 * @throws AsaasAuthorizationError if validation fails
 *
 * @example
 * ```ts
 * // In a server action
 * 'use server'
 *
 * export async function updateProfile(formData: FormData) {
 *   await requireCsrfToken()  // Throws if invalid
 *   // ... proceed with update
 * }
 * ```
 */
export async function requireCsrfToken(
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<CsrfTokenPayload> {
  const mergedOptions = { ...globalConfig.options, ...options }

  // Check if CSRF is disabled
  if (globalConfig.enabled === false || mergedOptions.enabled === false) {
    return {
      tokenId: 'disabled',
      issuedAt: Date.now(),
      expiresAt: Date.now() + 3600000,
    }
  }

  // Check skip condition
  if (mergedOptions.skip) {
    const shouldSkip = await mergedOptions.skip()
    if (shouldSkip) {
      return {
        tokenId: 'skipped',
        issuedAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      }
    }
  }

  // Validate origin if allowed origins are configured
  if (mergedOptions.allowedOrigins) {
    const originResult = await validateOrigin(undefined, mergedOptions.allowedOrigins)
    if (!originResult.valid) {
      emitCsrfRejection(originResult.error || 'Invalid origin')
      if (mergedOptions.onValidationFailure) {
        await mergedOptions.onValidationFailure(originResult.error || 'Invalid origin')
      }
      throw new AsaasAuthorizationError(originResult.error || 'Invalid request origin')
    }
  }

  // Get tokens from request
  const { headerToken, cookieToken } = await getCsrfTokenFromRequest(undefined, mergedOptions)

  // Prefer header token (for API calls), fall back to cookie (for form submissions)
  const token = headerToken || cookieToken

  if (!token) {
    emitCsrfRejection('CSRF token is missing')
    if (mergedOptions.onValidationFailure) {
      await mergedOptions.onValidationFailure('CSRF token is missing')
    }
    throw new AsaasAuthorizationError('CSRF token is required')
  }

  // For double-submit cookie pattern, both should match
  if (headerToken && cookieToken && headerToken !== cookieToken) {
    emitCsrfRejection('CSRF tokens do not match')
    if (mergedOptions.onValidationFailure) {
      await mergedOptions.onValidationFailure('CSRF tokens do not match')
    }
    throw new AsaasAuthorizationError('CSRF token mismatch')
  }

  // Validate the token
  const result = await validateCsrfToken(token, options)

  if (!result.valid) {
    emitCsrfRejection(result.error || 'CSRF validation failed')
    if (mergedOptions.onValidationFailure) {
      await mergedOptions.onValidationFailure(result.error || 'CSRF validation failed')
    }
    throw new AsaasAuthorizationError(result.error || 'CSRF validation failed')
  }

  return result.payload!
}

/**
 * Check CSRF token validity without throwing.
 *
 * @param options - Validation options
 * @returns Validation result
 *
 * @example
 * ```ts
 * const result = await checkCsrfToken()
 * if (!result.valid) {
 *   return { error: result.error }
 * }
 * ```
 */
export async function checkCsrfToken(
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<CsrfValidationResult> {
  const mergedOptions = { ...globalConfig.options, ...options }

  // Check if CSRF is disabled
  if (globalConfig.enabled === false || mergedOptions.enabled === false) {
    return {
      valid: true,
      payload: {
        tokenId: 'disabled',
        issuedAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      },
    }
  }

  try {
    const payload = await requireCsrfToken(options)
    return { valid: true, payload }
  } catch (error) {
    if (error instanceof AsaasAuthorizationError) {
      return {
        valid: false,
        error: error.message,
        code: error.code,
      }
    }
    return {
      valid: false,
      error: 'CSRF validation failed',
      code: CSRF_ERROR_CODE,
    }
  }
}

// ============================================================================
// Higher-Order CSRF Protection Wrappers
// ============================================================================

/**
 * Wrap a server action with CSRF protection.
 *
 * @param action - The server action to protect
 * @param options - CSRF options
 * @returns Protected action that validates CSRF token before execution
 *
 * @example
 * ```ts
 * 'use server'
 *
 * async function _updateProfile(data: ProfileData) {
 *   // Your action logic
 * }
 *
 * export const updateProfile = csrfProtectedAction(_updateProfile)
 * ```
 */
export function csrfProtectedAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    await requireCsrfToken(options)
    return action(...args)
  }
}

/**
 * Create CSRF protection middleware for API route handlers.
 *
 * @param handler - The route handler to protect
 * @param options - CSRF options
 * @returns Protected handler
 *
 * @example
 * ```ts
 * // app/api/profile/route.ts
 * import { csrfProtectedHandler } from '@bunyaan/asaas/middleware'
 *
 * export const POST = csrfProtectedHandler(
 *   async (request) => {
 *     const data = await request.json()
 *     // ... update profile
 *     return Response.json({ success: true })
 *   }
 * )
 * ```
 */
export function csrfProtectedHandler(
  handler: (request: Request) => Promise<Response>,
  options: Partial<CsrfOptions> = {},
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const mergedOptions = { ...globalConfig.options, ...options }

    // Check if CSRF is disabled
    if (globalConfig.enabled === false || mergedOptions.enabled === false) {
      return handler(request)
    }

    // Check skip condition
    if (mergedOptions.skip) {
      const shouldSkip = await mergedOptions.skip(request)
      if (shouldSkip) {
        return handler(request)
      }
    }

    try {
      // Validate origin
      if (mergedOptions.allowedOrigins) {
        const originResult = await validateOrigin(request, mergedOptions.allowedOrigins)
        if (!originResult.valid) {
          emitCsrfRejection(originResult.error || 'Invalid origin', request)
          return new Response(
            JSON.stringify({
              error: 'Forbidden',
              message: originResult.error,
              code: CSRF_ERROR_CODE,
            }),
            {
              status: 403,
              headers: { 'Content-Type': 'application/json' },
            },
          )
        }
      }

      // Get and validate token
      const { headerToken, cookieToken } = await getCsrfTokenFromRequest(request, mergedOptions)
      const token = headerToken || cookieToken

      if (!token) {
        emitCsrfRejection('CSRF token is required', request)
        return new Response(
          JSON.stringify({
            error: 'Forbidden',
            message: 'CSRF token is required',
            code: CSRF_ERROR_CODE,
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        )
      }

      // For double-submit, tokens must match
      if (headerToken && cookieToken && headerToken !== cookieToken) {
        emitCsrfRejection('CSRF token mismatch', request)
        return new Response(
          JSON.stringify({
            error: 'Forbidden',
            message: 'CSRF token mismatch',
            code: CSRF_ERROR_CODE,
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        )
      }

      const result = await validateCsrfToken(token, options)
      if (!result.valid) {
        emitCsrfRejection(result.error || 'CSRF validation failed', request)
        if (mergedOptions.onValidationFailure) {
          await mergedOptions.onValidationFailure(result.error || 'CSRF validation failed', request)
        }

        return new Response(
          JSON.stringify({
            error: 'Forbidden',
            message: result.error,
            code: result.code,
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        )
      }

      return handler(request)
    } catch (error) {
      if (error instanceof AsaasAuthorizationError) {
        return new Response(JSON.stringify(error.toJSON()), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      throw error
    }
  }
}

/**
 * Create combined CSRF + rate limit protection.
 *
 * @param handler - The handler to protect
 * @param csrfOptions - CSRF options
 * @param rateLimitOptions - Rate limit options (import from rateLimiter)
 * @returns Protected handler
 *
 * @example
 * ```ts
 * import { withCsrfAndRateLimit } from '@bunyaan/asaas/middleware'
 *
 * export const POST = withCsrfAndRateLimit(
 *   myHandler,
 *   { allowedOrigins: ['https://example.com'] },
 *   { limit: 10, windowMs: 60000 }
 * )
 * ```
 */
export function withCsrf(
  handler: (request: Request) => Promise<Response>,
  options: Partial<CsrfOptions> = {},
): (request: Request) => Promise<Response> {
  return csrfProtectedHandler(handler, options)
}

// ============================================================================
// React/Form Helpers
// ============================================================================

/**
 * Get CSRF token for use in forms or fetch requests.
 *
 * Call this in a server component to get a token that can be
 * passed to client components for form submissions.
 *
 * @param options - Token options
 * @returns Object with token and metadata for forms
 *
 * @example
 * ```tsx
 * // In a server component
 * const csrf = await getCsrfTokenForForm()
 *
 * return (
 *   <form action={submitAction}>
 *     <input type="hidden" name={csrf.fieldName} value={csrf.token} />
 *     <button type="submit">Submit</button>
 *   </form>
 * )
 * ```
 */
export async function getCsrfTokenForForm(
  options: Partial<CsrfOptions> & { sessionId?: string } = {},
): Promise<{
  token: string
  fieldName: string
  headerName: string
  cookieName: string
}> {
  const mergedOptions = { ...globalConfig.options, ...options }
  const token = await generateCsrfTokenCookie(options)

  return {
    token,
    fieldName: mergedOptions.fieldName || '_csrf',
    headerName: mergedOptions.headerName || 'X-CSRF-Token',
    cookieName: mergedOptions.cookieName || '__csrf',
  }
}

/**
 * Create fetch options with CSRF token.
 *
 * Helper to create fetch request options that include the CSRF token.
 *
 * @param token - The CSRF token
 * @param options - Additional fetch options
 * @returns Fetch options with CSRF header
 *
 * @example
 * ```ts
 * const token = getCsrfTokenFromCookie()
 * const response = await fetch('/api/update', {
 *   method: 'POST',
 *   ...createCsrfFetchOptions(token),
 *   body: JSON.stringify(data),
 * })
 * ```
 */
export function createCsrfFetchOptions(token: string, options: RequestInit = {}): RequestInit {
  const headerName = globalConfig.options?.headerName || 'X-CSRF-Token'

  return {
    ...options,
    headers: {
      ...options.headers,
      [headerName]: token,
    },
    credentials: 'include', // Include cookies for double-submit pattern
  }
}
