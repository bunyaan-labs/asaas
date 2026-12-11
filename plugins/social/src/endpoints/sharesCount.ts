import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'
import { parseQuery } from '../utilities/parseQuery'
import type { SanitizedSocialConfig } from '../types'

/**
 * GET /api/social/shares-count?collection=posts&id=abc123
 *
 * Returns the total number of share events recorded for a document.
 * This is a lightweight public endpoint — no auth required.
 *
 * Response: { sharesCount: number }
 */
export const createSharesCountEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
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

      const { totalDocs } = await req.payload.count({
        collection: sanitized.collectionSlugs.shares as any,
        overrideAccess: true,
        req,
        where: {
          and: [{ targetCollection: { equals: collection } }, { targetDoc: { equals: id } }],
        },
      })

      return Response.json({ sharesCount: totalDocs })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
