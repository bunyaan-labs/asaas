import type { Payload } from 'payload'

/**
 * Atomically increments or decrements fields within the `social` aggregate group
 * on a target document, eliminating the read-then-write race condition present
 * in a plain `payload.count() → payload.update()` sequence.
 *
 * Strategy:
 *  1. MongoDB `$inc` via the mongoose adapter — a single atomic operation on the
 *     DB server, no data round-trip and no lost-update window.
 *  2. Fallback: standard `payload.update()` with a merged partial — not atomic,
 *     but works with any DB adapter. Counts may be temporarily inconsistent under
 *     high concurrency, but will be corrected by the full recalculation that runs
 *     after moderation actions.
 *
 * @param payload        - Payload instance
 * @param collectionSlug - Slug of the target collection (not the interaction collection)
 * @param docId          - ID of the target document
 * @param increments     - Map of social field names to their delta (positive = increment,
 *                         negative = decrement). Use `0` to skip a field.
 */
export async function atomicUpdateSocialCounts(
  payload: Payload,
  collectionSlug: string,
  docId: string,
  increments: Record<string, number>,
): Promise<void> {
  // Build MongoDB $inc operators, skipping zero-delta fields
  const incOps: Record<string, number> = {}
  for (const [field, delta] of Object.entries(increments)) {
    if (delta !== 0) {
      incOps[`social.${field}`] = delta
    }
  }

  if (Object.keys(incOps).length === 0) return

  // ── Path 1: MongoDB atomic $inc ──────────────────────────────────────────
  const db = (payload.db as any)
  if (db?.collections?.[collectionSlug]) {
    try {
      await db.collections[collectionSlug].updateOne({ _id: docId }, { $inc: incOps })
      return
    } catch (_err) {
      // Atomic operation unavailable (non-MongoDB adapter) — fall through.
    }
  }

  // ── Path 2: Payload partial update (not atomic) ──────────────────────────
  // Build a partial `social` object with only the changed fields so that
  // Payload's group-field merge leaves other aggregate fields untouched.
  const partialSocial: Record<string, number> = {}
  for (const [field] of Object.entries(increments)) {
    partialSocial[field] = 0 // placeholder; we need the current value first
  }

  try {
    const doc: any = await payload.findByID({
      id: docId,
      collection: collectionSlug as any,
      overrideAccess: true,
      depth: 0,
    })

    if (!doc) return

    const currentSocial = doc.social || {}
    for (const [field, delta] of Object.entries(increments)) {
      const current = typeof currentSocial[field] === 'number' ? currentSocial[field] : 0
      partialSocial[field] = Math.max(0, current + delta)
    }

    await payload.update({
      id: docId,
      collection: collectionSlug as any,
      overrideAccess: true,
      context: { skipSocialHooks: true },
      data: { social: partialSocial },
      draft: true,
    })
  } catch (err) {
    payload.logger?.warn?.(
      `[Social] atomicUpdateSocialCounts fallback failed on ${collectionSlug} ${docId}: ${err}`,
    )
  }
}
