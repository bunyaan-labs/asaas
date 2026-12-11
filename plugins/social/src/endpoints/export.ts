import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'

import type { SanitizedSocialConfig } from '../types'

/**
 * GET /api/social/export
 *
 * Returns all social data authored by the currently authenticated user,
 * satisfying the GDPR right to data portability (Article 20).
 *
 * Query params:
 *   (none — always exports for the authenticated user)
 *
 * Response:
 * ```json
 * {
 *   "exportedAt": "ISO 8601 timestamp",
 *   "userId": "...",
 *   "data": {
 *     "likes":       [...],
 *     "dislikes":    [...],
 *     "favourites":  [...],
 *     "reviews":     [...],
 *     "replies":     [...],
 *     "shares":      [...]
 *   }
 * }
 * ```
 *
 * Authentication required. The endpoint only exports data for the authenticated
 * user — admins cannot export on behalf of another user via this endpoint.
 */
export const createExportEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const userId = req.user?.id
      if (!userId) {
        throw new APIError('Authentication required', 401)
      }

      const userWhere = { user: { equals: userId } }

      // Fetch all interaction types in parallel
      const [likes, dislikes, favourites, reviews, replies, shares] = await Promise.all([
        req.payload
          .find({
            collection: sanitized.collectionSlugs.likes as any,
            overrideAccess: true,
            depth: 0,
            limit: 0,
            req,
            where: userWhere,
          })
          .then((r) => r.docs),

        sanitized.dislikesEnabled
          ? req.payload
              .find({
                collection: sanitized.collectionSlugs.dislikes as any,
                overrideAccess: true,
                depth: 0,
                limit: 0,
                req,
                where: userWhere,
              })
              .then((r) => r.docs)
          : Promise.resolve([]),

        req.payload
          .find({
            collection: sanitized.collectionSlugs.favourites as any,
            overrideAccess: true,
            depth: 0,
            limit: 0,
            req,
            where: userWhere,
          })
          .then((r) => r.docs),

        req.payload
          .find({
            collection: sanitized.collectionSlugs.reviews as any,
            overrideAccess: true,
            depth: 0,
            limit: 0,
            req,
            where: userWhere,
          })
          .then((r) => r.docs),

        sanitized.repliesEnabled
          ? req.payload
              .find({
                collection: sanitized.collectionSlugs.replies as any,
                overrideAccess: true,
                depth: 0,
                limit: 0,
                req,
                where: userWhere,
              })
              .then((r) => r.docs)
          : Promise.resolve([]),

        sanitized.sharesEnabled
          ? req.payload
              .find({
                collection: sanitized.collectionSlugs.shares as any,
                overrideAccess: true,
                depth: 0,
                limit: 0,
                req,
                where: userWhere,
              })
              .then((r) => r.docs)
          : Promise.resolve([]),
      ])

      return Response.json({
        exportedAt: new Date().toISOString(),
        userId,
        data: {
          likes,
          dislikes,
          favourites,
          reviews,
          replies,
          shares,
        },
      })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
