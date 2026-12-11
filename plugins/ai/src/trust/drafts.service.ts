import 'only-server'
import type { Payload } from 'payload'

// ---------------------------------------------------------------------------
// supportsDrafts
// ---------------------------------------------------------------------------

/**
 * Returns true if the given collection has drafts enabled.
 */
export function supportsDrafts(payload: Payload, slug: string): boolean {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload.collections keyed by CollectionSlug
  const col = (payload.collections as Record<string, { config: { versions?: unknown } } | undefined>)[slug]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- versions shape is dynamic
  return Boolean((col?.config?.versions as any)?.drafts)
}

// System fields to strip when republishing
const SYSTEM_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  '__v',
  '_status',
  'globalType',
])

// ---------------------------------------------------------------------------
// publishDraft
// ---------------------------------------------------------------------------

/**
 * Publishes a draft document (sets `_status: 'published'`).
 *
 * NOTE: if restoreVersion on Payload 3.90 does not restore `_status: 'published'`,
 * use the fallback: fetch the published version data and write it back with
 * `_status: 'published'`.
 */
export async function publishDraft(args: {
  payload: Payload
  req: unknown
  collection: string
  id: string
}): Promise<unknown> {
  const { payload, req, collection, id } = args

  // Fetch current draft
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  const doc = await payload.findByID({
    collection: collection as any,
    id,
    draft: true,
    overrideAccess: true,
    req: req as any,
  })

  // Strip system fields and mark as published
  const cleaned: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(doc as Record<string, unknown>)) {
    if (!SYSTEM_FIELDS.has(k)) cleaned[k] = v
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  return payload.update({
    collection: collection as any,
    id,
    data: { ...cleaned, _status: 'published' },
    overrideAccess: true,
    req: req as any,
  })
}

// ---------------------------------------------------------------------------
// discardDraft
// ---------------------------------------------------------------------------

/**
 * Discards an AI-produced draft.
 *
 * - If a previously published version exists → restoreVersion restores it.
 *   Fallback (if restoreVersion doesn't set _status:'published'): fetch published
 *   version data and write it back as an update with `_status: 'published'`.
 * - If no published version exists (AI-only draft) → delete the document.
 */
export async function discardDraft(args: {
  payload: Payload
  req: unknown
  collection: string
  id: string
}): Promise<unknown> {
  const { payload, req, collection, id } = args

  // Find the latest published version
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  const versions = await payload.findVersions({
    collection: collection as any,
    where: {
      and: [
        { parent: { equals: id } },
        { 'version._status': { equals: 'published' } },
      ],
    },
    sort: '-updatedAt',
    limit: 1,
    overrideAccess: true,
    req: req as any,
  })

  const latestPublished = (versions.docs as unknown[])[0] as
    | { id: string; version: Record<string, unknown> }
    | undefined

  if (!latestPublished) {
    // No published version — this was an AI-only draft; delete the document
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
    return payload.delete({
      collection: collection as any,
      id,
      overrideAccess: true,
      req: req as any,
    })
  }

  // Restore the published version
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
    const restored = await payload.restoreVersion({
      collection: collection as any,
      id: latestPublished.id,
      overrideAccess: true,
      req: req as any,
    })
    return restored
  } catch {
    // Fallback: manually write back the published version data with _status:'published'
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(latestPublished.version)) {
      if (!SYSTEM_FIELDS.has(k)) data[k] = v
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
    return payload.update({
      collection: collection as any,
      id,
      data: { ...data, _status: 'published' },
      overrideAccess: true,
      req: req as any,
    })
  }
}
