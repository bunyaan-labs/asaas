import type { CollectionAfterDeleteHook } from 'payload'

import type { SanitizedSocialConfig } from '../types'

/**
 * Creates an afterDelete hook for the users collection that cascade-deletes
 * all social interactions created by the deleted user.
 *
 * This satisfies the GDPR "right to erasure" requirement: when a user account
 * is permanently deleted, all associated social data is removed as well.
 *
 * Deleted data:
 * - Likes, dislikes, favourites, shares authored by the user
 * - Replies the user wrote on any review
 * - Replies on reviews authored by the user (cascade from review deletion)
 * - Reviews authored by the user
 *
 * Note: Aggregate counts on target documents (likesCount, reviewsCount, etc.)
 * are intentionally NOT recalculated during this hook because:
 *   1. The deleted user's data is gone — counts will be corrected on the
 *      next interaction by any user on those documents.
 *   2. Triggering a full recalculation for every target document the user
 *      ever interacted with could be very expensive.
 *
 * For strict count accuracy after user deletion, consider running a background
 * recalculation job on affected documents.
 */
export function createUserInteractionsCascadeDelete(
  config: SanitizedSocialConfig,
): CollectionAfterDeleteHook {
  return async ({ doc, req }) => {
    const userId = doc.id as string
    if (!userId) return doc

    const deleteContext = { skipSocialHooks: true }
    const userWhere = { user: { equals: userId } }

    try {
      // Delete likes authored by this user
      await req.payload.delete({
        collection: config.collectionSlugs.likes as any,
        context: deleteContext,
        req,
        where: userWhere,
      })

      // Delete dislikes (if the feature is enabled)
      if (config.dislikesEnabled) {
        await req.payload.delete({
          collection: config.collectionSlugs.dislikes as any,
          context: deleteContext,
          req,
          where: userWhere,
        })
      }

      // Delete favourites
      await req.payload.delete({
        collection: config.collectionSlugs.favourites as any,
        context: deleteContext,
        req,
        where: userWhere,
      })

      // Delete shares (if the feature is enabled)
      if (config.sharesEnabled) {
        await req.payload.delete({
          collection: config.collectionSlugs.shares as any,
          context: deleteContext,
          req,
          where: userWhere,
        })
      }

      if (config.repliesEnabled) {
        // 1. Find the user's reviews so we can cascade-delete their replies
        const userReviews = await req.payload.find({
          collection: config.collectionSlugs.reviews as any,
          depth: 0,
          limit: 0,
          req,
          where: userWhere,
        })

        // Delete all replies on the user's reviews
        if (userReviews.docs.length > 0) {
          const reviewIds = userReviews.docs.map((r: any) => r.id as string)
          await req.payload.delete({
            collection: config.collectionSlugs.replies as any,
            context: deleteContext,
            req,
            where: { review: { in: reviewIds } },
          })
        }

        // 2. Delete replies the user wrote on other people's reviews
        await req.payload.delete({
          collection: config.collectionSlugs.replies as any,
          context: deleteContext,
          req,
          where: userWhere,
        })
      }

      // Delete the user's reviews (after their replies are removed)
      await req.payload.delete({
        collection: config.collectionSlugs.reviews as any,
        context: deleteContext,
        req,
        where: userWhere,
      })
    } catch (err) {
      // Log but do not rethrow — user deletion must not fail because of
      // social data cleanup errors.
      req.payload.logger?.error?.(
        `[Social] Failed to cascade-delete interactions for user ${userId}: ${err}`,
      )
    }

    return doc
  }
}
