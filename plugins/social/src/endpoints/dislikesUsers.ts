import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { getEnabledFeatures } from '../utilities/getEnabledFeatures'
import { parseQuery } from '../utilities/parseQuery'

export const createDislikesUsersEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const q = parseQuery(req)
      const collection = q.collection as string
      const id = q.id as string

      if (!collection || !id) {
        throw new APIError('Missing collection or id query parameter', 400)
      }

      const collectionOptions = sanitized.collections[collection]
      if (!collectionOptions) {
        throw new APIError('Social is not enabled for this collection', 404)
      }

      const enabledFeatures = await getEnabledFeatures(collectionOptions, collection, req)
      if (!enabledFeatures.has('dislikes')) {
        throw new APIError('Dislikes are not enabled for this collection', 404)
      }

      const limit = Number(q.limit) || 1000

      const dislikes = await req.payload.find({
        collection: sanitized.collectionSlugs.dislikes as any,
        where: {
          and: [{ targetCollection: { equals: collection } }, { targetDoc: { equals: id } }],
        },
        limit,
        overrideAccess: true,
        req,
      })

      const userIds = dislikes.docs.map((doc: any) =>
        typeof doc.user === 'object' ? doc.user.id : doc.user,
      )

      return Response.json({ userIds })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
