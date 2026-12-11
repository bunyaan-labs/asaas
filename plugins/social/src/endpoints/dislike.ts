import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { getEnabledFeatures } from '../utilities/getEnabledFeatures'
import { atomicUpdateSocialCounts } from '../utilities/atomicUpdate'
import { checkRateLimit, getRequestActor } from '../utilities/rateLimit'
import { resolveFeatureAccess } from '../utilities/resolveFeatureAccess'

export const createDislikeEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const body = req.json ? await req.json() : req.body
      const { id, collection } = body || {}

      if (!collection || !id) {
        throw new APIError('Missing collection or id', 400)
      }

      // Rate limit: 30 dislike/un-dislike actions per minute per user
      const actor = getRequestActor(req)
      if (!checkRateLimit(actor, 'dislike', 30, 60_000)) {
        throw new APIError('Too many requests. Please slow down.', 429)
      }

      const collectionOptions = sanitized.collections[collection]
      if (!collectionOptions) {
        throw new APIError('Social is not enabled for this collection', 404)
      }

      const enabledFeatures = await getEnabledFeatures(collectionOptions, collection, req)
      if (!enabledFeatures.has('dislikes')) {
        throw new APIError('Dislikes are not enabled for this collection', 404)
      }

      let targetDoc: any
      try {
        targetDoc = await req.payload.findByID({
          id,
          collection: collection as any,
          overrideAccess: true,
          req,
        })
      } catch (_e) {
        throw new APIError('Target document not found', 404)
      }

      const accessResult = await resolveFeatureAccess({
        access: collectionOptions.dislikes,
        req,
        targetCollection: collection,
        targetDoc,
      })

      if (!accessResult.allowed) {
        const status = accessResult.reason === 'Authentication required' ? 401 : 403
        throw new APIError(accessResult.reason || 'Forbidden', status)
      }

      const userId = req.user?.id
      if (!userId) {
        throw new APIError('Authentication required', 401)
      }

      // All mutations use skipSocialHooks to suppress the hook-based recalculation.
      // The endpoint handles aggregate updates directly at the end, which is more
      // robust than relying on hooks that share mutable context across the request.
      const mutationContext = { skipSocialHooks: true }

      // Check if dislike exists
      const existingDislikes = await req.payload.find({
        collection: sanitized.collectionSlugs.dislikes as any,
        overrideAccess: true,
        req,
        where: {
          and: [
            { user: { equals: userId } },
            { targetCollection: { equals: collection } },
            { targetDoc: { equals: id } },
          ],
        },
      })

      let disliked = false
      let deletedLikeOnDislike = false

      if (existingDislikes.docs.length > 0) {
        // Delete existing dislike (un-dislike)
        await req.payload.delete({
          id: existingDislikes.docs[0].id as string,
          collection: sanitized.collectionSlugs.dislikes as any,
          context: mutationContext,
          overrideAccess: true,
          req,
        })
        disliked = false

        if (sanitized.callbacks?.onUndisliked) {
          await sanitized.callbacks.onUndisliked({
            req,
            targetCollection: collection,
            targetDoc: id,
          })
        }
      } else {
        // Check mutual exclusivity with likes
        if (enabledFeatures.has('likes')) {
          const existingLikes = await req.payload.find({
            collection: sanitized.collectionSlugs.likes as any,
            overrideAccess: true,
            req,
            where: {
              and: [
                { user: { equals: userId } },
                { targetCollection: { equals: collection } },
                { targetDoc: { equals: id } },
              ],
            },
          })
          if (existingLikes.docs.length > 0) {
            await req.payload.delete({
              id: existingLikes.docs[0].id as string,
              collection: sanitized.collectionSlugs.likes as any,
              context: mutationContext,
              overrideAccess: true,
              req,
            })
            deletedLikeOnDislike = true
          }
        }

        // Create new dislike
        const dislikeDoc = await req.payload.create({
          collection: sanitized.collectionSlugs.dislikes as any,
          context: mutationContext,
          data: {
            targetCollection: collection,
            targetDoc: id,
            user: userId,
          },
          overrideAccess: true,
          req,
        })
        disliked = true

        if (sanitized.callbacks?.onDisliked) {
          await sanitized.callbacks.onDisliked({ req, dislike: dislikeDoc })
        }
      }

      // --- Atomically update stored aggregate counts (eliminates read-then-write race) ---
      const dislikesDelta = disliked ? 1 : -1
      const atomicIncrements: Record<string, number> = { dislikesCount: dislikesDelta }
      if (enabledFeatures.has('likes') && deletedLikeOnDislike) {
        atomicIncrements.likesCount = -1
      }

      await atomicUpdateSocialCounts(req.payload, collection, id, atomicIncrements)

      // --- Count for the API response ---
      const [dislikesCount, likesCount] = await Promise.all([
        req.payload
          .count({
            collection: sanitized.collectionSlugs.dislikes as any,
            overrideAccess: true,
            req,
            where: {
              and: [{ targetCollection: { equals: collection } }, { targetDoc: { equals: id } }],
            },
          })
          .then((r) => r.totalDocs),
        enabledFeatures.has('likes')
          ? req.payload
              .count({
                collection: sanitized.collectionSlugs.likes as any,
                overrideAccess: true,
                req,
                where: {
                  and: [
                    { targetCollection: { equals: collection } },
                    { targetDoc: { equals: id } },
                  ],
                },
              })
              .then((r) => r.totalDocs)
          : Promise.resolve(0),
      ])

      // --- Build response ---
      const responseData: any = { disliked, dislikesCount }

      if (enabledFeatures.has('likes')) {
        responseData.liked = false
        responseData.likesCount = likesCount
      }

      return Response.json(responseData)
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
