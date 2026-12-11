import type { Payload } from 'payload'

/**
 * Payload `where` filter matching published documents as well as legacy records
 * created before drafts/versioning were enabled on a collection.
 */
export const PUBLISHED_OR_UNVERSIONED_WHERE: Record<string, any> = {
  or: [{ _status: { equals: 'published' } }, { _status: { exists: false } }],
}

/**
 * Returns `true` when the document is currently a draft (`_status === 'draft'`),
 * such as a newly created or unpublished draft that has not been published yet.
 */
export function isDraftDocument(doc: { _status?: string | null } | null | undefined): boolean {
  return Boolean(doc && typeof doc === 'object' && doc._status === 'draft')
}

/**
 * Returns `true` when the target collection has Payload `versions.drafts` enabled
 * according to the runtime Payload instance or config.
 */
export function collectionHasDrafts(
  payload: Payload | null | undefined,
  collectionSlug: string,
): boolean {
  if (!payload || !collectionSlug) return false
  const target = collectionSlug.trim().toLowerCase()

  const collectionsMap = (payload as any).collections
  if (collectionsMap && typeof collectionsMap === 'object') {
    const direct = collectionsMap[collectionSlug] ?? collectionsMap[target]
    if (direct?.config) {
      return Boolean(direct.config?.versions?.drafts)
    }
    for (const entry of Object.values(collectionsMap) as any[]) {
      if (entry?.config?.slug && String(entry.config.slug).toLowerCase() === target) {
        return Boolean(entry.config?.versions?.drafts)
      }
    }
  }

  const configCollections = (payload as any).config?.collections
  if (Array.isArray(configCollections)) {
    const matched = configCollections.find(
      (col: any) => col?.slug && String(col.slug).toLowerCase() === target,
    )
    return Boolean(matched?.versions?.drafts)
  }

  return false
}

/**
 * Composes an existing `where` query with `PUBLISHED_OR_UNVERSIONED_WHERE` when
 * `!draft` and the target collection supports drafts (`versions.drafts`).
 */
export function withPublishedWhereIfDrafts(
  payload: Payload | null | undefined,
  collectionSlug: string,
  where?: Record<string, any> | null,
  draft = false,
): Record<string, any> | undefined {
  if (draft || !collectionHasDrafts(payload, collectionSlug)) {
    return where ?? undefined
  }
  if (!where || Object.keys(where).length === 0) {
    return PUBLISHED_OR_UNVERSIONED_WHERE
  }
  return {
    and: [PUBLISHED_OR_UNVERSIONED_WHERE, where],
  }
}
