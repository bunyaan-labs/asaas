export interface SiteRouteViewPropsLike {
  params?: {
    siteId?: unknown
    segments?: unknown
    [key: string]: unknown
  }
  req?: {
    pathname?: unknown
    url?: unknown
    routeParams?: Record<string, unknown>
  }
  initPageResult?: {
    req?: {
      pathname?: unknown
      url?: unknown
      routeParams?: Record<string, unknown>
    }
  }
}

function safeDecodeSegment(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
    return decodeURIComponent(trimmed)
  } catch {
    return trimmed
  }
}

/**
 * Extracts `<siteIdOrDocId>` from an admin pathname or URL such as
 * `/admin/multisites/sites/6b05921099d5056253c64f5f`.
 */
export function extractSiteIdFromPathname(rawUrlOrPath?: string | null): string {
  if (typeof rawUrlOrPath !== 'string' || !rawUrlOrPath.trim()) return ''
  const match = rawUrlOrPath.match(/\/multisites\/sites\/([^/?#]+)/i)
  return match?.[1] ? safeDecodeSegment(match[1]) : ''
}

/**
 * Resolves the target site ID or document ID passed to Payload CMS custom views.
 * Next.js `[[...segments]]` catch-all routes pass `{ segments: ['multisites', 'sites', '<id>'] }`
 * rather than `{ siteId: '<id>' }`.
 */
export function extractSiteIdFromViewProps(props: SiteRouteViewPropsLike): string {
  const direct = props?.params?.siteId
  if (typeof direct === 'string' || typeof direct === 'number') {
    const clean = safeDecodeSegment(String(direct))
    if (clean) return clean
  }

  const segments = props?.params?.segments
  if (Array.isArray(segments)) {
    for (let i = 0; i < segments.length - 2; i += 1) {
      if (
        String(segments[i]).toLowerCase() === 'multisites' &&
        String(segments[i + 1]).toLowerCase() === 'sites'
      ) {
        const candidate = safeDecodeSegment(String(segments[i + 2] ?? ''))
        if (candidate) return candidate
      }
    }
  }

  const routeParamCandidates = [
    props?.initPageResult?.req?.routeParams?.siteId,
    props?.req?.routeParams?.siteId,
  ]
  for (const cand of routeParamCandidates) {
    if (typeof cand === 'string' || typeof cand === 'number') {
      const clean = safeDecodeSegment(String(cand))
      if (clean) return clean
    }
  }

  const pathCandidates = [
    props?.initPageResult?.req?.pathname,
    props?.initPageResult?.req?.url,
    props?.req?.pathname,
    props?.req?.url,
  ]
  for (const cand of pathCandidates) {
    if (typeof cand === 'string') {
      const fromPath = extractSiteIdFromPathname(cand)
      if (fromPath) return fromPath
    }
  }

  return ''
}
