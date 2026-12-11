import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import { resolveFeatureAccess } from '../utilities/resolveFeatureAccess'
import { parseQuery } from '../utilities/parseQuery'
import type { SanitizedSocialConfig } from '../types'

export const createUserReviewsEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const q = parseQuery(req)
      const collection = q.collection as string
      const id = q.id as string
      const userId = q.userId as string

      if (!collection || !id || !userId) {
        throw new APIError('Missing collection, id, or userId query parameter', 400)
      }

      const collectionOptions = sanitized.collections[collection]
      if (!collectionOptions) {
        throw new APIError('Social is not enabled for this collection', 404)
      }

      let targetDoc: any
      try {
        targetDoc = await req.payload.findByID({
          id,
          collection: collection as any,
          overrideAccess: true,
          req,
        })
      } catch (err: any) {
        throw new APIError('Target document not found', 404)
      }

      const readAccess = await resolveFeatureAccess({
        access: collectionOptions.readReviews,
        req,
        targetCollection: collection,
        targetDoc,
      })

      if (!readAccess.allowed) {
        const status = readAccess.reason === 'Authentication required' ? 401 : 403
        throw new APIError(readAccess.reason || 'Forbidden', status)
      }

      const reviews = await req.payload.find({
        collection: sanitized.collectionSlugs.reviews as any,
        where: {
          and: [
            { targetCollection: { equals: collection } },
            { targetDoc: { equals: id } },
            { user: { equals: userId } },
          ],
        },
        overrideAccess: true,
        req,
      })

      return Response.json({ reviews: reviews.docs })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
