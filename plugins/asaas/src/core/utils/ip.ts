const getHeader = (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined => {
  if (!headers) return undefined
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) || undefined
  }
  const val =
    (headers as Record<string, string | string[] | undefined>)[name.toLowerCase()] ||
    (headers as Record<string, string | string[] | undefined>)[name]
  if (Array.isArray(val)) return val[0]
  return typeof val === 'string' ? val : undefined
}

/**
 * Attempts to extract the client IP address from various request headers.
 */
export const getClientIpFromHeaders = (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
): string | undefined => {
  if (!headers) return undefined

  // Direct client IP headers from CDNs / Proxies
  const directHeaders = [
    'cf-connecting-ip',
    'true-client-ip',
    'x-real-ip',
    'x-client-ip',
    'fastly-client-ip',
    'fly-client-ip',
    'x-cluster-client-ip',
  ]

  for (const h of directHeaders) {
    const val = getHeader(headers, h)
    if (val && val.trim()) {
      const clean = sanitizeIp(val)
      if (clean && !isPrivateOrLocalIp(clean)) return clean
    }
  }

  // Standard X-Forwarded-For list (client, proxy1, proxy2...)
  const xff = getHeader(headers, 'x-forwarded-for')
  if (xff && xff.trim()) {
    const ips = xff
      .split(',')
      .map((p) => sanitizeIp(p.trim()))
      .filter(Boolean)
    // Find the first public IP if possible
    const publicIp = ips.find((ip) => !isPrivateOrLocalIp(ip))
    if (publicIp) return publicIp
    if (ips[0]) return ips[0]
  }

  // RFC 7239 Forwarded header (e.g. for=192.0.2.60;proto=http;by=203.0.113.43)
  const fwd = getHeader(headers, 'forwarded')
  if (fwd && fwd.trim()) {
    const match = /for="?([^";,]+)"?/i.exec(fwd)
    if (match?.[1]) {
      const clean = sanitizeIp(match[1])
      if (clean) return clean
    }
  }

  // Fallback to first available direct header even if private/local
  for (const h of directHeaders) {
    const val = getHeader(headers, h)
    if (val && val.trim()) {
      const clean = sanitizeIp(val)
      if (clean) return clean
    }
  }

  return undefined
}

/**
 * Checks if an IP address is private (RFC 1918) or local (loopback).
 */
export const isPrivateOrLocalIp = (ip: string): boolean => {
  let s = ip.trim().toLowerCase()
  if (!s) return true
  if (s === '::1' || s === 'localhost' || s === '0.0.0.0') return true
  if (s.startsWith('::ffff:')) {
    s = s.slice(7)
  }
  if (s.startsWith('127.')) return true
  if (s.startsWith('10.')) return true
  if (s.startsWith('192.168.')) return true
  if (s.startsWith('169.254.')) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(s)) return true
  if (s.startsWith('fc') || s.startsWith('fd')) return true
  if (s.startsWith('fe80:')) return true
  return false
}

/**
 * Strips port numbers and brackets from IP addresses.
 */
export const sanitizeIp = (raw: string): string => {
  let ip = raw.trim()
  if (ip.startsWith('[') && ip.includes(']')) ip = ip.slice(1, ip.indexOf(']'))
  if (ip.includes(':') && ip.includes('.')) {
    const lastColon = ip.lastIndexOf(':')
    const maybePort = ip.slice(lastColon + 1)
    if (/^\d+$/.test(maybePort)) ip = ip.slice(0, lastColon)
  } else if (ip.split(':').length === 2) {
    const [host, port] = ip.split(':')
    if (host && /^\d+$/.test(port ?? '')) ip = host
  }
  return ip
}

