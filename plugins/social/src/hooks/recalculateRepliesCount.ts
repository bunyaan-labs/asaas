import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
} from 'payload'

import type { SanitizedSocialConfig } from '../types'

/**
 * Recalculates the `repliesCount` on the parent review document
 * after a reply is created, updated, or deleted.
 */
async function recalculateReplies(args: {
  config: SanitizedSocialConfig
  req: Parameters<CollectionAfterChangeHook>[0]['req']
  reviewId: string
}): Promise<void> {
  const { config, req, reviewId } = args

  const result = await req.payload.find({
    collection: config.collectionSlugs.replies as any,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: { review: { equals: reviewId } },
  })

  await req.payload.update({
    id: reviewId,
    collection: config.collectionSlugs.reviews as any,
    context: { skipSocialHooks: true },
    data: { repliesCount: result.totalDocs },
    req,
  })
}

/**
 * Creates an afterChange hook for the replies collection that
 * updates the parent review's repliesCount.
 */
export function createRepliesAfterChange(
  config: SanitizedSocialConfig,
): CollectionAfterChangeHook {
  return async ({ doc, req }) => {
    // The review field may be a string ID or a populated object
    const reviewId =
      typeof doc.review === 'string' ? doc.review : (doc.review as Record<string, unknown>)?.id

    if (reviewId) {
      await recalculateReplies({ config, req, reviewId: reviewId as string })
    }

    return doc
  }
}

/**
 * Creates an afterDelete hook for the replies collection that
 * updates the parent review's repliesCount.
 */
export function createRepliesAfterDelete(
  config: SanitizedSocialConfig,
): CollectionAfterDeleteHook {
  return async ({ doc, req }) => {
    const reviewId =
      typeof doc.review === 'string' ? doc.review : (doc.review as Record<string, unknown>)?.id

    if (reviewId) {
      await recalculateReplies({ config, req, reviewId: reviewId as string })
    }

    return doc
  }
}

