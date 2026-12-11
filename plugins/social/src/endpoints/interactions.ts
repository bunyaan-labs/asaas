import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { getEnabledFeatures } from '../utilities/getEnabledFeatures'
import { resolveFeatureAccess } from '../utilities/resolveFeatureAccess'
import { parseQuery } from '../utilities/parseQuery'

export const createInteractionsEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const q = parseQuery(req)
      const collection = q.collection as string
      const id = q.id as string
      const type = q.type || 'reviews'
      const page = parseInt(q.page || '1', 10)
      const limit = parseInt(q.limit || '10', 10)
      const sortParam = q.sort || 'newest'

      if (!collection || !id) {
        throw new APIError('Missing collection or id query parameter', 400)
      }

      const collectionOptions = sanitized.collections[collection]
      if (!collectionOptions) {
        return Response.json({
          docs: [],
          page: 1,
          totalDocs: 0,
          totalPages: 0,
        })
      }

      const enabledFeatures = await getEnabledFeatures(collectionOptions, collection, req)

      let sort = '-createdAt'
      if (sortParam === 'oldest') {
        sort = 'createdAt'
      } else if (sortParam === 'highest') {
        sort = '-score'
      } else if (sortParam === 'lowest') {
        sort = 'score'
      }

      const where: any = {
        and: [{ targetCollection: { equals: collection } }, { targetDoc: { equals: id } }],
      }

      let targetDoc: any = null
      if (typeof collectionOptions.readReviews === 'function') {
        try {
          targetDoc = await req.payload.findByID({
            id,
            collection: collection as any,
            overrideAccess: true,
            req,
          })
        } catch {
          targetDoc = null
        }
      }

      if (type === 'reviews') {
        if (!enabledFeatures.has('reviews')) {
          return Response.json({
            docs: [],
            page: 1,
            totalDocs: 0,
            totalPages: 0,
          })
        }

        const readAccess = await resolveFeatureAccess({
          access: collectionOptions.readReviews,
          req,
          targetCollection: collection,
          targetDoc,
        })

        if (!readAccess.allowed) {
          const status = readAccess.reason === 'Authentication required' ? 401 : 403
          return Response.json({ error: readAccess.reason || 'Forbidden' }, { status })
        }

        if (sanitized.reviewModeration) {
          if (req.user) {
            where.and.push({
              or: [{ status: { equals: 'approved' } }, { user: { equals: req.user.id } }],
            })
          } else {
            where.and.push({ status: { equals: 'approved' } })
          }
        }

        const reviews = await req.payload.find({
          collection: sanitized.collectionSlugs.reviews as any,
          limit,
          overrideAccess: true,
          page,
          req,
          sort,
          where,
        })

        const isAdmin = await sanitized.isAdmin({ req })

        // Fetch replies if replies are enabled or user is admin
        if (enabledFeatures.has('replies') || isAdmin) {
          for (const review of reviews.docs as any[]) {
            const replies = await req.payload.find({
              collection: sanitized.collectionSlugs.replies as any,
              limit: 100,
              overrideAccess: true,
              req,
              sort: 'createdAt',
              where: {
                and: [
                  { review: { equals: review.id } },
                  ...(sanitized.reviewModeration
                    ? req.user
                      ? [
                          {
                            or: [
                              { status: { equals: 'approved' } },
                              { user: { equals: req.user.id } },
                            ],
                          },
                        ]
                      : [{ status: { equals: 'approved' } }]
                    : []),
                ],
              },
            })
            review.replies = replies.docs
          }
        } else {
          for (const review of reviews.docs as any[]) {
            review.replies = []
          }
        }

        return Response.json({
          docs: reviews.docs,
          page: reviews.page,
          totalDocs: reviews.totalDocs,
          totalPages: reviews.totalPages,
        })
      }

      throw new APIError('Invalid type parameter. Must be "reviews"', 400)
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
