/**
 * In-memory rate limiter for social endpoints.
 *
 * Keys are automatically pruned after their window expires to prevent
 * unbounded memory growth.
 *
 * NOTE: This is a process-local implementation. In multi-instance deployments,
 * each server process maintains its own rate limit state independently.
 * For strict distributed rate limiting, replace the store with a Redis-backed
 * implementation (e.g. ioredis with a sliding-window counter).
 */

interface RateLimitEntry {
  count: number
  resetAt: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()

// Prune expired entries every 5 minutes to prevent memory leak
let pruneTimer: ReturnType<typeof setTimeout> | null = null

function schedulePrune(): void {
  if (pruneTimer) return
  pruneTimer = setTimeout(
    () => {
      pruneTimer = null
      const now = Date.now()
      for (const [key, entry] of rateLimitStore.entries()) {
        if (now > entry.resetAt) {
          rateLimitStore.delete(key)
        }
      }
      // Reschedule if there are remaining entries
      if (rateLimitStore.size > 0) {
        schedulePrune()
      }
    },
    5 * 60 * 1_000,
  )
}

/**
 * Checks whether the given actor is within the rate limit for the given action.
 *
 * @param actor    - User ID (authenticated) or IP address (anonymous)
 * @param action   - Action identifier, e.g. `'like'`, `'review'`, `'reply'`
 * @param limit    - Maximum allowed requests per window (default: 60)
 * @param windowMs - Time window in milliseconds (default: 60 000 = 1 minute)
 * @returns `true` if the request is allowed, `false` if the rate limit is exceeded
 */
export function checkRateLimit(
  actor: string,
  action: string,
  limit = 60,
  windowMs = 60_000,
): boolean {
  schedulePrune()

  const key = `${actor}:${action}`
  const now = Date.now()
  const existing = rateLimitStore.get(key)

  if (!existing || now > existing.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }

  if (existing.count >= limit) {
    return false
  }

  existing.count++
  return true
}

/**
 * Extracts the actor identifier from a Payload request.
 *
 * Returns the user ID for authenticated requests, or the best-available
 * client IP address for anonymous requests (used as fallback for public
 * endpoints).
 */
export function getRequestActor(req: {
  user?: { id?: unknown } | null
  headers?: unknown
}): string {
  if (req.user?.id) {
    return String(req.user.id)
  }

  // Fallback: extract client IP from headers for anonymous requests
  const headers = req.headers as Record<string, unknown> | undefined
  if (!headers) return 'anonymous'

  const getHeader = (name: string): string | null => {
    if (typeof (headers as any).get === 'function') return (headers as any).get(name)
    const val = (headers as any)[name] ?? (headers as any)[name.toLowerCase()]
    return Array.isArray(val) ? val[0] : val || null
  }

  const forwarded = getHeader('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()

  return getHeader('x-real-ip') ?? 'anonymous'
}
