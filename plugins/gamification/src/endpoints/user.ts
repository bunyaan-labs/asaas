import type { Endpoint, PayloadRequest } from 'payload'
import { getRoleChecksFromPayload } from '../utils/config'

/**
 * GET /api/gamification/user/:userId
 *
 * Retrieves gamification achievements, badge progress, and activity stats for a user.
 */
export const gamificationUserEndpoint: Endpoint = {
  path: '/gamification/user/:userId',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      const url = new URL(req.url || '', 'http://localhost')
      const pathParts = url.pathname.split('/').filter(Boolean)
      const userId = (req.routeParams?.userId as string) || pathParts[pathParts.length - 1]

      if (!userId || userId === 'user') {
        return Response.json(
          { success: false, error: 'Missing userId parameter.' },
          { status: 400 },
        )
      }

      const user = req.user
      if (!user?.id) {
        return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 })
      }

      // Issue #5 fix: use request-safe role checks instead of module-level getRoleChecks()
      const { isAdmin } = getRoleChecksFromPayload(req.payload)
      if (!isAdmin(user) && user.id !== userId) {
        return Response.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      // Fetch badge progress. depth: 2 is sufficient (badge → uploadedIcon → no deeper
      // relationships exist). The original depth: 5 was wasteful (issue #24).
      const progressRes = await req.payload.find({
        collection: 'user-badge-progress',
        where: {
          user: { equals: userId },
        },
        depth: 2,
        overrideAccess: true,
      })

      // Exclude progress for disabled badges
      const activeProgress = progressRes.docs.filter((p: any) => {
        const badge = typeof p.badge === 'object' ? p.badge : null
        return badge?.enabled !== false
      })

      const achievedBadges = activeProgress.filter((p: any) => p.achieved)

      // Issue #22 fix: compute activityStats via DB aggregation instead of loading
      // all activity logs into memory (pagination: false was unbounded).
      const activityStats: Record<string, { count: number; sum: number }> = {}

      const mongoDb: any = (req.payload.db as any)?.connection?.db ?? null

      if (mongoDb) {
        // Single aggregation query — no rows transferred to Node.js
        const result: Array<{ _id: string; count: number; sum: number }> = await mongoDb
          .collection('user-activity-logs')
          .aggregate([
            { $match: { $expr: { $eq: [{ $toString: '$user' }, userId] } } },
            {
              $group: {
                _id: '$activityKey',
                count: { $sum: 1 },
                sum: { $sum: '$value' },
              },
            },
          ])
          .toArray()

        for (const r of result) {
          activityStats[r._id] = { count: r.count, sum: r.sum }
        }
      } else {
        // Fallback: bounded fetch (5 000 logs max) for non-MongoDB adapters
        const logsRes = await req.payload.find({
          collection: 'user-activity-logs',
          where: { user: { equals: userId } },
          limit: 5000,
          overrideAccess: true,
        })
        for (const log of logsRes.docs) {
          const key = String(log.activityKey)
          if (!activityStats[key]) activityStats[key] = { count: 0, sum: 0 }
          activityStats[key].count++
          activityStats[key].sum += (log.value as number) || 0
        }
      }

      return Response.json(
        {
          success: true,
          userId,
          badges: achievedBadges,
          progress: activeProgress,
          activityStats,
        },
        {
          headers: {
            'Cache-Control': 'private, no-store',
          },
        },
      )
    } catch (err: any) {
      req.payload.logger?.error?.('[API Gamification User] Unexpected error:', err)
      return Response.json(
        { success: false, error: err.message || 'Internal server error.' },
        { status: 500 },
      )
    }
  },
}
