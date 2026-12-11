'use server'

import { GamificationEngine } from '../GamificationEngine'
import type { ActivityKey } from '../activityKeys'
import type { BadgeProgressInfo, RegisterActivityResult } from './types'

function serializeRegisterResult(
  registerRes: Awaited<ReturnType<typeof GamificationEngine.registerEvent>>,
): RegisterActivityResult {
  if (!registerRes.success) {
    return { success: false, error: registerRes.error }
  }

  if (!registerRes.badgeProgress?.length) {
    console.warn(
      `[Gamification] Activity logged but no User Badge Progress records were updated. Ensure an enabled badge exists for this activity.`,
    )
  }

  const badgeProgress: BadgeProgressInfo[] | undefined = registerRes.badgeProgress?.map(
    (progress) => ({
      id: progress.id,
      badgeId: typeof progress.badge === 'object' ? progress.badge.id : String(progress.badge),
      currentValue: progress.currentValue,
      targetValue: progress.targetValue,
      progressPercentage: progress.progressPercentage,
      achieved: progress.achieved,
    }),
  )

  const newlyAchievedBadges = registerRes.newlyAchievedBadges?.map((badge) => ({
    id: badge.id,
    name: badge.name,
    levelName: badge.levelName || undefined,
  }))

  return {
    success: true,
    rulesEvaluated: registerRes.rulesEvaluated,
    newlyAchievedBadges,
    badgeProgress,
  }
}

/**
 * Generic server action to register a gamification activity.
 * Activity-specific verification belongs in feature-specific server actions (e.g. shareContent.action.ts).
 */
export async function registerGamificationActivityAction({
  activity,
  metadata = {},
  value = 1,
}: {
  activity: string
  metadata?: Record<string, any>
  value?: number
}): Promise<RegisterActivityResult> {
  try {
    const { headers: getHeaders } = await import('next/headers')
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await getHeaders() })

    if (!user?.id) {
      return { success: false, error: 'User is not authenticated' }
    }

    if (!activity || typeof activity !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(activity)) {
      return { success: false, error: 'Invalid activity format' }
    }

    // Clamp value to safe bounds (1 - 100 points per single event)
    const safeValue = Math.min(100, Math.max(1, Math.floor(Number(value) || 1)))

    const registerRes = await GamificationEngine.registerEvent({
      userId: String(user.id),
      activityKey: activity as ActivityKey,
      value: safeValue,
      metadata,
      payload,
    })

    return serializeRegisterResult(registerRes)
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error during activity registration',
    }
  }
}
