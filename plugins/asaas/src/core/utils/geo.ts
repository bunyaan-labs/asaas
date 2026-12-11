import { getClientIpFromHeaders, isPrivateOrLocalIp, sanitizeIp } from './ip'

export type CountryViews = { code: string; views: number }

export type GeoDetails = {
  countryCode: string
  countryName: string
  city?: string
  region?: string
}

// In-memory cache for resolved IP locations (capped at 10,000 entries)
const geoCache = new Map<string, GeoDetails>()
const MAX_CACHE_SIZE = 10000

const setInCache = (ip: string, details: GeoDetails) => {
  if (geoCache.size >= MAX_CACHE_SIZE) {
    const firstKey = geoCache.keys().next().value
    if (firstKey) geoCache.delete(firstKey)
  }
  geoCache.set(ip, details)
}

const safeGetHeader = (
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
 * Normalizes an unknown countries array into a standard CountryViews array.
 */
export const normalizeCountries = (countries: unknown): CountryViews[] => {
  if (!Array.isArray(countries)) return []
  return countries
    .map((c: any) => ({ code: String(c?.code ?? '').toUpperCase(), views: Number(c?.views ?? 0) }))
    .filter((c) => c.code && c.code.length === 2 && Number.isFinite(c.views))
}

/**
 * Normalizes a country code string to 2-letter uppercase, or 'ZZ' if invalid.
 */
export const normalizeCountryCode = (raw: unknown): string => {
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : ''
  if (!code) return 'ZZ'
  if (code.length !== 2) return 'ZZ'
  if (code === 'XX') return 'ZZ'
  return code
}

/**
 * Converts a 2-letter country code into its corresponding flag emoji.
 */
export const codeToFlagEmoji = (code: string): string | undefined => {
  const cc = (code || '').trim().toUpperCase()
  if (cc === 'PS' || cc === 'IL') return '🇵🇸'
  if (cc.length !== 2 || cc === 'ZZ' || cc === 'UNKNOWN') return undefined
  const [a, b] = cc.split('')
  const base = 0x1f1e6
  const A = 'A'.charCodeAt(0)
  if (a.charCodeAt(0) < A || a.charCodeAt(0) > A + 25) return undefined
  if (b.charCodeAt(0) < A || b.charCodeAt(0) > A + 25) return undefined
  return String.fromCodePoint(base + (a.charCodeAt(0) - A), base + (b.charCodeAt(0) - A))
}

/**
 * Returns the localized country name for a given 2-letter country code.
 * Falls back to the code itself if lookup fails.
 */
export const getCountryNameFromCode = (code: string, locale: string = 'en'): string => {
  const cc = (code || '').trim().toUpperCase()
  if (cc === 'PS' || cc === 'IL') {
    return locale === 'ar' ? 'فلسطين' : 'Palestine'
  }
  if (!cc || cc === 'ZZ' || cc === 'UNKNOWN') return 'Unknown'
  try {
    const DisplayNames = (
      Intl as {
        DisplayNames?: new (
          locales: string | string[],
          options: { type: 'region' },
        ) => { of: (v: string) => string }
      }
    )?.DisplayNames
    if (!DisplayNames) return cc
    const dn = new DisplayNames([locale], { type: 'region' })
    return dn.of(cc) || cc
  } catch {
    return cc
  }
}

/**
 * Synchronous local IP lookup via ip-location-api (if available).
 */
const lookupIpLocally = (
  ip: string,
): { countryCode?: string; city?: string; region?: string } | null => {
  try {
    let lookupFn: any = null
    if (typeof window === 'undefined') {
      try {
        const getReq = new Function('return typeof require !== "undefined" ? require : null')
        const req = getReq()
        if (req) {
          const ipLoc = req('ip-location-api')
          lookupFn =
            ipLoc?.lookup ||
            ipLoc?.default?.lookup ||
            (typeof ipLoc === 'function' ? ipLoc : null)
        }
      } catch {
        lookupFn = null
      }
    }
    if (typeof lookupFn === 'function') {
      const loc = lookupFn(ip)
      if (loc && typeof loc === 'object' && !(loc instanceof Promise)) {
        let countryCode: string | undefined = undefined
        let city: string | undefined = undefined
        let region: string | undefined = undefined

        if (loc.country) {
          const fromLookup = normalizeCountryCode(loc.country)
          if (fromLookup !== 'ZZ') countryCode = fromLookup
        }
        if (!city && typeof loc.city === 'string' && loc.city) {
          city = loc.city
        }
        if (!region) {
          if (typeof loc.region === 'string' && loc.region) {
            region = loc.region
          } else if (typeof loc.region1_name === 'string' && loc.region1_name) {
            region = loc.region1_name
          } else if (typeof loc.region1 === 'string' && loc.region1) {
            region = loc.region1
          }
        }
        return { countryCode, city, region }
      }
    }
  } catch {
    // ignore
  }
  return null
}

/**
 * Fast online IP lookup fallback (when local DB is missing/failed in standalone Docker containers).
 */
export const fetchIpGeoOnline = async (
  ip: string,
): Promise<{ countryCode?: string; countryName?: string; city?: string; region?: string } | null> => {
  if (!ip || isPrivateOrLocalIp(ip)) return null

  // 1. Try ipwho.is (HTTPS, fast, rich metadata)
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2000)
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    clearTimeout(timeout)
    if (res.ok) {
      const data = (await res.json()) as any
      if (data && data.success !== false && data.country_code) {
        const countryCode = normalizeCountryCode(data.country_code)
        if (countryCode !== 'ZZ') {
          return {
            countryCode,
            countryName: typeof data.country === 'string' ? data.country : undefined,
            city: typeof data.city === 'string' ? data.city : undefined,
            region: typeof data.region === 'string' ? data.region : undefined,
          }
        }
      }
    }
  } catch {
    // fallback to secondary
  }

  // 2. Try ip-api.com
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2000)
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      },
    )
    clearTimeout(timeout)
    if (res.ok) {
      const data = (await res.json()) as any
      if (data && data.status === 'success' && data.countryCode) {
        const countryCode = normalizeCountryCode(data.countryCode)
        if (countryCode !== 'ZZ') {
          return {
            countryCode,
            countryName: typeof data.country === 'string' ? data.country : undefined,
            city: typeof data.city === 'string' ? data.city : undefined,
            region: typeof data.regionName === 'string' ? data.regionName : undefined,
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return null
}

/**
 * Resolves the 2-letter country code for a request, using IP lookup or geo headers.
 */
export const getCountryCodeFromHeaders = (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
): string => {
  const details = getGeoDetailsFromHeaders(headers)
  return normalizeCountryCode(details.countryCode)
}

/**
 * Asynchronously resolves the 2-letter country code for a request with full online fallback.
 */
export const getCountryCodeFromHeadersAsync = async (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
): Promise<string> => {
  const details = await getGeoDetailsFromHeadersAsync(headers)
  return normalizeCountryCode(details.countryCode)
}

/**
 * Resolves detailed geographic metadata (country, city, region/state) from request headers or IP.
 */
export const getGeoDetailsFromHeaders = (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
  locale: string = 'en',
): GeoDetails => {
  const ipRaw = getClientIpFromHeaders(headers)
  const ip = ipRaw ? sanitizeIp(ipRaw) : undefined

  let countryCode = 'Unknown'
  let city: string | undefined = undefined
  let region: string | undefined = undefined

  // 1. Check in-memory cache first if IP is known
  if (ip && geoCache.has(ip)) {
    const cached = geoCache.get(ip)!
    return {
      countryCode: cached.countryCode,
      countryName: getCountryNameFromCode(cached.countryCode, locale) || cached.countryName,
      city: cached.city,
      region: cached.region,
    }
  }

  // 2. Headers first (Cloudflare, Vercel, CloudFront, Fastly, Netlify, GCP, standard headers)
  const countryCandidates = [
    safeGetHeader(headers, 'cf-ipcountry'),
    safeGetHeader(headers, 'x-vercel-ip-country'),
    safeGetHeader(headers, 'cloudfront-viewer-country'),
    safeGetHeader(headers, 'x-country'),
    safeGetHeader(headers, 'x-country-code'),
    safeGetHeader(headers, 'x-geo-country'),
    safeGetHeader(headers, 'geo-country'),
    safeGetHeader(headers, 'x-appengine-country'),
    safeGetHeader(headers, 'fastly-client-country'),
  ]

  for (const c of countryCandidates) {
    if (c) {
      const normalized = normalizeCountryCode(c)
      if (normalized !== 'ZZ') {
        countryCode = normalized
        break
      }
    }
  }

  const rawCity =
    safeGetHeader(headers, 'cf-ipcity') ||
    safeGetHeader(headers, 'x-vercel-ip-city') ||
    safeGetHeader(headers, 'cloudfront-viewer-city') ||
    safeGetHeader(headers, 'x-city') ||
    safeGetHeader(headers, 'x-geo-city') ||
    safeGetHeader(headers, 'geo-city') ||
    safeGetHeader(headers, 'x-appengine-city') ||
    undefined
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity)
    } catch {
      city = rawCity
    }
  }

  const rawRegion =
    safeGetHeader(headers, 'cf-region-code') ||
    safeGetHeader(headers, 'cf-region') ||
    safeGetHeader(headers, 'x-vercel-ip-country-region') ||
    safeGetHeader(headers, 'cloudfront-viewer-country-region-name') ||
    safeGetHeader(headers, 'cloudfront-viewer-country-region') ||
    safeGetHeader(headers, 'x-region') ||
    safeGetHeader(headers, 'x-subdivision-code') ||
    safeGetHeader(headers, 'x-geo-region') ||
    safeGetHeader(headers, 'geo-region') ||
    safeGetHeader(headers, 'x-appengine-region') ||
    undefined
  if (rawRegion) {
    try {
      region = decodeURIComponent(rawRegion)
    } catch {
      region = rawRegion
    }
  }

  // 3. IP lookup fallback if needed
  if (ip && !isPrivateOrLocalIp(ip) && (countryCode === 'Unknown' || !city || !region)) {
    const local = lookupIpLocally(ip)
    if (local) {
      if (countryCode === 'Unknown' && local.countryCode) {
        countryCode = local.countryCode
      }
      if (!city && local.city) city = local.city
      if (!region && local.region) region = local.region
    } else {
      // Trigger non-blocking background fetch so subsequent requests/heartbeats find it in cache
      fetchIpGeoOnline(ip)
        .then((res) => {
          if (res && res.countryCode) {
            setInCache(ip, {
              countryCode: res.countryCode,
              countryName: res.countryName || getCountryNameFromCode(res.countryCode, 'en'),
              city: res.city,
              region: res.region,
            })
          }
        })
        .catch(() => {})
    }
  }

  const countryName = getCountryNameFromCode(countryCode, locale)
  const result: GeoDetails = {
    countryCode,
    countryName,
    city,
    region,
  }

  if (ip && countryCode !== 'Unknown') {
    setInCache(ip, result)
  }

  return result
}

/**
 * Asynchronously resolves detailed geographic metadata with full online fallback.
 */
export const getGeoDetailsFromHeadersAsync = async (
  headers: Headers | Record<string, string | string[] | undefined> | undefined,
  locale: string = 'en',
): Promise<GeoDetails> => {
  const sync = getGeoDetailsFromHeaders(headers, locale)
  if (sync.countryCode !== 'Unknown') {
    return sync
  }

  const ipRaw = getClientIpFromHeaders(headers)
  const ip = ipRaw ? sanitizeIp(ipRaw) : undefined

  if (ip && !isPrivateOrLocalIp(ip)) {
    const online = await fetchIpGeoOnline(ip)
    if (online && online.countryCode) {
      const countryName =
        getCountryNameFromCode(online.countryCode, locale) || online.countryName || 'Unknown'
      const details: GeoDetails = {
        countryCode: online.countryCode,
        countryName,
        city: online.city || sync.city,
        region: online.region || sync.region,
      }
      setInCache(ip, details)
      return details
    }
  }

  return sync
}
