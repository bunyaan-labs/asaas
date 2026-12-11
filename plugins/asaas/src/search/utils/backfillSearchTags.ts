import { extractTagsText } from './prioritizeSearchResults'
import { collectionHasField, getSearchableCollections } from './getSearchableCollections'

let backfillPromise: Promise<void> | null = null
let backfillCompleted = false

/**
 * Resets the in-memory backfill guard (primarily for unit tests).
 */
export function resetSearchTagsBackfillState(): void {
  backfillPromise = null
  backfillCompleted = false
}

export interface BackfillSearchTagsOptions {
  /** Optional explicit collection slugs; defaults to all searchable collections configured in Payload. */
  collections?: string[]
}

/**
 * Safely backfills the `tags` field on existing `search` index documents across all
 * searchable collections (Asaas collections and any custom collections) that have a `tags`
 * field, without deleting or overwriting any existing search fields.
 *
 * Designed for production safety:
 * - Never deletes any documents from `search`.
 * - Only updates `tags` on existing `search` records where `tags` is missing or stale.
 * - Dynamically discovers searchable collections from Payload's `search` collection config.
 */
export async function backfillSearchTags(
  payload: any,
  options?: BackfillSearchTagsOptions,
): Promise<void> {
  if (!payload || typeof payload.find !== 'function' || typeof payload.update !== 'function') {
    return
  }

  const collections =
    Array.isArray(options?.collections) && options.collections.length > 0
      ? options.collections
      : getSearchableCollections(payload)

  for (const collection of collections) {
    const collectionConfig = payload?.collections?.[collection]?.config
    if (collectionConfig && Array.isArray(collectionConfig.fields)) {
      if (!collectionHasField(collectionConfig, 'tags')) {
        continue
      }
    }

    try {
      let page = 1
      let hasNextPage = true

      while (hasNextPage) {
        const res = await payload.find({
          collection,
          page,
          limit: 200,
          depth: 0,
          overrideAccess: true,
          select: {
            tags: true,
            _status: true,
          },
        })

        const docs = Array.isArray(res?.docs) ? res.docs : []
        const taggedDocs = docs
          .filter((doc: any) => !doc?._status || doc._status === 'published')
          .map((doc: any) => ({
            id: doc.id,
            tagsText: extractTagsText(doc?.tags),
          }))
          .filter((item: { id: any; tagsText: string }) => Boolean(item.id) && Boolean(item.tagsText))

        if (taggedDocs.length > 0) {
          const searchRes = await payload.find({
            collection: 'search',
            where: {
              and: [
                { 'doc.relationTo': { equals: collection } },
                { 'doc.value': { in: taggedDocs.map((d: any) => d.id) } },
              ],
            },
            limit: taggedDocs.length,
            pagination: false,
            depth: 0,
            overrideAccess: true,
            select: {
              doc: true,
              tags: true,
            },
          })

          const searchByDocId = new Map<string, any>()
          for (const sDoc of searchRes?.docs || []) {
            const val = sDoc?.doc?.value
            const targetId = val && typeof val === 'object' ? val.id : val
            if (targetId !== undefined && targetId !== null) {
              searchByDocId.set(String(targetId), sDoc)
            }
          }

          for (const item of taggedDocs) {
            const existing = searchByDocId.get(String(item.id))
            if (!existing) continue
            if ((existing.tags || '') === item.tagsText) continue

            await payload
              .update({
                collection: 'search',
                id: existing.id,
                data: {
                  tags: item.tagsText,
                },
                overrideAccess: true,
              })
              .catch(() => {})
          }
        }

        hasNextPage = Boolean(res?.hasNextPage)
        page += 1
      }
    } catch {
      // Ignore collection-level error (e.g. if a collection is disabled in this project)
    }
  }
}

/**
 * Ensures `backfillSearchTags` has run once in the current process.
 */
export async function ensureSearchTagsBackfilled(
  payload: any,
  options?: BackfillSearchTagsOptions,
): Promise<void> {
  if (backfillCompleted) return
  if (!backfillPromise) {
    backfillPromise = backfillSearchTags(payload, options)
      .then(() => {
        backfillCompleted = true
      })
      .catch(() => {
        // Allow retry on next search if an unexpected transient error occurred
        backfillPromise = null
      })
  }
  await backfillPromise
}
