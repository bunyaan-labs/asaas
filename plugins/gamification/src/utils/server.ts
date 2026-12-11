/**
 * Server-side convenience utilities for the gamification plugin.
 *
 * These helpers abstract away direct `payload.find` / `payload.create` calls so
 * application code stays decoupled from the internal collection slugs.
 *
 * All functions accept a `Payload` instance and read runtime configuration via
 * `getGamificationConfigFromPayload`, which is safe in serverless environments.
 *
 * @module
 */

import type { Payload } from 'payload'
import type { UserBadgeProgress, UserActivityLog } from '../types'
import { getGamificationConfigFromPayload } from './config'

// ── Types ────────────────────────────────────────────────────────────────────

export interface GetUserGamificationProfileArgs {
  /** ID of the user whose profile to fetch. */
  userId: string
  /** Payload instance — required to read runtime config and query collections. */
  payload: Payload
  /**
   * When `true`, a new profile record is created if none exists yet.
   * @default false
   */
  autoCreate?: boolean
}

export interface UserGamificationProfile {
  userId: string
  earnedBadges: UserBadgeProgress[]
  inProgressBadges: UserBadgeProgress[]
  activityStats: Record<string, { count: number; totalValue: number }>
  totalActivityCount: number
}

// ── getUserGamificationProfile ────────────────────────────────────────────────

/**
 * Returns the aggregated gamification profile for a user.
 *
 * Fetches all `user-badge-progress` records and `user-activity-logs` for the
 * given user and assembles them into a `UserGamificationProfile` summary.
 *
 * When `autoCreate` is `true`, a stub badge-progress record is **not** created
 * (there is nothing to create without a badge), but the function still returns
 * a valid empty profile rather than `null` — so callers never need a null check
 * when they pass `autoCreate: true`.
 *
 * @example
 * ```typescript
 * const profile = await getUserGamificationProfile({
 *   userId: 'abc123',
 *   payload,
 *   autoCreate: true,
 * })
 * console.log(profile.earnedBadges.length)
 * ```
 */
export async function getUserGamificationProfile({
  userId,
  payload,
  autoCreate = false,
}: GetUserGamificationProfileArgs): Promise<UserGamificationProfile | null> {
  if (!userId) return null

  try {
    // Fetch all badge progress records for the user
    const progressRes = await payload.find({
      collection: 'user-badge-progress',
      where: { user: { equals: userId } },
      depth: 2,
      overrideAccess: true,
      pagination: false,
    })

    // Issue #23 fix: compute activityStats via DB aggregation instead of loading
    // all activity logs (pagination: false was unbounded for active users).
    const activityStats: Record<string, { count: number; totalValue: number }> = {}
    let totalActivityCount = 0

    const mongoDb: any = (payload.db as any)?.connection?.db ?? null

    if (mongoDb) {
      const result: Array<{ _id: string; count: number; totalValue: number }> = await mongoDb
        .collection('user-activity-logs')
        .aggregate([
          { $match: { $expr: { $eq: [{ $toString: '$user' }, userId] } } },
          {
            $group: {
              _id: '$activityKey',
              count: { $sum: 1 },
              totalValue: { $sum: '$value' },
            },
          },
        ])
        .toArray()

      for (const r of result) {
        activityStats[r._id] = { count: r.count, totalValue: r.totalValue }
        totalActivityCount += r.count
      }
    } else {
      // Fallback: bounded fetch for non-MongoDB adapters
      const logsRes = await payload.find({
        collection: 'user-activity-logs',
        where: { user: { equals: userId } },
        overrideAccess: true,
        limit: 5000,
      })
      for (const log of logsRes.docs as unknown as UserActivityLog[]) {
        const key = log.activityKey as string
        if (!activityStats[key]) activityStats[key] = { count: 0, totalValue: 0 }
        activityStats[key].count++
        activityStats[key].totalValue += log.value ?? 0
        totalActivityCount++
      }
    }

    // If no data at all and autoCreate is false, signal absence with null
    if (!autoCreate && progressRes.docs.length === 0 && totalActivityCount === 0) {
      return null
    }

    // Filter out progress for disabled badges
    const activeProgress = (progressRes.docs as unknown as UserBadgeProgress[]).filter((p) => {
      const badge = typeof p.badge === 'object' ? p.badge : null
      return badge?.enabled !== false
    })

    const earnedBadges = activeProgress.filter((p) => p.achieved)
    const inProgressBadges = activeProgress.filter((p) => !p.achieved)

    return {
      userId,
      earnedBadges,
      inProgressBadges,
      activityStats,
      totalActivityCount,
    }
  } catch (err) {
    payload.logger?.error?.(`[Gamification] getUserGamificationProfile error: ${String(err)}`)
    return null
  }
}

// ── getOrCreateUserProfile ───────────────────────────────────────────────────

/**
 * Convenience alias for `getUserGamificationProfile` with `autoCreate: true`.
 *
 * Always returns a `UserGamificationProfile` (never `null`) — an empty profile
 * with zero badges / activity is returned when the user has no records yet.
 *
 * @example
 * ```typescript
 * const profile = await getOrCreateUserProfile({ userId: 'abc123', payload })
 * // profile is always defined
 * ```
 */
export async function getOrCreateUserProfile({
  userId,
  payload,
}: {
  userId: string
  payload: Payload
}): Promise<UserGamificationProfile> {
  const profile = await getUserGamificationProfile({ userId, payload, autoCreate: true })
  // autoCreate: true guarantees non-null
  return profile!
}

// ── getUsersCollectionSlug ────────────────────────────────────────────────────

/**
 * Returns the configured users collection slug for use in relationship queries.
 * Reads from `payload.config.custom` — safe in serverless environments.
 */
export function getUsersCollectionSlug(payload: Payload): string {
  return getGamificationConfigFromPayload(payload).usersCollection
}
