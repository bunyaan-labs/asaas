import type { Payload } from 'payload'
import type { Badge, UserBadgeProgress, UserActivityLog } from './types'
import { toYmdLocal, toWeekLocal, getPeriodStartDate } from './utils/dates'
import type { ActivityKey } from './activityKeys'
export { activityKeys } from './activityKeys'

export interface RegisterEventInput {
  userId: string
  activityKey?: ActivityKey
  activityId?: string
  value: number
  metadata?: Record<string, any>
  payload?: Payload
}

export class GamificationEngine {
  private static async getPayload(passedPayload?: Payload) {
    if (passedPayload) return passedPayload
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    return await getPayload({ config })
  }

  /**
   * Sanitises a metadata object before persisting it in `user-activity-logs`.
   * Caps depth to 1 (no nested objects), limits keys to 10, keys to 64 chars,
   * and string values to 200 chars. Prevents bloated or deeply nested payloads
   * from flooding the database (issue #14).
   */
  private static sanitizeMetadata(meta: unknown): Record<string, string | number | boolean | null> {
    if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) return {}

    const result: Record<string, string | number | boolean | null> = {}
    let count = 0
    for (const [key, value] of Object.entries(meta as Record<string, unknown>)) {
      if (count++ >= 10) break
      if (typeof key !== 'string' || key.length > 64) continue
      if (typeof value === 'string') {
        result[key] = value.slice(0, 200)
      } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
        result[key] = value
      }
      // Objects, arrays, and undefined are dropped (depth = 1 only)
    }
    return result
  }

  /**
   * Returns the native MongoDB `Db` instance from Payload's database adapter, or `null`
   * when the adapter is not MongoDB. Used for aggregation queries that have no equivalent
   * in Payload's ORM API (sum, unique_count, top_rank).
   */
  private static getMongoDb(payload: Payload): any | null {
    try {
      return (payload.db as any)?.connection?.db ?? null
    } catch {
      return null
    }
  }

  /**
   * Resolves an optional target entity ID from a Badge (`targetItem` relationship or `targetId` string).
   */
  private static resolveBadgeTargetId(badge: Badge): string | null {
    const rawItem = (badge as any)?.targetItem
    if (rawItem) {
      const val = typeof rawItem === 'object' && 'value' in rawItem ? rawItem.value : rawItem
      const id = typeof val === 'object' && val !== null ? val.id : val
      if (id !== undefined && id !== null && String(id).trim() !== '') {
        return String(id).trim()
      }
    }
    const rawTargetId = (badge as any)?.targetId
    if (typeof rawTargetId === 'string' && rawTargetId.trim()) {
      return rawTargetId.trim()
    }
    return null
  }

  /**
   * Checks whether an activity log entry's metadata matches a badge's target entity ID.
   */
  private static matchesTargetId(log: any, targetId: string | null): boolean {
    if (!targetId) return true
    const meta = log?.metadata as Record<string, any> | null | undefined
    if (!meta) return false
    return (
      String(meta.targetId ?? '') === targetId ||
      String(meta.productId ?? '') === targetId ||
      String(meta.serviceId ?? '') === targetId
    )
  }

  /**
   * Builds a MongoDB $match stage that filters by activityKey + userId (via $expr to
   * safely compare string userId against a stored ObjectId), and optionally by startDate
   * and targetId.
   */
  private static buildUserMatchStage(
    userId: string,
    activityKey: string,
    startDate: Date | null,
    targetId?: string | null,
  ): Record<string, unknown> {
    const stage: Record<string, unknown> = {
      activityKey,
      $expr: { $eq: [{ $toString: '$user' }, userId] },
    }
    if (startDate) {
      stage.createdAt = { $gte: startDate }
    }
    if (targetId) {
      stage.$or = [
        { 'metadata.targetId': targetId },
        { 'metadata.productId': targetId },
        { 'metadata.serviceId': targetId },
      ]
    }
    return stage
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // registerEvent
  // ─────────────────────────────────────────────────────────────────────────────

  public static async registerEvent(input: RegisterEventInput): Promise<{
    success: boolean
    log?: UserActivityLog
    rulesEvaluated?: number
    error?: string
    newlyAchievedBadges?: Badge[]
    badgeProgress?: UserBadgeProgress[]
  }> {
    try {
      const payload = await this.getPayload(input.payload)
      let activityKey = input.activityKey

      if (!activityKey && input.activityId) {
        activityKey = input.activityId as ActivityKey
      }

      if (!activityKey) {
        return { success: false, error: 'A valid activityKey is required.' }
      }

      // 0. Check if gamification is globally enabled
      const settings = await payload.findGlobal({ slug: 'settings' })
      if ((settings as Record<string, any>)?.enableGamification === false) {
        return { success: false, error: 'Gamification is disabled.' }
      }

      // 1. Check if any enabled badges are configured for this activity
      const badgesRes = await payload.find({
        collection: 'badges',
        overrideAccess: true,
        where: {
          activity: { equals: activityKey },
          enabled: { equals: true },
        },
        depth: 2,
      })

      const badges = badgesRes.docs as unknown as Badge[]
      if (badges.length === 0) {
        return {
          success: false,
          error: `No enabled badges linked to activity "${activityKey}".`,
        }
      }

      // 2. Create an immutable activity log entry
      const log = (await payload.create({
        collection: 'user-activity-logs',
        overrideAccess: true,
        data: {
          user: input.userId,
          activityKey: activityKey as any,
          value: input.value,
          metadata: this.sanitizeMetadata(input.metadata),
        },
      })) as unknown as UserActivityLog

      // 3. Evaluate badge progress for each matching badge, passing the already-resolved
      //    payload instance to avoid re-importing it on every badge (fixes issue #17)
      const newlyAchievedBadges: Badge[] = []
      const badgeProgress: UserBadgeProgress[] = []
      const sanitizedMeta = log.metadata as Record<string, any> | null | undefined
      const eventHasTarget = Boolean(
        sanitizedMeta?.targetId || sanitizedMeta?.productId || sanitizedMeta?.serviceId,
      )
      for (const badge of badges) {
        try {
          const badgeTargetId = this.resolveBadgeTargetId(badge)
          if (badgeTargetId && eventHasTarget && !this.matchesTargetId(log, badgeTargetId)) {
            continue
          }
          const res = await this.updateProgress(input.userId, badge, payload)
          badgeProgress.push(res.progress)
          if (res.newlyAchieved) {
            newlyAchievedBadges.push(badge)
          }
        } catch (badgeErr) {
          console.error(
            `[Gamification] Error evaluating progress for badge "${badge.name}":`,
            badgeErr,
          )
        }
      }

      return {
        success: true,
        log,
        rulesEvaluated: badges.length,
        newlyAchievedBadges,
        badgeProgress,
      }
    } catch (err: any) {
      console.error('[Gamification] Error registering event:', err)
      return { success: false, error: err.message || 'Unknown error registering event.' }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // updateProgress
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Recomputes a user's progress toward a specific badge and persists it.
   *
   * @param passedPayload - Already-resolved Payload instance. When supplied, avoids
   *   a fresh `getPayload()` call per badge (critical when called from a loop).
   */
  public static async updateProgress(
    userId: string,
    badge: Badge,
    passedPayload?: Payload,
  ): Promise<{
    progress: UserBadgeProgress
    newlyAchieved: boolean
  }> {
    const payload = await this.getPayload(passedPayload)

    if (!badge?.id) {
      throw new Error(`Invalid Badge object.`)
    }

    const activityKey = badge.activity
    if (!activityKey) {
      throw new Error(`Badge "${badge.name}" does not have a valid associated Activity.`)
    }

    const startDate = getPeriodStartDate(badge.period)

    // Build the Payload where-clause (used directly for streak, as fallback for others)
    const whereClause: any = {
      user: { equals: userId },
      activityKey: { equals: activityKey },
    }
    if (startDate && badge.actionType !== 'streak') {
      whereClause.createdAt = { greater_than_equal: startDate.toISOString() }
    }

    // Native MongoDB Db instance — null when adapter is not MongoDB
    const mongoDb = this.getMongoDb(payload)
    const targetId = this.resolveBadgeTargetId(badge)

    let currentValue = 0

    // ── Aggregate current value ───────────────────────────────────────────────

    switch (badge.actionType) {
      // Issue #3 fix — count: use payload.count() instead of fetching all rows
      case 'count': {
        if (targetId) {
          if (mongoDb) {
            currentValue = await mongoDb
              .collection('user-activity-logs')
              .countDocuments(this.buildUserMatchStage(userId, activityKey, startDate, targetId))
          } else {
            const logsRes = await payload.find({
              collection: 'user-activity-logs',
              overrideAccess: true,
              where: whereClause,
              limit: 10000,
              select: { metadata: true } as any,
            })
            currentValue = (logsRes.docs as any[]).filter((l) =>
              this.matchesTargetId(l, targetId),
            ).length
          }
        } else {
          const result = await payload.count({
            collection: 'user-activity-logs',
            where: whereClause,
            overrideAccess: true,
          })
          currentValue = result.totalDocs
        }
        break
      }

      // Issue #3 fix — sum: aggregate at the DB level, no rows fetched
      case 'sum': {
        if (mongoDb) {
          const [result] = await mongoDb
            .collection('user-activity-logs')
            .aggregate([
              { $match: this.buildUserMatchStage(userId, activityKey, startDate, targetId) },
              { $group: { _id: null, total: { $sum: '$value' } } },
            ])
            .toArray()
          currentValue = result?.total ?? 0
        } else {
          // Fallback: fetch with field selection to minimise payload size
          const logsRes = await payload.find({
            collection: 'user-activity-logs',
            overrideAccess: true,
            where: whereClause,
            limit: 10000,
            select: (targetId ? { value: true, metadata: true } : { value: true }) as any,
          })
          currentValue = (logsRes.docs as any[])
            .filter((l) => this.matchesTargetId(l, targetId))
            .reduce((s: number, l: any) => s + (l.value ?? 0), 0)
        }
        break
      }

      // Issue #3 fix — unique_count: aggregate unique IDs at the DB level
      case 'unique_count': {
        if (mongoDb) {
          const [result] = await mongoDb
            .collection('user-activity-logs')
            .aggregate([
              { $match: this.buildUserMatchStage(userId, activityKey, startDate, targetId) },
              {
                // Pick the first available identifier from metadata fields
                $addFields: {
                  _uniqueId: {
                    $ifNull: [
                      '$metadata.url',
                      {
                        $ifNull: [
                          '$metadata.targetId',
                          {
                            $ifNull: [
                              '$metadata.id',
                              {
                                $ifNull: ['$metadata.campaignId', { $toString: '$_id' }],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                },
              },
              { $group: { _id: '$_uniqueId' } },
              { $count: 'total' },
            ])
            .toArray()
          currentValue = result?.total ?? 0
        } else {
          const logsRes = await payload.find({
            collection: 'user-activity-logs',
            overrideAccess: true,
            where: whereClause,
            limit: 10000,
          })
          const uniqueValues = new Set<string>()
          for (const item of (logsRes.docs as any[]).filter((l) =>
            this.matchesTargetId(l, targetId),
          )) {
            const meta = item.metadata as Record<string, any> | null | undefined
            const uid =
              meta?.url ??
              meta?.targetId ??
              meta?.id ??
              meta?.campaignId ??
              meta?.articleId ??
              item.id
            uniqueValues.add(String(uid))
          }
          currentValue = uniqueValues.size
        }
        break
      }

      // streak: needs the complete history — period sets granularity, not window.
      // Uses pagination: false (not limited to 10k) to fix issue #16.
      case 'streak': {
        const logsRes = await payload.find({
          collection: 'user-activity-logs',
          overrideAccess: true,
          where: { user: { equals: userId }, activityKey: { equals: activityKey } },
          pagination: false,
          sort: 'createdAt',
        })
        const logs = (logsRes.docs as unknown as UserActivityLog[]).filter((l) =>
          this.matchesTargetId(l, targetId),
        )

        if (logs.length === 0) {
          currentValue = 0
          break
        }

        const isWeekly = badge.period === 'weekly'
        const dates = new Set<string>()
        for (const log of logs) {
          if (log.createdAt) {
            dates.add(
              isWeekly ? toWeekLocal(new Date(log.createdAt)) : toYmdLocal(new Date(log.createdAt)),
            )
          }
        }

        let streak = 0
        const currentStr = isWeekly ? toWeekLocal(new Date()) : toYmdLocal(new Date())
        const prevDate = new Date()
        prevDate.setDate(prevDate.getDate() - (isWeekly ? 7 : 1))
        const prevStr = isWeekly ? toWeekLocal(prevDate) : toYmdLocal(prevDate)

        let checkDate = dates.has(currentStr) ? new Date() : dates.has(prevStr) ? prevDate : null

        if (checkDate) {
          while (true) {
            const dateStr = isWeekly ? toWeekLocal(checkDate) : toYmdLocal(checkDate)
            if (dates.has(dateStr)) {
              streak++
              checkDate.setDate(checkDate.getDate() - (isWeekly ? 7 : 1))
            } else {
              break
            }
          }
        }
        currentValue = streak
        break
      }

      // Issue #2 fix — top_rank: aggregate and sort at the DB level, no 100k fetch
      case 'top_rank': {
        if (mongoDb) {
          const rankMatchStage: Record<string, unknown> = { activityKey }
          if (startDate) rankMatchStage.createdAt = { $gte: startDate }
          if (targetId) {
            rankMatchStage.$or = [
              { 'metadata.targetId': targetId },
              { 'metadata.productId': targetId },
              { 'metadata.serviceId': targetId },
            ]
          }

          const result: Array<{ _id: string; total: number }> = await mongoDb
            .collection('user-activity-logs')
            .aggregate([
              { $match: rankMatchStage },
              // Convert ObjectId → string so the findIndex comparison below works
              { $group: { _id: { $toString: '$user' }, total: { $sum: '$value' } } },
              { $sort: { total: -1 } },
            ])
            .toArray()

          const rank = result.findIndex((r) => r._id === userId) + 1
          currentValue = rank > 0 ? rank : result.length + 1
        } else {
          // Fallback: in-memory rank (original approach)
          const rankClause: any = { activityKey: { equals: activityKey } }
          if (startDate) {
            rankClause.createdAt = { greater_than_equal: startDate.toISOString() }
          }
          const allLogsRes = await payload.find({
            collection: 'user-activity-logs',
            overrideAccess: true,
            where: rankClause,
            limit: 100000,
          })
          const userTotals: Record<string, number> = {}
          for (const log of (allLogsRes.docs as UserActivityLog[]).filter((l) =>
            this.matchesTargetId(l, targetId),
          )) {
            const logUserId = typeof log.user === 'object' ? (log.user as any).id : log.user
            if (logUserId) {
              userTotals[logUserId] = (userTotals[logUserId] || 0) + (log.value || 0)
            }
          }
          const sortedUsers = Object.entries(userTotals)
            .map(([id, total]) => ({ id, total }))
            .sort((a, b) => b.total - a.total)
          const rankIndex = sortedUsers.findIndex((u) => u.id === userId)
          currentValue = rankIndex !== -1 ? rankIndex + 1 : sortedUsers.length + 1
        }
        break
      }
    }

    // ── Evaluate operator ─────────────────────────────────────────────────────

    let achieved = false
    const { targetValue, operator } = badge

    switch (operator) {
      case 'greater_than':
        achieved = currentValue > targetValue
        break
      case 'less_than':
        achieved = currentValue < targetValue
        break
      case 'greater_than_equal':
        achieved = currentValue >= targetValue
        break
      case 'less_than_or_equal':
        achieved = currentValue <= targetValue
        break
      case 'equal':
        achieved = currentValue === targetValue
        break
      case 'not_equal':
        achieved = currentValue !== targetValue
        break
    }

    // ── Progress percentage ───────────────────────────────────────────────────

    let progressPercentage = 0
    if (achieved) {
      progressPercentage = 100
    } else if (badge.actionType === 'top_rank') {
      progressPercentage =
        currentValue > 0 ? Math.min(99, Math.round((targetValue / currentValue) * 100)) : 0
    } else {
      progressPercentage =
        targetValue > 0 ? Math.min(99, Math.round((currentValue / targetValue) * 100)) : 0
    }

    // ── Upsert progress record (issue #8) ─────────────────────────────────────
    //
    // `achieved` and `achievedAt` are protected against concurrent overwrites:
    // - `achieved` is monotonic — once true it stays true regardless of which
    //   concurrent write lands last (via `currentDoc.achieved || achieved`).
    // - `achievedAt` is set only once: if `currentDoc.achievedAt` is already
    //   populated we never overwrite it, even if `newlyAchieved` is true in this
    //   request (another concurrent request beat us to it).
    //
    // `currentValue` can still be slightly stale under extreme concurrency, but
    // the aggregation-based queries (sum, count, unique_count, top_rank) are now
    // read from the DB at the moment of the call, so the race window is very small.

    const existingProgress = await payload.find({
      collection: 'user-badge-progress',
      overrideAccess: true,
      where: {
        user: { equals: userId },
        badge: { equals: badge.id },
      },
      limit: 1,
    })

    if (existingProgress.docs.length > 0) {
      const currentDoc = existingProgress.docs[0] as UserBadgeProgress
      const newlyAchieved = !currentDoc.achieved && achieved

      const progress = await payload.update({
        collection: 'user-badge-progress',
        overrideAccess: true,
        id: currentDoc.id,
        data: {
          currentValue,
          targetValue,
          progressPercentage,
          // Monotonic: once achieved, never revert
          achieved: currentDoc.achieved || achieved,
          activityKey: (activityKey as any) || undefined,
          // Idempotent: use existing achievedAt if already set
          achievedAt: currentDoc.achievedAt
            ? currentDoc.achievedAt
            : newlyAchieved
              ? new Date().toISOString()
              : undefined,
        },
      })
      return { progress: progress as unknown as UserBadgeProgress, newlyAchieved }
    } else {
      const progress = await payload.create({
        collection: 'user-badge-progress',
        overrideAccess: true,
        data: {
          user: userId,
          badge: badge.id,
          activityKey: (activityKey as any) || undefined,
          currentValue,
          targetValue,
          progressPercentage,
          achieved,
          achievedAt: achieved ? new Date().toISOString() : undefined,
        },
      })
      return { progress: progress as unknown as UserBadgeProgress, newlyAchieved: achieved }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // evaluateRules
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Re-evaluates all active badges for a specific user.
   * Resolves Payload once and threads the instance through every updateProgress
   * call to avoid a fresh `getPayload()` import per badge (fixes issue #17).
   */
  public static async evaluateRules(userId: string): Promise<{
    evaluated: number
    updated: number
  }> {
    const payload = await this.getPayload()
    const badgesRes = await payload.find({
      collection: 'badges',
      overrideAccess: true,
      where: {
        enabled: { equals: true },
      },
      depth: 2,
      pagination: false,
    })

    let updatedCount = 0
    for (const badge of badgesRes.docs as Badge[]) {
      try {
        await this.updateProgress(userId, badge, payload) // pass payload (issue #17)
        updatedCount++
      } catch (err) {
        console.error(
          `[Gamification] Error evaluating badge "${badge.name}" for user "${userId}":`,
          err,
        )
      }
    }

    return { evaluated: badgesRes.docs.length, updated: updatedCount }
  }
}
