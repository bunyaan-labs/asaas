import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

function parseIpv4(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const nums = parts.map((p) => Number(p))
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!]
}

function isPrivateIpv4(ip: string): boolean {
  const octets = parseIpv4(ip)
  if (!octets) return true
  const [a, b] = octets

  if (a === 0) return true // 0.0.0.0/8
  if (a === 10) return true // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true // 127.0.0.0/8 (Loopback)
  if (a === 169 && b === 254) return true // 169.254.0.0/16 (Link-local & Cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && octets[2] === 0) return true // 192.0.0.0/24
  if (a === 192 && b === 168) return true // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true // 198.18.0.0/15 (Benchmark)
  if (a >= 224) return true // Multicast (224+) & Reserved (240+)

  return false
}

function expandIpv6ToHextets(ip: string): number[] | null {
  // Handle embedded IPv4 tail (e.g. ::ffff:127.0.0.1 or ::127.0.0.1)
  let normalized = ip.trim().toLowerCase()
  const zoneIdx = normalized.indexOf('%')
  if (zoneIdx !== -1) normalized = normalized.slice(0, zoneIdx)

  const lastColon = normalized.lastIndexOf(':')
  if (lastColon !== -1 && normalized.slice(lastColon + 1).includes('.')) {
    const ipv4 = parseIpv4(normalized.slice(lastColon + 1))
    if (!ipv4) return null
    const hi = ((ipv4[0] << 8) | ipv4[1]).toString(16)
    const lo = ((ipv4[2] << 8) | ipv4[3]).toString(16)
    normalized = `${normalized.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const parts = normalized.split('::')
  if (parts.length > 2) return null

  const left = parts[0] ? parts[0].split(':').filter(Boolean) : []
  const right = parts[1] ? parts[1].split(':').filter(Boolean) : []

  let groups: string[]
  if (parts.length === 1) {
    if (left.length !== 8) return null
    groups = left
  } else {
    const missing = 8 - (left.length + right.length)
    if (missing < 1) return null
    groups = [...left, ...Array<string>(missing).fill('0'), ...right]
  }

  const nums = groups.map((g) => parseInt(g, 16))
  if (nums.length !== 8 || nums.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) {
    return null
  }
  return nums
}

function hextetsToIpv4(hi: number, lo: number): string {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase()
  const version = isIP(trimmed)
  if (version === 4) {
    return isPrivateIpv4(trimmed)
  }
  if (version === 6) {
    const h = expandIpv6ToHextets(trimmed)
    if (!h) return true

    const allZeroPrefix6 =
      h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0
    // Unspecified (::) and Loopback (::1)
    if (allZeroPrefix6 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true
    // IPv4-compatible IPv6 (::a.b.c.d)
    if (allZeroPrefix6 && (h[6] !== 0 || h[7] > 1)) {
      return isPrivateIpv4(hextetsToIpv4(h[6]!, h[7]!))
    }
    // IPv4-mapped IPv6 (::ffff:a.b.c.d)
    if (
      h[0] === 0 &&
      h[1] === 0 &&
      h[2] === 0 &&
      h[3] === 0 &&
      h[4] === 0 &&
      h[5] === 0xffff
    ) {
      return isPrivateIpv4(hextetsToIpv4(h[6]!, h[7]!))
    }
    // NAT64 well-known prefix (64:ff9b::/96)
    if (
      h[0] === 0x0064 &&
      h[1] === 0xff9b &&
      h[2] === 0 &&
      h[3] === 0 &&
      h[4] === 0 &&
      h[5] === 0
    ) {
      return isPrivateIpv4(hextetsToIpv4(h[6]!, h[7]!))
    }
    // 6to4 (2002::/16) — embeds IPv4 in h[1], h[2]
    if (h[0] === 0x2002) {
      return true
    }
    // Teredo (2001::/32) & Documentation (2001:db8::/32)
    if (h[0] === 0x2001 && (h[1] === 0x0000 || h[1] === 0x0db8)) return true
    // Unique local addresses fc00::/7
    if ((h[0]! & 0xfe00) === 0xfc00) return true
    // Link-local fe80::/10
    if ((h[0]! & 0xffc0) === 0xfe80) return true
    // Deprecated site-local fec0::/10
    if ((h[0]! & 0xffc0) === 0xfec0) return true
    // Multicast ff00::/8
    if ((h[0]! & 0xff00) === 0xff00) return true

    return false
  }
  return true
}

export interface AssertSafeUrlOptions {
  allowPrivateNetworks?: boolean
  requireHttps?: boolean
  resolveHost?: (hostname: string) => Promise<Array<{ address: string }>>
}

const BLOCKED_HOSTNAMES = new Set(['localhost', 'localhost.localdomain', 'metadata.google.internal'])

export async function assertSafeOutboundUrl(
  rawUrl: string,
  options: AssertSafeUrlOptions = {},
): Promise<URL> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error(`Invalid URL: '${rawUrl}'`)
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Disallowed URL protocol '${parsed.protocol}'. Only http/https are supported.`)
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.')
  }

  const allowPrivate = Boolean(options.allowPrivateNetworks)
  const requireHttps =
    options.requireHttps ?? (process.env.NODE_ENV === 'production' && !allowPrivate)

  if (requireHttps && parsed.protocol !== 'https:') {
    throw new Error(`HTTPS is required for outbound multisites URLs in production ('${rawUrl}').`)
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase()
  if (!hostname) {
    throw new Error('URL must contain a valid hostname.')
  }

  if (allowPrivate) {
    return parsed
  }

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error(`Blocked private/local hostname '${hostname}' (SSRF protection).`)
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error(`Blocked private or reserved IP address '${hostname}' (SSRF protection).`)
    }
    return parsed
  }

  const resolver = options.resolveHost ?? ((host: string) => lookup(host, { all: true }))
  let addresses: Array<{ address: string }>
  try {
    addresses = await resolver(hostname)
  } catch (err) {
    throw new Error(
      `DNS resolution failed for '${hostname}': ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  if (!addresses || addresses.length === 0) {
    throw new Error(`DNS resolution returned no addresses for '${hostname}'.`)
  }

  for (const record of addresses) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error(
        `Hostname '${hostname}' resolved to blocked private/reserved IP '${record.address}' (SSRF protection).`,
      )
    }
  }

  return parsed
}
