import canUseDOM from './canUseDOM'

/**
 * Extracts the public origin (protocol + host) from an incoming Request, PayloadRequest,
 * Headers instance, or mock request object. Inspects `x-forwarded-host`, `x-forwarded-proto`, `host`, and `url`.
 */
export const getRequestOrigin = (req?: any): string => {
  if (!req) return ''

  try {
    const getHeader = (name: string): string | null => {
      if (typeof req.get === 'function') {
        return req.get(name)
      }
      if (req.headers) {
        if (typeof req.headers.get === 'function') {
          return req.headers.get(name)
        }
        const val = req.headers[name] || req.headers[name.toLowerCase()]
        return Array.isArray(val) ? val[0] : val || null
      }
      const val = req[name] || req[name.toLowerCase()]
      return Array.isArray(val) ? val[0] : val || null
    }

    const forwardedHost = getHeader('x-forwarded-host')
    const host = forwardedHost || getHeader('host') || req.host
    const forwardedProto = getHeader('x-forwarded-proto')
    const proto =
      forwardedProto ||
      req.protocol ||
      (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')
        ? 'https'
        : 'http')

    if (host) {
      const cleanHost = String(host).split(',')[0].trim()
      const cleanProto = String(proto).split(',')[0].trim().replace(/:+$/, '')
      return `${cleanProto}://${cleanHost}`
    }

    if (req.url && typeof req.url === 'string') {
      const parsed = new URL(req.url, 'http://localhost')
      if (parsed.host && parsed.host !== 'localhost' && parsed.host !== '127.0.0.1') {
        return parsed.origin
      }
    }
  } catch {
    // ignore
  }

  return ''
}

const ENV_NEXT_PUBLIC_SERVER_URL = ['NEXT_PUBLIC', 'SERVER_URL'].join('_')

export const getServerSideURL = (req?: any): string => {
  if (canUseDOM) {
    return getClientSideURL()
  }

  if (req) {
    const requestOrigin = getRequestOrigin(req)
    if (requestOrigin) {
      return requestOrigin
    }
  }

  const rawEnvUrl = process.env[ENV_NEXT_PUBLIC_SERVER_URL] || process.env.NEXT_PUBLIC_SERVER_URL
  if (rawEnvUrl) {
    const cleanEnvUrl = rawEnvUrl.trim().replace(/\/+$/, '')
    const isLocalhost = cleanEnvUrl.includes('localhost') || cleanEnvUrl.includes('127.0.0.1')
    if (process.env.NODE_ENV === 'production' && isLocalhost) {
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      }
      if (process.env.VERCEL_URL) {
        return `https://${process.env.VERCEL_URL}`
      }
    }
    return cleanEnvUrl
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  return 'http://localhost:3000'
}

/**
 * Asynchronously resolves the active server URL with full fallback ladder:
 * 1. Checks `req` (incoming HTTP request / headers / PayloadRequest).
 * 2. If running within a Next.js server context (Server Action, Route Handler, SSR),
 *    attempts dynamic evaluation of `headers()` from `next/headers` to detect the live origin.
 * 3. Checks production Vercel / hosting environment variables.
 * 4. Checks NEXT_PUBLIC_SERVER_URL (ignoring localhost when in production if a better candidate exists).
 * 5. Falls back to getServerSideURL().
 */
export const resolveActiveServerUrl = async (req?: any): Promise<string> => {
  if (req) {
    const origin = getRequestOrigin(req)
    if (origin) return origin.replace(/\/+$/, '')
  }

  if (canUseDOM) {
    return getClientSideURL().replace(/\/+$/, '')
  }

  // Attempt dynamic detection via next/headers
  try {
    const { headers } = await import('next/headers')
    const nextHeaders = await headers()
    if (nextHeaders) {
      const origin = getRequestOrigin(nextHeaders)
      if (origin) return origin.replace(/\/+$/, '')
    }
  } catch {
    // Not running inside a Next.js request context (e.g. background job, CLI)
  }

  return getServerSideURL(req).replace(/\/+$/, '')
}

export const getClientSideURL = () => {
  if (canUseDOM) {
    const protocol = window.location.protocol
    const domain = window.location.hostname
    const port = window.location.port

    return `${protocol}//${domain}${port ? `:${port}` : ''}`
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }

  return process.env.NEXT_PUBLIC_SERVER_URL || ''
}
