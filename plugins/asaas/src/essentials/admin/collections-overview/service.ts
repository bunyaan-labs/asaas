import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { subtractDays } from '@/core'
import type { CollectionStats, CollectionsStatsResponse } from './types'

type Args = {
  payload: Payload
  now?: Date
}

const SYSTEM_COLLECTIONS = new Set([
  'deletion-logs',
  'payload-preferences',
  'payload-migrations',
  'payload-locked-documents',
])

export const getCollectionsActivityStats = async ({
  payload,
  now = new Date(),
}: Args): Promise<Record<string, CollectionStats>> => {
  const cutoff24h = subtractDays(now, 1)
  const cutoff7d = subtractDays(now, 7)
  const cutoff30d = subtractDays(now, 30)

  // Dynamically include all non-system, non-hidden collections, plus upload collections even if hidden
  const collections = payload.config.collections.filter(
    (col) =>
      !SYSTEM_COLLECTIONS.has(col.slug) &&
      (col.admin?.hidden !== true || Boolean(col.upload)),
  )

  const statsMap: Record<string, CollectionStats> = {}

  // 1. Fetch deletion counts grouped by collectionSlug across all collections
  const deletionsMap: Record<
    string,
    { deleted24h: number; deleted7d: number; deleted30d: number }
  > = {}

  try {
    const deletionModel =
      (payload.db as any)?.collections?.['deletion-logs'] ||
      (payload.db as any)?.models?.['deletion-logs']

    if (deletionModel && typeof deletionModel.aggregate === 'function') {
      const results = await deletionModel.aggregate([
        {
          $match: {
            deletedAt: { $gte: cutoff30d },
          },
        },
        {
          $group: {
            _id: '$collectionSlug',
            deleted24h: {
              $sum: {
                $cond: [{ $gte: ['$deletedAt', cutoff24h] }, 1, 0],
              },
            },
            deleted7d: {
              $sum: {
                $cond: [{ $gte: ['$deletedAt', cutoff7d] }, 1, 0],
              },
            },
            deleted30d: { $sum: 1 },
          },
        },
      ])

      for (const r of results) {
        if (r._id) {
          deletionsMap[r._id] = {
            deleted24h: Number(r.deleted24h) || 0,
            deleted7d: Number(r.deleted7d) || 0,
            deleted30d: Number(r.deleted30d) || 0,
          }
        }
      }
    } else {
      // Fallback query via payload API
      const [del24, del7, del30] = await Promise.all([
        payload.find({
          collection: 'deletion-logs' as any,
          where: { deletedAt: { greater_than_equal: cutoff24h.toISOString() } },
          limit: 10000,
          select: { collectionSlug: true },
          overrideAccess: true,
        }),
        payload.find({
          collection: 'deletion-logs' as any,
          where: { deletedAt: { greater_than_equal: cutoff7d.toISOString() } },
          limit: 10000,
          select: { collectionSlug: true },
          overrideAccess: true,
        }),
        payload.find({
          collection: 'deletion-logs' as any,
          where: { deletedAt: { greater_than_equal: cutoff30d.toISOString() } },
          limit: 10000,
          select: { collectionSlug: true },
          overrideAccess: true,
        }),
      ])

      for (const doc of del30.docs as Array<{ collectionSlug?: string }>) {
        if (!doc.collectionSlug) continue
        if (!deletionsMap[doc.collectionSlug]) {
          deletionsMap[doc.collectionSlug] = { deleted24h: 0, deleted7d: 0, deleted30d: 0 }
        }
        deletionsMap[doc.collectionSlug].deleted30d++
      }
      for (const doc of del7.docs as Array<{ collectionSlug?: string }>) {
        if (!doc.collectionSlug) continue
        if (!deletionsMap[doc.collectionSlug]) {
          deletionsMap[doc.collectionSlug] = { deleted24h: 0, deleted7d: 0, deleted30d: 0 }
        }
        deletionsMap[doc.collectionSlug].deleted7d++
      }
      for (const doc of del24.docs as Array<{ collectionSlug?: string }>) {
        if (!doc.collectionSlug) continue
        if (!deletionsMap[doc.collectionSlug]) {
          deletionsMap[doc.collectionSlug] = { deleted24h: 0, deleted7d: 0, deleted30d: 0 }
        }
        deletionsMap[doc.collectionSlug].deleted24h++
      }
    }
  } catch (err) {
    payload.logger.warn(`Failed to aggregate deletion logs: ${err}`)
  }

  // 2. Compute added and updated stats for each collection in parallel
  await Promise.all(
    collections.map(async (col) => {
      const slug = col.slug
      const del = deletionsMap[slug] || { deleted24h: 0, deleted7d: 0, deleted30d: 0 }
      const hasTimestamps = col.timestamps !== false

      // If collection explicitly disables timestamps, only count total documents
      if (!hasTimestamps) {
        try {
          const totalRes = await payload
            .count({ collection: slug as any })
            .catch(() => ({ totalDocs: 0 }))
          statsMap[slug] = {
            total: totalRes.totalDocs,
            last24Hours: { added: 0, updated: 0, deleted: del.deleted24h },
            lastWeek: { added: 0, updated: 0, deleted: del.deleted7d },
            lastMonth: { added: 0, updated: 0, deleted: del.deleted30d },
          }
        } catch {
          statsMap[slug] = {
            total: 0,
            last24Hours: { added: 0, updated: 0, deleted: del.deleted24h },
            lastWeek: { added: 0, updated: 0, deleted: del.deleted7d },
            lastMonth: { added: 0, updated: 0, deleted: del.deleted30d },
          }
        }
        return
      }

      // High-speed MongoDB aggregation facet
      try {
        const rawModel =
          (payload.db as any)?.collections?.[slug] || (payload.db as any)?.models?.[slug]

        if (rawModel && typeof rawModel.aggregate === 'function') {
          const [res] = await rawModel.aggregate([
            {
              $facet: {
                total: [{ $count: 'count' }],
                added24h: [
                  {
                    $match: {
                      createdAt: { $gte: cutoff24h },
                    },
                  },
                  { $count: 'count' },
                ],
                added7d: [
                  {
                    $match: {
                      createdAt: { $gte: cutoff7d },
                    },
                  },
                  { $count: 'count' },
                ],
                added30d: [
                  {
                    $match: {
                      createdAt: { $gte: cutoff30d },
                    },
                  },
                  { $count: 'count' },
                ],
                updated24h: [
                  {
                    $match: {
                      updatedAt: { $gte: cutoff24h },
                      $expr: { $gt: ['$updatedAt', '$createdAt'] },
                    },
                  },
                  { $count: 'count' },
                ],
                updated7d: [
                  {
                    $match: {
                      updatedAt: { $gte: cutoff7d },
                      $expr: { $gt: ['$updatedAt', '$createdAt'] },
                    },
                  },
                  { $count: 'count' },
                ],
                updated30d: [
                  {
                    $match: {
                      updatedAt: { $gte: cutoff30d },
                      $expr: { $gt: ['$updatedAt', '$createdAt'] },
                    },
                  },
                  { $count: 'count' },
                ],
              },
            },
          ])

          const total = Number(res?.total?.[0]?.count) || 0
          const added24 = Number(res?.added24h?.[0]?.count) || 0
          const added7 = Number(res?.added7d?.[0]?.count) || 0
          const added30 = Number(res?.added30d?.[0]?.count) || 0
          const updated24 = Number(res?.updated24h?.[0]?.count) || 0
          const updated7 = Number(res?.updated7d?.[0]?.count) || 0
          const updated30 = Number(res?.updated30d?.[0]?.count) || 0

          statsMap[slug] = {
            total,
            last24Hours: { added: added24, updated: updated24, deleted: del.deleted24h },
            lastWeek: { added: added7, updated: updated7, deleted: del.deleted7d },
            lastMonth: { added: added30, updated: updated30, deleted: del.deleted30d },
          }
          return
        }
      } catch {
        // Fall back to Payload API
      }

      // Fallback via payload.count
      try {
        const [
          totalRes,
          added24Res,
          added7Res,
          added30Res,
          updated24Res,
          updated7Res,
          updated30Res,
        ] = await Promise.all([
          payload.count({ collection: slug as any }).catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: { createdAt: { greater_than_equal: cutoff24h.toISOString() } },
            })
            .catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: { createdAt: { greater_than_equal: cutoff7d.toISOString() } },
            })
            .catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: { createdAt: { greater_than_equal: cutoff30d.toISOString() } },
            })
            .catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: {
                updatedAt: { greater_than_equal: cutoff24h.toISOString() },
                createdAt: { less_than: cutoff24h.toISOString() },
              },
            })
            .catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: {
                updatedAt: { greater_than_equal: cutoff7d.toISOString() },
                createdAt: { less_than: cutoff7d.toISOString() },
              },
            })
            .catch(() => ({ totalDocs: 0 })),
          payload
            .count({
              collection: slug as any,
              where: {
                updatedAt: { greater_than_equal: cutoff30d.toISOString() },
                createdAt: { less_than: cutoff30d.toISOString() },
              },
            })
            .catch(() => ({ totalDocs: 0 })),
        ])

        statsMap[slug] = {
          total: totalRes.totalDocs,
          last24Hours: {
            added: added24Res.totalDocs,
            updated: updated24Res.totalDocs,
            deleted: del.deleted24h,
          },
          lastWeek: {
            added: added7Res.totalDocs,
            updated: updated7Res.totalDocs,
            deleted: del.deleted7d,
          },
          lastMonth: {
            added: added30Res.totalDocs,
            updated: updated30Res.totalDocs,
            deleted: del.deleted30d,
          },
        }
      } catch (e) {
        payload.logger.error(`Error calculating stats for collection ${slug}: ${e}`)
        statsMap[slug] = {
          total: 0,
          last24Hours: { added: 0, updated: 0, deleted: 0 },
          lastWeek: { added: 0, updated: 0, deleted: 0 },
          lastMonth: { added: 0, updated: 0, deleted: 0 },
        }
      }
    }),
  )

  // 3. Aggregate all upload collections into 'media-hub' entity
  const uploadSlugs = new Set(
    payload.config.collections
      .filter((col) => Boolean(col.upload) && !SYSTEM_COLLECTIONS.has(col.slug))
      .map((col) => col.slug),
  )

  const mediaHubStats: CollectionStats = {
    total: 0,
    last24Hours: { added: 0, updated: 0, deleted: 0 },
    lastWeek: { added: 0, updated: 0, deleted: 0 },
    lastMonth: { added: 0, updated: 0, deleted: 0 },
  }

  for (const slug of uploadSlugs) {
    const s = statsMap[slug]
    if (s) {
      mediaHubStats.total += s.total || 0
      mediaHubStats.last24Hours.added += s.last24Hours.added || 0
      mediaHubStats.last24Hours.updated += s.last24Hours.updated || 0
      mediaHubStats.last24Hours.deleted += s.last24Hours.deleted || 0
      mediaHubStats.lastWeek.added += s.lastWeek.added || 0
      mediaHubStats.lastWeek.updated += s.lastWeek.updated || 0
      mediaHubStats.lastWeek.deleted += s.lastWeek.deleted || 0
      mediaHubStats.lastMonth.added += s.lastMonth.added || 0
      mediaHubStats.lastMonth.updated += s.lastMonth.updated || 0
      mediaHubStats.lastMonth.deleted += s.lastMonth.deleted || 0
    }
  }

  statsMap['media-hub'] = mediaHubStats

  // Remove individual upload collections (which have group: false or hidden: true) so they don't double count in widget summary
  for (const slug of uploadSlugs) {
    const colConfig = payload.config.collections.find((c) => c.slug === slug)
    if (colConfig?.admin?.group === false || colConfig?.admin?.hidden === true) {
      delete statsMap[slug]
    }
  }

  return statsMap
}

export const collectionStatsEndpoint: Endpoint = {
  path: '/analytics/collection-stats',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const { payload } = req
    const user = (req as unknown as { user?: unknown }).user

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!adminOrEditor({ req })) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const stats = await getCollectionsActivityStats({ payload })
    const response: CollectionsStatsResponse = {
      stats,
      timestamp: new Date().toISOString(),
    }

    return new Response(JSON.stringify(response), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    })
  },
}
