import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { getEnabledFeatures } from '../utilities/getEnabledFeatures'
import { atomicUpdateSocialCounts } from '../utilities/atomicUpdate'
import { checkRateLimit, getRequestActor } from '../utilities/rateLimit'
import { resolveFeatureAccess } from '../utilities/resolveFeatureAccess'

export const createFavouriteEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const body = req.json ? await req.json() : req.body
      const { id, collection } = body || {}

      if (!collection || !id) {
        throw new APIError('Missing collection or id', 400)
      }

      // Rate limit: 30 favourite/unfavourite actions per minute per user
      const actor = getRequestActor(req)
      if (!checkRateLimit(actor, 'favourite', 30, 60_000)) {
        throw new APIError('Too many requests. Please slow down.', 429)
      }

      const collectionOptions = sanitized.collections[collection]
      if (!collectionOptions) {
        throw new APIError('Social is not enabled for this collection', 404)
      }

      const enabledFeatures = await getEnabledFeatures(collectionOptions, collection, req)
      if (!enabledFeatures.has('favourites')) {
        throw new APIError('Favourites are not enabled for this collection', 404)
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
        access: collectionOptions.favourites,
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

      // Suppress hook-based recalculation; the endpoint handles it directly.
      const mutationContext = { skipSocialHooks: true }

      // Check if favourite exists
      const existingFavourites = await req.payload.find({
        collection: sanitized.collectionSlugs.favourites as any,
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

      let favourited = false

      if (existingFavourites.docs.length > 0) {
        // Delete existing favourite
        await req.payload.delete({
          id: existingFavourites.docs[0].id as string,
          collection: sanitized.collectionSlugs.favourites as any,
          context: mutationContext,
          overrideAccess: true,
          req,
        })
        favourited = false
      } else {
        // Create new favourite
        await req.payload.create({
          collection: sanitized.collectionSlugs.favourites as any,
          context: mutationContext,
          data: {
            targetCollection: collection,
            targetDoc: id,
            user: userId,
          },
          overrideAccess: true,
          req,
        })
        favourited = true
      }

      // --- Atomically update stored aggregate (eliminates read-then-write race) ---
      await atomicUpdateSocialCounts(req.payload, collection, id, {
        favouritesCount: favourited ? 1 : -1,
      })

      // --- Count for the API response ---
      const favouritesCount = await req.payload
        .count({
          collection: sanitized.collectionSlugs.favourites as any,
          overrideAccess: true,
          req,
          where: {
            and: [{ targetCollection: { equals: collection } }, { targetDoc: { equals: id } }],
          },
        })
        .then((r) => r.totalDocs)

      return Response.json({ favourited, favouritesCount })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
