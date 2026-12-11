/**
 * Cookie prefix helpers for isolating Better Auth and Payload session cookies
 * between Multisites Hub (`localhost:3040`) and Spoke (`localhost:3030`, etc.) apps.
 *
 * Browsers scope cookies by hostname + path, not by port (RFC 6265), so two apps
 * running on `localhost` with different ports collide if they share default cookie names.
 */

export interface CookiePrefixResolutionOptions {
  explicitPrefix?: string
  envPrefix?: string
  multisitesRole?: 'hub' | 'agent' | 'both'
  serverUrl?: string
}

/**
 * Strips any character outside `[a-zA-Z0-9_-]` so cookie prefixes are always valid HTTP cookie tokens.
 */
export function sanitizeCookiePrefix(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '')
  return cleaned.length > 0 ? cleaned : undefined
}

function getNonDefaultLoopbackPort(serverUrl?: string): string | undefined {
  if (!serverUrl || typeof serverUrl !== 'string') return undefined
  try {
    const parsed = new URL(serverUrl)
    const host = parsed.hostname.toLowerCase()
    if (host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]' && host !== '::1') {
      return undefined
    }
    const port = parsed.port
    if (!port || port === '3030' || port === '80' || port === '443') {
      return undefined
    }
    return port
  } catch {
    return undefined
  }
}

export function resolveBetterAuthCookiePrefix(
  options: CookiePrefixResolutionOptions = {},
): string | undefined {
  const explicit = sanitizeCookiePrefix(options.explicitPrefix)
  if (explicit) return explicit

  const env = sanitizeCookiePrefix(options.envPrefix)
  if (env) return env

  if (options.multisitesRole === 'hub') {
    return 'better-auth-hub'
  }

  const port = getNonDefaultLoopbackPort(options.serverUrl)
  if (port) {
    return `better-auth-${port}`
  }

  return undefined
}

export function resolvePayloadCookiePrefix(
  options: CookiePrefixResolutionOptions = {},
): string | undefined {
  const explicit = sanitizeCookiePrefix(options.explicitPrefix)
  if (explicit) return explicit

  const env = sanitizeCookiePrefix(options.envPrefix)
  if (env) return env

  if (options.multisitesRole === 'hub') {
    return 'payload-hub'
  }

  const port = getNonDefaultLoopbackPort(options.serverUrl)
  if (port) {
    return `payload-${port}`
  }

  return undefined
}
