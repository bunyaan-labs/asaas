const DEFAULT_REDIRECT_PARAM_KEYS = ['redirect', 'redirectTo'] as const

/**
 * Validates that a candidate redirect path is an internal relative URL starting with `/`,
 * blocking protocol-relative (`//`) and backslash-escape (`/\`) open-redirect vectors.
 */
export function isSafeInternalRedirectPath(
  path: string | null | undefined,
  fallback = '/my-account',
): string {
  if (!path || typeof path !== 'string') return fallback
  const trimmed = path.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\')
  ) {
    return fallback
  }
  return trimmed
}

/**
 * Extracts a safe internal redirect path from a query string or `URLSearchParams`,
 * checking both `redirect` and `redirectTo` (or custom keys) in priority order.
 */
export function extractSafeRedirectFromSearch(
  search: string | URLSearchParams | null | undefined,
  fallback = '',
  keys: readonly string[] = DEFAULT_REDIRECT_PARAM_KEYS,
): string {
  if (!search) return fallback
  try {
    const params =
      typeof search === 'string'
        ? new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
        : search
    for (const key of keys) {
      const candidate = params.get(key)
      const safe = isSafeInternalRedirectPath(candidate, '')
      if (safe) return safe
    }
  } catch {
    // Ignore malformed search params
  }
  return fallback
}

/**
 * Converts either an internal path (`/checkout?a=1`) or same-origin URL
 * (`https://example.com/checkout?a=1`) into a safe internal path.
 */
export function normalizeToSafeInternalRedirect(
  candidate: unknown,
  allowedOrigin?: string,
  fallback = '',
): string {
  if (typeof candidate !== 'string') return fallback
  const trimmed = candidate.trim()
  if (!trimmed) return fallback

  const direct = isSafeInternalRedirectPath(trimmed, '')
  if (direct) return direct

  if (allowedOrigin) {
    try {
      const parsed = new URL(trimmed)
      const originUrl = new URL(allowedOrigin)
      if (parsed.origin === originUrl.origin) {
        return isSafeInternalRedirectPath(`${parsed.pathname}${parsed.search}`, fallback)
      }
    } catch {
      // Ignore invalid URLs
    }
  }

  return fallback
}
