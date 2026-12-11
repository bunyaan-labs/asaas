import type { CollectionAfterDeleteHook } from 'payload'

import type { SanitizedSocialConfig } from '../types'

/**
 * Creates an afterDelete hook for a specific target collection that cascade-deletes
 * all related social interactions when a target document is deleted.
 *
 * Deletes: likes, dislikes, favourites, ratings, reviews (and their replies).
 * Uses `context.skipSocialHooks` to prevent aggregate recalculation during cascade.
 *
 * @param config - Sanitized Social plugin config
 * @param targetCollectionSlug - The slug of the target collection this hook is attached to
 */
export function createCascadeDelete(
  config: SanitizedSocialConfig,
  targetCollectionSlug: string,
): CollectionAfterDeleteHook {
  return async ({ context, doc, req }) => {
    // Skip if we're already inside a cascade (prevents double-deletion)
    if ((context as Record<string, unknown>).skipSocialHooks) {
      return doc
    }

    const targetDoc = doc.id as string
    if (!targetDoc) {
      return doc
    }

    const deleteContext = { skipSocialHooks: true }

    const baseWhere = {
      targetCollection: { equals: targetCollectionSlug },
      targetDoc: { equals: targetDoc },
    }

    // Delete likes
    await req.payload.delete({
      collection: config.collectionSlugs.likes as any,
      context: deleteContext,
      req,
      where: baseWhere,
    })

    // Delete dislikes (if enabled)
    if (config.dislikesEnabled) {
      await req.payload.delete({
        collection: config.collectionSlugs.dislikes as any,
        context: deleteContext,
        req,
        where: baseWhere,
      })
    }

    // Delete favourites
    await req.payload.delete({
      collection: config.collectionSlugs.favourites as any,
      context: deleteContext,
      req,
      where: baseWhere,
    })

    // Delete shares (if enabled)
    if (config.sharesEnabled) {
      await req.payload.delete({
        collection: config.collectionSlugs.shares as any,
        context: deleteContext,
        req,
        where: baseWhere,
      })
    }

    // Find reviews to delete (we need their IDs to cascade-delete replies)
    const reviews = await req.payload.find({
      collection: config.collectionSlugs.reviews as any,
      depth: 0,
      limit: 0,
      req,
      where: baseWhere,
    })

    // Delete replies for each review (if replies are enabled)
    if (config.repliesEnabled && reviews.docs.length > 0) {
      const reviewIds = reviews.docs.map((r: any) => r.id as string)
      await req.payload.delete({
        collection: config.collectionSlugs.replies as any,
        context: deleteContext,
        req,
        where: {
          review: { in: reviewIds },
        },
      })
    }

    // Delete reviews
    if (reviews.docs.length > 0) {
      await req.payload.delete({
        collection: config.collectionSlugs.reviews as any,
        context: deleteContext,
        req,
        where: baseWhere,
      })
    }

    return doc
  }
}

