import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import { parseQuery } from '../utilities/parseQuery'
import type { SanitizedSocialConfig } from '../types'

export const createUserFavouritesEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const q = parseQuery(req)
      const collection = q.collection as string
      const userId = q.userId as string

      if (!collection || !userId) {
        throw new APIError('Missing collection or userId query parameter', 400)
      }

      if (!req.user) {
        throw new APIError('Authentication required', 401)
      }

      const isAdmin = await sanitized.isAdmin({ req })

      // Allow only the user themselves, or an admin, to fetch this data
      if (req.user.id !== userId && !isAdmin) {
        throw new APIError('Forbidden', 403)
      }

      // Fetch the favourites
      const limit = Number(q.limit) || 1000

      const favourites = await req.payload.find({
        collection: sanitized.collectionSlugs.favourites as any,
        where: {
          and: [{ user: { equals: userId } }, { targetCollection: { equals: collection } }],
        },
        limit,
        overrideAccess: true,
        req,
      })

      const ids = favourites.docs.map((doc: any) => doc.targetDoc)

      return Response.json({ ids })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
