/**
 * Lightweight in-process rate limiter for the inline-edit endpoints.
 *
 * Uses a sliding-window token-bucket algorithm keyed by user ID.
 * No external dependencies — state lives in a Map on the Payload instance
 * via `config.custom.frontendEditor.rateLimiter`.
 *
 * Default limits (configurable via plugin options):
 *   - 30 requests per 60-second window per user
 *
 * This is a best-effort guard against accidental flooding or scripted abuse.
 * For production deployments under heavy traffic, prefer a Redis-backed limiter.
 */

export interface RateLimiterOptions {
  /**
   * Maximum number of requests allowed per window.
   * @default 30
   */
  maxRequests?: number
  /**
   * Window duration in milliseconds.
   * @default 60_000 (60 seconds)
   */
  windowMs?: number
}

export interface RateLimiter {
  /** Returns true when the request is allowed, false when the limit is exceeded. */
  check(userId: string): boolean
  /** Resets the counter for a specific user (e.g. after a successful logout). */
  reset(userId: string): void
}

interface Bucket {
  count: number
  windowStart: number
}

/**
 * Creates a new sliding-window rate limiter instance.
 *
 * @example
 * ```typescript
 * const limiter = createRateLimiter({ maxRequests: 20, windowMs: 30_000 })
 * if (!limiter.check(userId)) {
 *   return Response.json({ error: 'Too many requests' }, { status: 429 })
 * }
 * ```
 */
export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiter {
  const maxRequests = options.maxRequests ?? 30
  const windowMs = options.windowMs ?? 60_000

  // Map is garbage-collected normally; stale buckets are pruned periodically
  // rather than on every request to avoid unnecessary O(n) scans under load.
  const buckets = new Map<string, Bucket>()
  let lastPrunedAt = 0

  function prune(now: number): void {
    for (const [key, bucket] of buckets) {
      if (now - bucket.windowStart > windowMs) {
        buckets.delete(key)
      }
    }
    lastPrunedAt = now
  }

  return {
    check(userId: string): boolean {
      const now = Date.now()
      if (now - lastPrunedAt >= windowMs || buckets.size >= 1000) {
        prune(now)
      }

      const existing = buckets.get(userId)

      if (!existing || now - existing.windowStart > windowMs) {
        // Start a fresh window
        buckets.set(userId, { count: 1, windowStart: now })
        return true
      }

      if (existing.count >= maxRequests) {
        return false
      }

      existing.count += 1
      return true
    },

    reset(userId: string): void {
      buckets.delete(userId)
    },
  }
}
