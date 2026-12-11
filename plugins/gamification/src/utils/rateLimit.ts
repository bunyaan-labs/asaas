/**
 * Simple in-memory rate limiter for API endpoints and server actions.
 *
 * Keys are `${category}:${identifier}`. Stored in a module-level Map —
 * suitable for a single-process Node.js deployment. Under serverless
 * runtimes each instance resets on cold start, which is acceptable.
 */

interface RateLimitEntry {
  count: number
  resetAt: number
}

const store = new Map<string, RateLimitEntry>()

// Prune stale entries every 5 minutes to prevent unbounded memory growth
const PRUNE_INTERVAL_MS = 5 * 60 * 1000
let pruneTimer: ReturnType<typeof setInterval> | null = null

function ensurePruneTimer() {
  if (pruneTimer !== null || typeof setInterval === 'undefined') return
  pruneTimer = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of store) {
      if (entry.resetAt < now) store.delete(key)
    }
  }, PRUNE_INTERVAL_MS)
  // Allow the Node.js process to exit without waiting for this timer
  if (pruneTimer && typeof (pruneTimer as any).unref === 'function') {
    ;(pruneTimer as any).unref()
  }
}

export interface RateLimitOptions {
  /** Maximum requests allowed in the window. Default: 20 */
  maxRequests?: number
  /** Window duration in milliseconds. Default: 60_000 (1 minute) */
  windowMs?: number
}

export interface RateLimitResult {
  allowed: boolean
  /** Seconds until the window resets (only meaningful when `allowed` is false) */
  retryAfter: number
}

/**
 * Checks whether the caller identified by `key` and `category` is within rate limits.
 *
 * @param key - Unique identifier for the requester, e.g. `${userId}:${ip}`
 * @param category - Namespace to prevent collisions between different endpoints
 * @param options - Rate limit configuration
 */
export function rateLimit(
  key: string,
  category: string,
  options: RateLimitOptions = {},
): RateLimitResult {
  const { maxRequests = 20, windowMs = 60_000 } = options
  const storeKey = `${category}:${key}`
  const now = Date.now()

  ensurePruneTimer()

  const existing = store.get(storeKey)

  if (!existing || existing.resetAt <= now) {
    store.set(storeKey, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfter: 0 }
  }

  if (existing.count >= maxRequests) {
    return { allowed: false, retryAfter: Math.ceil((existing.resetAt - now) / 1000) }
  }

  existing.count++
  return { allowed: true, retryAfter: 0 }
}
