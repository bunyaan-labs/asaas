import type { PayloadRequest } from 'payload'

/**
 * Robust query parameter parser for Payload CMS v3 in Next.js App Router.
 * Extracts query parameters from `req.query` or falls back to parsing `req.url`.
 */
export function parseQuery(req: PayloadRequest): Record<string, string> {
  const query: Record<string, string> = {}

  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (typeof v === 'string') {
        query[k] = v
      } else if (v !== undefined && v !== null) {
        query[k] = String(v)
      }
    }
  }

  if (req.url) {
    try {
      const url = new URL(req.url, 'http://localhost')
      url.searchParams.forEach((value, key) => {
        if (!query[key]) {
          query[key] = value
        }
      })
    } catch {}
  }

  return query
}
