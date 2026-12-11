/**
 * Utility for dynamically resolving the active application URL in marketing actions and emails.
 */
export function resolveServerUrl(headers?: any): string {
  if (headers) {
    try {
      const getHeader = (name: string): string | null => {
        if (typeof headers.get === 'function') return headers.get(name)
        const val = headers[name] || headers[name?.toLowerCase?.()]
        return Array.isArray(val) ? val[0] : val || null
      }
      const forwardedHost = getHeader('x-forwarded-host')
      const host = forwardedHost || getHeader('host')
      const forwardedProto = getHeader('x-forwarded-proto')
      const proto =
        forwardedProto ||
        (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1') ? 'https' : 'http')

      if (host) {
        const cleanHost = String(host).split(',')[0].trim()
        const cleanProto = String(proto).split(',')[0].trim().replace(/:+$/, '')
        return `${cleanProto}://${cleanHost}`
      }
    } catch {
      // ignore
    }
  }

  const envUrl = process.env.NEXT_PUBLIC_SERVER_URL || process.env.PAYLOAD_PUBLIC_SERVER_URL
  if (envUrl) {
    const isLocalhost = envUrl.includes('localhost') || envUrl.includes('127.0.0.1')
    if (process.env.NODE_ENV === 'production' && isLocalhost) {
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      }
      if (process.env.VERCEL_URL) {
        return `https://${process.env.VERCEL_URL}`
      }
    } else {
      return envUrl.replace(/\/+$/, '')
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  return (envUrl || 'http://localhost:3000').replace(/\/+$/, '')
}

