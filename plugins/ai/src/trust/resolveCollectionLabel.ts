import type { Payload } from 'payload'

/**
 * Resolves a human-readable label for a Payload collection slug using
 * `labels.plural` or `labels.singular` (supporting string, translation
 * function, or `{ en, ar }` object), falling back cleanly to the slug.
 */
export function resolveCollectionLabel(
  payload: Payload | { collections?: Record<string, unknown> },
  slug: string,
  prefer: 'singular' | 'plural' = 'plural',
): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload.collections keyed by CollectionSlug
  const col = (payload?.collections as Record<string, any> | undefined)?.[slug]
  const labels = col?.config?.labels
  const candidate =
    prefer === 'singular'
      ? (labels?.singular ?? labels?.plural)
      : (labels?.plural ?? labels?.singular)

  if (typeof candidate === 'string' && candidate.trim()) {
    return candidate.trim()
  }

  if (typeof candidate === 'function') {
    try {
      const result = candidate({ t: (k: string) => k })
      if (typeof result === 'string' && result.trim()) {
        return result.trim()
      }
    } catch {
      // Fall through to object/slug fallback
    }
  }

  if (typeof candidate === 'object' && candidate !== null) {
    const rec = candidate as Record<string, unknown>
    const picked = rec['en'] ?? rec['ar'] ?? Object.values(rec)[0]
    if (typeof picked === 'string' && picked.trim()) {
      return picked.trim()
    }
  }

  return slug
}
