/**
 * In-memory rate limiter for server actions and API endpoints.
 *
 * Uses a sliding-window algorithm. Stale buckets are pruned automatically to
 * prevent unbounded memory growth.
 *
 * NOTE: This is a single-process store. In horizontally-scaled / serverless
 * deployments each instance maintains its own counter, so the effective limit
 * is `maxRequests × numberOfInstances`. For strict global enforcement use a
 * shared store such as Redis (e.g. `@upstash/ratelimit`).
 */

interface Bucket {
  /** Request timestamps inside the current window. */
  timestamps: number[]
  /** Last time this bucket was pruned. */
  lastPruned: number
}

const store = new Map<string, Bucket>()

/** Prune the whole map if no global activity in 10 minutes. */
const GLOBAL_PRUNE_MS = 10 * 60 * 1000
let lastGlobalPrune = Date.now()

function globalPrune(now: number): void {
  if (now - lastGlobalPrune < GLOBAL_PRUNE_MS) return
  lastGlobalPrune = now
  for (const [key, bucket] of store) {
    if (now - bucket.lastPruned > GLOBAL_PRUNE_MS) {
      store.delete(key)
    }
  }
}

export interface RateLimitOptions {
  /** Maximum number of requests allowed within the window. */
  maxRequests: number
  /** Length of the sliding window in milliseconds. */
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  /**
   * Seconds until the oldest request in the window expires.
   * Only present when `allowed` is `false`.
   */
  retryAfter?: number
}

/**
 * Checks whether `identifier` is within the rate limit for `action`.
 *
 * @param identifier - IP address or any unique key to scope the bucket to.
 * @param action     - Namespace that separates counters for different endpoints.
 * @param options    - `maxRequests` and `windowMs`.
 *
 * @example
 * ```typescript
 * const { allowed, retryAfter } = rateLimit(ip, 'newsletter-subscribe', {
 *   maxRequests: 5,
 *   windowMs: 60_000,
 * })
 * if (!allowed) {
 *   return { success: false, message: `Too many attempts. Retry in ${retryAfter}s.` }
 * }
 * ```
 */
export function rateLimit(
  identifier: string,
  action: string,
  options: RateLimitOptions,
): RateLimitResult {
  const { maxRequests, windowMs } = options
  const key = `${action}:${identifier}`
  const now = Date.now()

  globalPrune(now)

  const bucket = store.get(key) ?? { timestamps: [], lastPruned: now }

  // Slide the window: drop timestamps older than windowMs
  const windowStart = now - windowMs
  bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart)
  bucket.lastPruned = now

  if (bucket.timestamps.length >= maxRequests) {
    // Earliest timestamp still inside the window determines when a slot opens
    const oldestInWindow = bucket.timestamps[0]!
    const retryAfter = Math.ceil((oldestInWindow + windowMs - now) / 1000)
    store.set(key, bucket)
    return { allowed: false, retryAfter }
  }

  bucket.timestamps.push(now)
  store.set(key, bucket)
  return { allowed: true }
}
