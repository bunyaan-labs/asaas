export type MediaValue = {
  id?: string | number
  url?: string | null
  alt?: string | null
  filename?: string | null
  thumbnailURL?: string | null
  [key: string]: any
}

/**
 * Sanitizes and validates an image or media URL.
 * Rejects MongoDB ObjectIds, empty strings, and malformed URLs.
 */
export function sanitizeMediaUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[object Object]') {
    return null
  }

  // Reject MongoDB ObjectIds (24 hex characters) and non-path tokens
  if (/^[a-f\d]{24}$/i.test(trimmed)) {
    return null
  }

  // Data URIs and Blob URLs
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed
  }

  // Protocol-relative URLs (e.g. //cdn.example.com/asset.jpg)
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`
  }

  // Root-relative paths
  if (trimmed.startsWith('/')) {
    return trimmed
  }

  // Normalize common upload/media directories missing leading slash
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

export function resolveMediaUrl(v: MediaValue | string | null | undefined): string | null {
  if (!v) return null
  let raw: string | null = null

  if (typeof v === 'string') {
    raw = v
  } else if (typeof v === 'object' && v !== null) {
    if (typeof v.url === 'string' && v.url.trim()) {
      raw = v.url
    } else if (typeof v.thumbnailURL === 'string' && v.thumbnailURL.trim()) {
      raw = v.thumbnailURL
    }
  }

  return raw ? sanitizeMediaUrl(raw) : null
}

export function resolveUrl(v: MediaValue | string | null | undefined): string | null {
  return resolveMediaUrl(v)
}
