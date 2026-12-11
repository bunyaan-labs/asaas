import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, Payload, Where } from 'payload'

import type { SanitizedSocialConfig } from '../types'

/**
 * Calculates review aggregate stats (count + average score) for a target document.
 *
 * Strategy:
 *  1. MongoDB aggregation pipeline — single DB round-trip, no document transfer.
 *     Accessed via `payload.db.collections[slug]` (mongoose adapter).
 *  2. Fallback: `payload.find()` with field selection — works with any DB adapter,
 *     transfers only the `score` field rather than full documents.
 *
 * Both paths are O(n) in terms of records scanned, but the aggregation pipeline
 * offloads all computation to the database engine and transfers zero document
 * data to the application layer.
 */
async function calculateReviewStats(
  payload: Payload,
  reviewsSlug: string,
  reviewsWhere: Where,
): Promise<{ count: number; totalScore: number; scoreCount: number }> {
  // ── Path 1: MongoDB aggregation pipeline ──────────────────────────────────
  const db = payload.db as any
  if (db?.collections?.[reviewsSlug]) {
    try {
      // Build a plain MongoDB match query from Payload's `where` format.
      // We only need to handle the simple `equals` comparisons produced by
      // this codebase — not the full Payload query DSL.
      const matchQuery: Record<string, any> = {}
      if (Array.isArray((reviewsWhere as any).and)) {
        for (const condition of (reviewsWhere as any).and as Record<string, any>[]) {
          for (const [field, ops] of Object.entries(condition)) {
            if (ops && typeof ops === 'object' && 'equals' in ops) {
              matchQuery[field] = ops.equals
            }
          }
        }
      }

      const pipeline = [
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            // Sum only non-null scores; $ifNull coerces null/missing to false
            totalScore: {
              $sum: { $cond: [{ $ifNull: ['$score', false] }, '$score', 0] },
            },
            scoreCount: {
              $sum: { $cond: [{ $ifNull: ['$score', false] }, 1, 0] },
            },
          },
        },
      ]

      const result = await db.collections[reviewsSlug].aggregate(pipeline)

      if (!result || result.length === 0) {
        return { count: 0, totalScore: 0, scoreCount: 0 }
      }

      return {
        count: result[0].count ?? 0,
        totalScore: result[0].totalScore ?? 0,
        scoreCount: result[0].scoreCount ?? 0,
      }
    } catch (_err) {
      // Aggregation not available (e.g. non-MongoDB adapter) — fall through.
    }
  }

  // ── Path 2: Payload find with score-only field selection ──────────────────
  // `select` limits the fields transferred from the DB; only `score` and the
  // implicit `id` are returned, keeping the payload small even with many docs.
  const reviewsResult = await (payload as any).find({
    collection: reviewsSlug,
    overrideAccess: true,
    depth: 0,
    limit: 0,
    where: reviewsWhere,
    select: { score: true },
  })

  let totalScore = 0
  let scoreCount = 0
  for (const doc of reviewsResult.docs as any[]) {
    if (typeof doc.score === 'number') {
      totalScore += doc.score
      scoreCount++
    }
  }

  return { count: reviewsResult.totalDocs, totalScore, scoreCount }
}

/**
 * Recalculates aggregate counts on the target document's `social` group field.
 *
 * Uses `payload.count()` for all interaction counts (single-row response from
 * the DB) and a MongoDB aggregation pipeline for review stats to avoid loading
 * all review documents into memory.
 *
 * Uses `context.skipSocialHooks` to prevent infinite loops when updating.
 */
async function recalculate(args: {
  config: SanitizedSocialConfig
  context: Record<string, unknown>
  req: Parameters<CollectionAfterChangeHook>[0]['req']
  targetCollection: string
  targetDoc: string
}): Promise<void> {
  const { config, context, req, targetCollection, targetDoc } = args

  // Skip if we're already inside a recalculation (prevents infinite loop)
  if (context.skipSocialHooks) {
    return
  }

  const collectionOptions = config.collections[targetCollection]
  if (!collectionOptions) {
    return
  }

  const baseWhere = {
    targetCollection: { equals: targetCollection },
    targetDoc: { equals: targetDoc },
  }

  const reviewsWhere: Where = {
    and: [{ targetCollection: { equals: targetCollection } }, { targetDoc: { equals: targetDoc } }],
  }
  if (config.reviewModeration) {
    if (Array.isArray(reviewsWhere.and)) {
      reviewsWhere.and.push({ status: { equals: 'approved' } })
    }
  }

  // Execute all aggregate queries concurrently.
  // `count()` returns a single row (totalDocs) — far cheaper than `find()`.
  const [likesCount, dislikesCount, favouritesCount, sharesCount, reviewStats] = await Promise.all([
    req.payload
      .count({
        collection: config.collectionSlugs.likes as any,
        overrideAccess: true,
        req,
        where: baseWhere,
      })
      .then((r) => r.totalDocs),

    config.dislikesEnabled
      ? req.payload
          .count({
            collection: config.collectionSlugs.dislikes as any,
            overrideAccess: true,
            req,
            where: baseWhere,
          })
          .then((r) => r.totalDocs)
      : Promise.resolve(0),

    req.payload
      .count({
        collection: config.collectionSlugs.favourites as any,
        overrideAccess: true,
        req,
        where: baseWhere,
      })
      .then((r) => r.totalDocs),

    config.sharesEnabled
      ? req.payload
          .count({
            collection: config.collectionSlugs.shares as any,
            overrideAccess: true,
            req,
            where: baseWhere,
          })
          .then((r) => r.totalDocs)
      : Promise.resolve(null),

    calculateReviewStats(req.payload, config.collectionSlugs.reviews, reviewsWhere),
  ])

  const social: Record<string, number> = {
    likesCount,
    favouritesCount,
    reviewsCount: reviewStats.count,
    ratingsCount: reviewStats.scoreCount,
    ratingsAverage:
      reviewStats.scoreCount > 0
        ? Math.round((reviewStats.totalScore / reviewStats.scoreCount) * 100) / 100
        : 0,
  }

  if (config.dislikesEnabled) {
    social.dislikesCount = dislikesCount
  }

  if (sharesCount !== null) {
    social.sharesCount = sharesCount
  }

  // Update the target document with the new aggregate values
  try {
    await req.payload.update({
      id: targetDoc,
      collection: targetCollection as any,
      context: { skipSocialHooks: true },
      data: { social },
      overrideAccess: true,
      draft: true,
      req,
    })
  } catch (err) {
    req.payload.logger?.warn?.(
      `[Social] Aggregate recalculate skipped on ${targetCollection} ${targetDoc}: ${err}`,
    )
  }

  // Reset the flag immediately. Payload merges the context parameter into
  // req.context, which is shared across all operations in this request.
  context.skipSocialHooks = false
}

/**
 * Creates an afterChange hook for interaction collections that
 * recalculates the aggregate counts on the target document.
 */
export function createRecalculateAfterChange(
  config: SanitizedSocialConfig,
): CollectionAfterChangeHook {
  return async ({ context, doc, req }) => {
    const targetCollection = doc.targetCollection as string
    const targetDoc = doc.targetDoc as string

    if (targetCollection && targetDoc) {
      await recalculate({
        config,
        context: context as Record<string, unknown>,
        req,
        targetCollection,
        targetDoc,
      })
    }

    return doc
  }
}

/**
 * Creates an afterDelete hook for interaction collections that
 * recalculates the aggregate counts on the target document.
 */
export function createRecalculateAfterDelete(
  config: SanitizedSocialConfig,
): CollectionAfterDeleteHook {
  return async ({ context, doc, req }) => {
    const targetCollection = doc.targetCollection as string
    const targetDoc = doc.targetDoc as string

    if (targetCollection && targetDoc) {
      await recalculate({
        config,
        context: context as Record<string, unknown>,
        req,
        targetCollection,
        targetDoc,
      })
    }

    return doc
  }
}
