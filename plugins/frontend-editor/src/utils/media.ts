export type MediaValue = {
  id?: string | number
  url?: string | null
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  width?: number | null
  height?: number | null
  thumbnailURL?: string | null
  sizes?: Record<string, { url?: string | null; width?: number | null; height?: number | null }>
  [key: string]: any
}

/**
 * Standard inline SVG Data URI for an empty image placeholder.
 * Safe to pass as src to <img> or Next.js <Image> without network requests.
 */
export const EMPTY_IMAGE_SVG_DATA_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="100%" height="100%" fill="none">' +
      '<rect width="100%" height="100%" fill="#f1f5f9"/>' +
      '<g fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(364, 264) scale(3.2)">' +
        '<path d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M13.5 12h.008v.008H13.5V12zm-3.75 9h9a2.25 2.25 0 002.25-2.25V7.5a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 007.5 7.5v11.25A2.25 2.25 0 009.75 21z"/>' +
      '</g>' +
    '</svg>',
  )

/**
 * Validates whether a candidate string is a safe, loadable image URL.
 * Protects against Next.js <Image> crashing with:
 * "Failed to construct 'URL': Invalid URL"
 */
export function isValidImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return false

  // Data URIs and Blob URLs
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return true
  }

  // Root-relative paths
  if (trimmed.startsWith('/')) {
    return true
  }

  // Protocol-relative URLs
  if (trimmed.startsWith('//')) {
    return true
  }

  // Reject MongoDB ObjectIds (24 hex characters) and plain IDs
  if (/^[a-f\d]{24}$/i.test(trimmed)) {
    return false
  }

  // Absolute HTTP/HTTPS URLs
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Sanitizes and normalizes an image URL string.
 * Automatically handles missing leading slashes on common upload paths,
 * protocol-relative URLs, and strips unpopulated database relation IDs.
 * Returns null if the URL is missing, invalid, or unparseable.
 */
export function sanitizeImageUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[object Object]') {
    return null
  }

  // Reject MongoDB ObjectIds and arbitrary non-path identifiers
  if (/^[a-f\d]{24}$/i.test(trimmed)) {
    return null
  }

  // Data URIs and Blob URLs
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed
  }

  // Root-relative paths
  if (trimmed.startsWith('/')) {
    return trimmed
  }

  // Protocol-relative URLs (e.g. //cdn.example.com/image.png)
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`
  }

  // Normalize relative paths that point to media/uploads
  if (/^(?:uploads|media|images|static|api\/media)\//i.test(trimmed)) {
    return `/${trimmed}`
  }

  // Absolute HTTP / HTTPS URLs
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
  } catch {
    return null
  }

  return null
}

/**
 * Resolves a safe, sanitized image URL from any Payload media value
 * (populated document object, legacy string URL, or group wrapper).
 * Returns null if the media value is empty, invalid, or an unpopulated ID.
 */
export function resolveMediaUrl(v: MediaValue | string | null | undefined): string | null {
  if (!v) return null

  let raw: string | null = null

  if (typeof v === 'string') {
    raw = v
  } else if (typeof v === 'object' && v !== null) {
    if (typeof v.url === 'string' && v.url.trim()) {
      raw = v.url
    } else {
      const sizes = v.sizes && typeof v.sizes === 'object' ? v.sizes : null
      const sizeUrl = sizes
        ? sizes.xlarge?.url ||
          sizes.desktop?.url ||
          sizes.large?.url ||
          sizes.tablet?.url ||
          sizes.card?.url ||
          sizes.medium?.url ||
          sizes.og?.url ||
          sizes.feature?.url ||
          Object.entries(sizes).find(
            ([key, s]) => key !== 'thumbnail' && s && typeof s.url === 'string' && s.url.trim(),
          )?.[1]?.url ||
          sizes.thumbnail?.url
        : null
      if (typeof sizeUrl === 'string' && sizeUrl.trim()) {
        raw = sizeUrl
      } else if (typeof v.thumbnailURL === 'string' && v.thumbnailURL.trim()) {
        raw = v.thumbnailURL
      }
    }
  }

  return raw ? sanitizeImageUrl(raw) : null
}

/**
 * Resolves intrinsic width & height from a Payload media object,
 * falling back to 1920x1080 when metadata is absent.
 */
export function resolveMediaDimensions(
  v: MediaValue | string | null | undefined,
): { width: number; height: number } {
  if (v && typeof v === 'object') {
    const w = typeof v.width === 'number' && Number.isFinite(v.width) && v.width > 0 ? Math.round(v.width) : null
    const h = typeof v.height === 'number' && Number.isFinite(v.height) && v.height > 0 ? Math.round(v.height) : null
    if (w && h) {
      return { width: w, height: h }
    }
  }
  return { width: 1920, height: 1080 }
}

/**
 * Returns true if the resolved URL or media document represents an SVG asset.
 * SVG assets should skip Next.js raster optimization to remain vector-sharp.
 */
export function isSvgMedia(
  url?: string | null,
  v?: MediaValue | string | null,
): boolean {
  if (v && typeof v === 'object' && typeof v.mimeType === 'string') {
    if (v.mimeType.toLowerCase().includes('svg')) {
      return true
    }
  }
  if (!url) return false
  const normalized = url.trim().toLowerCase()
  return normalized.startsWith('data:image/svg+xml') || /\.svg(?:$|[?#])/.test(normalized)
}

export function resolveMediaAlt(v: MediaValue | string | null | undefined): string {
  if (!v || typeof v === 'string') return ''
  return v.alt || v.filename || ''
}
