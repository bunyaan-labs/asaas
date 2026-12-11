/**
 * @bunyaan/asaas — Rate Limiting Middleware
 *
 * Flexible rate limiting for server actions and API endpoints.
 * Uses sliding window algorithm for smooth rate limiting with
 * configurable storage backends (in-memory or Redis).
 */

import { AsaasRateLimitError, AsaasErrorCodes } from '../errors'

// ============================================================================
// Types & Interfaces
// ============================================================================

/**
 * Result of a rate limit check.
 */
export interface RateLimitResult {
  /** Whether the request is allowed */
  allowed: boolean
  /** Number of requests remaining in the current window */
  remaining: number
  /** Unix timestamp when the rate limit resets */
  resetAt: number
  /** Maximum requests allowed per window */
  limit: number
  /** Time window in milliseconds */
  windowMs: number
  /** Current request count in the window */
  current: number
}

/**
 * Storage interface for rate limit data.
 * Implement this to use Redis or other external storage.
 */
export interface RateLimitStore {
  /** Increment the counter and return the updated result */
  increment(key: string, windowMs: number): Promise<{ count: number; resetAt: number }>
  /** Reset/clear a specific key */
  reset(key: string): Promise<void>
  /** Get current state without incrementing */
  get(key: string): Promise<{ count: number; resetAt: number } | null>
}

/**
 * Options for rate limiting configuration.
 */
export interface RateLimitOptions {
  /** Maximum number of requests per window (default: 100) */
  limit?: number
  /** Time window in milliseconds (default: 60000 = 1 minute) */
  windowMs?: number
  /** Custom key generator function (default: IP-based) */
  keyGenerator?: (request?: Request) => string | Promise<string>
  /** Skip failed requests from rate limit count */
  skipFailedRequests?: boolean
  /** Skip successful requests from rate limit count */
  skipSuccessfulRequests?: boolean
  /** Custom message for rate limit error */
  message?: string
  /** Headers to include in response (default: true) */
  headers?: boolean
  /** Custom store implementation (default: in-memory) */
  store?: RateLimitStore
  /** Callback when rate limit is exceeded */
  onRateLimited?: (key: string, result: RateLimitResult) => void | Promise<void>
  /** Skip rate limiting entirely (useful for testing) */
  skip?: boolean | ((request?: Request) => boolean | Promise<boolean>)
  /** Prefix for rate limit keys (default: 'asaas_rl') */
  keyPrefix?: string
}

/**
 * Configuration for the rate limiter instance.
 */
export interface RateLimiterConfig {
  /** Default options applied to all rate limiters */
  defaults?: RateLimitOptions
  /** Named rate limit configurations */
  limits?: Record<string, RateLimitOptions>
  /** Global enabled/disabled flag */
  enabled?: boolean
}

// ============================================================================
// In-Memory Store Implementation
// ============================================================================

interface InMemoryEntry {
  count: number
  resetAt: number
  timestamps: number[] // For sliding window
}

/**
 * Default in-memory store with sliding window algorithm.
 * Suitable for single-instance deployments.
 */
export class InMemoryRateLimitStore implements RateLimitStore {
  private store = new Map<string, InMemoryEntry>()
  private cleanupInterval: ReturnType<typeof setInterval> | null = null

  constructor() {
    // Cleanup expired entries every minute
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000)
  }

  async increment(key: string, windowMs: number): Promise<{ count: number; resetAt: number }> {
    const now = Date.now()
    const windowStart = now - windowMs
    const resetAt = now + windowMs

    let entry = this.store.get(key)

    if (!entry) {
      entry = { count: 0, resetAt, timestamps: [] }
      this.store.set(key, entry)
    }

    // Sliding window: filter out timestamps outside the window
    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart)
    entry.timestamps.push(now)
    entry.count = entry.timestamps.length
    entry.resetAt = resetAt

    return { count: entry.count, resetAt: entry.resetAt }
  }

  async reset(key: string): Promise<void> {
    this.store.delete(key)
  }

  async get(key: string): Promise<{ count: number; resetAt: number } | null> {
    const entry = this.store.get(key)
    if (!entry) return null
    return { count: entry.count, resetAt: entry.resetAt }
  }

  private cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt < now) {
        this.store.delete(key)
      }
    }
  }

  /** Stop the cleanup interval (call when shutting down) */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
      this.cleanupInterval = null
    }
    this.store.clear()
  }
}

// ============================================================================
// Default Key Generator
// ============================================================================

/**
 * Extracts client IP from request headers.
 * Supports common proxy headers (X-Forwarded-For, X-Real-IP, CF-Connecting-IP).
 */
export async function getClientIp(request?: Request): Promise<string> {
  try {
    const { headers: getNextHeaders } = await import('next/headers')
    const headersList = await getNextHeaders()

    // Try common proxy headers first
    const forwardedFor = headersList.get('x-forwarded-for')
    if (forwardedFor) {
      // X-Forwarded-For can contain multiple IPs, get the first one
      return forwardedFor.split(',')[0].trim()
    }

    // Cloudflare
    const cfConnectingIp = headersList.get('cf-connecting-ip')
    if (cfConnectingIp) return cfConnectingIp

    // Nginx/other proxies
    const realIp = headersList.get('x-real-ip')
    if (realIp) return realIp

    // Vercel
    const vercelForwardedFor = headersList.get('x-vercel-forwarded-for')
    if (vercelForwardedFor) return vercelForwardedFor.split(',')[0].trim()

    // Fallback to request URL origin or anonymous
    return 'anonymous'
  } catch {
    return 'anonymous'
  }
}

/**
 * Default key generator using client IP.
 */
export async function defaultKeyGenerator(request?: Request): Promise<string> {
  const ip = await getClientIp(request)
  return ip
}

// ============================================================================
// Global Rate Limiter State
// ============================================================================

let globalStore: RateLimitStore | null = null
let globalConfig: RateLimiterConfig = {
  enabled: true,
  defaults: {
    limit: 100,
    windowMs: 60000, // 1 minute
    headers: true,
    keyPrefix: 'asaas_rl',
  },
  limits: {},
}

/**
 * Configure the global rate limiter.
 *
 * @param config - Rate limiter configuration
 *
 * @example
 * ```ts
 * configureRateLimiter({
 *   defaults: { limit: 50, windowMs: 60000 },
 *   limits: {
 *     'auth': { limit: 5, windowMs: 60000 },
 *     'payment': { limit: 10, windowMs: 60000 },
 *   },
 * })
 * ```
 */
export function configureRateLimiter(config: RateLimiterConfig): void {
  globalConfig = {
    ...globalConfig,
    ...config,
    defaults: {
      ...globalConfig.defaults,
      ...config.defaults,
    },
    limits: {
      ...globalConfig.limits,
      ...config.limits,
    },
  }
}

/**
 * Get or create the global rate limit store.
 */
function getStore(): RateLimitStore {
  if (!globalStore) {
    globalStore = new InMemoryRateLimitStore()
  }
  return globalStore
}

export type RateLimitRejectionObserver = (args: {
  ip?: string
  route?: string
  key: string
  result: RateLimitResult
}) => void

const rateLimitRejectionObservers = new Set<RateLimitRejectionObserver>()

export function registerRateLimitRejectionObserver(
  observer: RateLimitRejectionObserver,
): () => void {
  rateLimitRejectionObservers.add(observer)
  return () => {
    rateLimitRejectionObservers.delete(observer)
  }
}

function emitRateLimitRejection(args: {
  ip?: string
  route?: string
  key: string
  result: RateLimitResult
}): void {
  for (const observer of rateLimitRejectionObservers) {
    try {
      observer(args)
    } catch {
      // Never block request handling
    }
  }
}

/**
 * Set a custom store (e.g., Redis-backed store).
 */
export function setRateLimitStore(store: RateLimitStore): void {
  globalStore = store
}

// ============================================================================
// Core Rate Limiting Functions
// ============================================================================

/**
 * Check rate limit for a given key without incrementing.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const mergedOptions = { ...globalConfig.defaults, ...options }
  const { limit = 100, windowMs = 60000, keyPrefix = 'asaas_rl' } = mergedOptions

  const store = options.store || getStore()
  const fullKey = `${keyPrefix}:${key}`

  const entry = await store.get(fullKey)
  const current = entry?.count || 0
  const resetAt = entry?.resetAt || Date.now() + windowMs

  return {
    allowed: current < limit,
    remaining: Math.max(0, limit - current),
    resetAt,
    limit,
    windowMs,
    current,
  }
}

/**
 * Consume a rate limit token (increment counter).
 *
 * @param key - Unique identifier for rate limiting (e.g., user ID or IP)
 * @param options - Rate limit configuration
 * @returns Rate limit result
 *
 * @example
 * ```ts
 * const result = await consumeRateLimit('user:123')
 * if (!result.allowed) {
 *   throw AsaasRateLimitError.exceeded(result.limit, result.windowMs / 1000, result.resetAt)
 * }
 * ```
 */
export async function consumeRateLimit(
  key: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const mergedOptions = { ...globalConfig.defaults, ...options }
  const { limit = 100, windowMs = 60000, keyPrefix = 'asaas_rl' } = mergedOptions

  const store = options.store || getStore()
  const fullKey = `${keyPrefix}:${key}`

  const { count, resetAt } = await store.increment(fullKey, windowMs)

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt,
    limit,
    windowMs,
    current: count,
  }
}

/**
 * Reset rate limit for a specific key.
 */
export async function resetRateLimit(
  key: string,
  options: Pick<RateLimitOptions, 'keyPrefix' | 'store'> = {},
): Promise<void> {
  const { keyPrefix = globalConfig.defaults?.keyPrefix || 'asaas_rl' } = options
  const store = options.store || getStore()
  await store.reset(`${keyPrefix}:${key}`)
}

// ============================================================================
// Higher-Order Rate Limiting Wrappers
// ============================================================================

/**
 * Rate limit a server action.
 *
 * This is the primary way to add rate limiting to Next.js server actions.
 * Wraps an async function and enforces rate limits before execution.
 *
 * @param action - The server action to rate limit
 * @param options - Rate limit configuration
 * @returns Wrapped action that enforces rate limits
 *
 * @example
 * ```ts
 * // In your server action file
 * 'use server'
 *
 * async function _submitForm(data: FormData) {
 *   // Your action logic
 * }
 *
 * export const submitForm = rateLimitAction(_submitForm, {
 *   limit: 5,
 *   windowMs: 60000,
 *   message: 'Too many submissions. Please wait before trying again.',
 * })
 * ```
 */
export function rateLimitAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
  options: RateLimitOptions & { name?: string } = {},
): (...args: TArgs) => Promise<TResult> {
  const actionName = options.name || action.name || 'anonymous'

  return async (...args: TArgs): Promise<TResult> => {
    // Check if rate limiting is disabled
    if (!globalConfig.enabled) {
      return action(...args)
    }

    // Check skip condition
    if (options.skip) {
      const shouldSkip =
        typeof options.skip === 'function' ? await options.skip() : options.skip
      if (shouldSkip) {
        return action(...args)
      }
    }

    // Get named limit config or use provided options
    const namedConfig = globalConfig.limits?.[actionName]
    const mergedOptions = { ...globalConfig.defaults, ...namedConfig, ...options }

    // Generate rate limit key
    const keyGenerator = mergedOptions.keyGenerator || defaultKeyGenerator
    const baseKey = await keyGenerator()
    const key = `${actionName}:${baseKey}`

    // Consume rate limit
    const result = await consumeRateLimit(key, mergedOptions)

    if (!result.allowed) {
      emitRateLimitRejection({ ip: baseKey, route: actionName, key, result })
      // Call the onRateLimited callback if provided
      if (mergedOptions.onRateLimited) {
        await mergedOptions.onRateLimited(key, result)
      }

      const windowSeconds = Math.ceil((mergedOptions.windowMs || 60000) / 1000)
      throw AsaasRateLimitError.exceeded(result.limit, windowSeconds, result.resetAt)
    }

    // Execute the original action
    return action(...args)
  }
}

/**
 * Create a reusable rate limiter for specific use cases.
 *
 * @param name - Identifier for this rate limiter
 * @param options - Rate limit configuration
 * @returns A rate limiter object with check, consume, and wrap methods
 *
 * @example
 * ```ts
 * // Create a rate limiter for auth operations
 * const authRateLimiter = createRateLimiter('auth', {
 *   limit: 5,
 *   windowMs: 300000, // 5 minutes
 * })
 *
 * // Use in server action
 * export async function login(credentials: Credentials) {
 *   await authRateLimiter.consume(credentials.email)
 *   // ... login logic
 * }
 * ```
 */
export function createRateLimiter(name: string, options: RateLimitOptions = {}) {
  const mergedOptions = { ...globalConfig.defaults, ...options }

  return {
    name,

    /**
     * Check rate limit without consuming a token.
     */
    async check(identifier: string): Promise<RateLimitResult> {
      const key = `${name}:${identifier}`
      return checkRateLimit(key, mergedOptions)
    },

    /**
     * Consume a rate limit token. Throws if limit exceeded.
     */
    async consume(identifier: string): Promise<RateLimitResult> {
      const key = `${name}:${identifier}`
      const result = await consumeRateLimit(key, mergedOptions)

      if (!result.allowed) {
        emitRateLimitRejection({ ip: identifier, route: name, key, result })
        const windowSeconds = Math.ceil((mergedOptions.windowMs || 60000) / 1000)
        throw AsaasRateLimitError.exceeded(result.limit, windowSeconds, result.resetAt)
      }

      return result
    },

    /**
     * Try to consume a token, returns result without throwing.
     */
    async tryConsume(identifier: string): Promise<RateLimitResult> {
      const key = `${name}:${identifier}`
      return consumeRateLimit(key, mergedOptions)
    },

    /**
     * Reset rate limit for an identifier.
     */
    async reset(identifier: string): Promise<void> {
      const key = `${name}:${identifier}`
      await resetRateLimit(key, mergedOptions)
    },

    /**
     * Wrap an action with rate limiting.
     */
    wrap<TArgs extends unknown[], TResult>(
      action: (...args: TArgs) => Promise<TResult>,
      keyExtractor?: (...args: TArgs) => string | Promise<string>,
    ): (...args: TArgs) => Promise<TResult> {
      return async (...args: TArgs): Promise<TResult> => {
        const identifier = keyExtractor
          ? await keyExtractor(...args)
          : await defaultKeyGenerator()

        await this.consume(identifier)
        return action(...args)
      }
    },
  }
}

// ============================================================================
// Preset Rate Limiters for Common Use Cases
// ============================================================================

/**
 * Rate limiter presets for common operations.
 */
export const RateLimiters = {
  /**
   * Strict rate limiter for authentication (5 attempts per 5 minutes).
   */
  auth: createRateLimiter('auth', {
    limit: 5,
    windowMs: 300000, // 5 minutes
  }),

  /**
   * Rate limiter for password reset (3 attempts per hour).
   */
  passwordReset: createRateLimiter('password_reset', {
    limit: 3,
    windowMs: 3600000, // 1 hour
  }),

  /**
   * Rate limiter for payment operations (10 per minute).
   */
  payment: createRateLimiter('payment', {
    limit: 10,
    windowMs: 60000, // 1 minute
  }),

  /**
   * Rate limiter for form submissions (20 per minute).
   */
  formSubmission: createRateLimiter('form_submission', {
    limit: 20,
    windowMs: 60000, // 1 minute
  }),

  /**
   * Rate limiter for API requests (100 per minute).
   */
  api: createRateLimiter('api', {
    limit: 100,
    windowMs: 60000, // 1 minute
  }),

  /**
   * Rate limiter for search queries (30 per minute).
   */
  search: createRateLimiter('search', {
    limit: 30,
    windowMs: 60000, // 1 minute
  }),

  /**
   * Rate limiter for file uploads (10 per minute).
   */
  upload: createRateLimiter('upload', {
    limit: 10,
    windowMs: 60000, // 1 minute
  }),

  /**
   * Rate limiter for email sending (5 per minute).
   */
  email: createRateLimiter('email', {
    limit: 5,
    windowMs: 60000, // 1 minute
  }),
}

// ============================================================================
// HTTP Response Helpers
// ============================================================================

/**
 * Generate rate limit headers for HTTP responses.
 */
export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
    'Retry-After': String(Math.max(0, Math.ceil((result.resetAt - Date.now()) / 1000))),
  }
}

/**
 * Create a rate limited API handler for Next.js route handlers.
 *
 * @example
 * ```ts
 * // app/api/data/route.ts
 * import { rateLimitedHandler } from '@bunyaan/asaas/middleware'
 *
 * export const GET = rateLimitedHandler(
 *   async (request) => {
 *     return Response.json({ data: 'hello' })
 *   },
 *   { limit: 50, windowMs: 60000 }
 * )
 * ```
 */
export function rateLimitedHandler(
  handler: (request: Request) => Promise<Response>,
  options: RateLimitOptions & { name?: string } = {},
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    // Check if rate limiting is disabled
    if (!globalConfig.enabled) {
      return handler(request)
    }

    // Check skip condition
    if (options.skip) {
      const shouldSkip =
        typeof options.skip === 'function' ? await options.skip(request) : options.skip
      if (shouldSkip) {
        return handler(request)
      }
    }

    const mergedOptions = { ...globalConfig.defaults, ...options }
    const handlerName = options.name || 'api'

    // Generate rate limit key
    const keyGenerator = mergedOptions.keyGenerator || defaultKeyGenerator
    const baseKey = await keyGenerator(request)
    const key = `${handlerName}:${baseKey}`

    // Consume rate limit
    const result = await consumeRateLimit(key, mergedOptions)

    // Prepare headers
    const rateLimitHeaders = mergedOptions.headers !== false ? getRateLimitHeaders(result) : {}

    if (!result.allowed) {
      emitRateLimitRejection({ ip: baseKey, route: handlerName, key, result })
      // Call the onRateLimited callback if provided
      if (mergedOptions.onRateLimited) {
        await mergedOptions.onRateLimited(key, result)
      }

      const windowSeconds = Math.ceil((mergedOptions.windowMs || 60000) / 1000)
      const error = AsaasRateLimitError.exceeded(result.limit, windowSeconds, result.resetAt)

      return new Response(JSON.stringify(error.toJSON()), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          ...error.toHeaders(),
        },
      })
    }

    // Execute the handler
    const response = await handler(request)

    // Add rate limit headers to successful responses
    if (mergedOptions.headers !== false) {
      const newHeaders = new Headers(response.headers)
      for (const [key, value] of Object.entries(rateLimitHeaders)) {
        newHeaders.set(key, value)
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders,
      })
    }

    return response
  }
}

// ============================================================================
// Middleware for Payload Endpoints
// ============================================================================

/**
 * Create rate limiting middleware for Payload custom endpoints.
 *
 * @example
 * ```ts
 * // In your endpoint definition
 * {
 *   path: '/webhook',
 *   method: 'post',
 *   handler: withRateLimit(
 *     async (req) => {
 *       // Your handler logic
 *       return Response.json({ success: true })
 *     },
 *     { limit: 10, windowMs: 60000 }
 *   ),
 * }
 * ```
 */
export function withRateLimit(
  handler: (req: Request) => Promise<Response>,
  options: RateLimitOptions & { name?: string } = {},
): (req: Request) => Promise<Response> {
  return rateLimitedHandler(handler, options)
}
