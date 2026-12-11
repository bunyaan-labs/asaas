'use server'

import { registerGamificationActivityAction } from './registerActivity.action'
import type { RegisterActivityResult } from './types'
import { startOfUTCDay } from '../utils/dates'

/**
 * daily_login server action: verifies the user hasn't already been credited for
 * logging in today (UTC day), then registers the activity.
 *
 * Called by useDailyLoginListener, mounted in UserAccount (the post-login redirect target).
 */
export async function handleDailyLoginActivityAction(): Promise<RegisterActivityResult> {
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

    const settings = await payload.findGlobal({ slug: 'settings' })
    if ((settings as Record<string, any>)?.enableGamification === false) {
      return { success: false, error: 'Gamification is disabled.' }
    }

    const dayStart = startOfUTCDay(new Date()).toISOString()

    const existingLogs = await payload.find({
      collection: 'user-activity-logs',
      where: {
        user: { equals: user.id },
        activityKey: { equals: 'daily_login' },
        createdAt: { greater_than_equal: dayStart },
      },
      limit: 1,
      overrideAccess: true,
    })

    if (existingLogs.docs.length > 0) {
      return { success: false, error: 'Daily login already recorded today' }
    }

    return registerGamificationActivityAction({
      activity: 'daily_login',
      metadata: { date: dayStart },
      value: 1,
    })
  } catch (error) {
    console.error('[Gamification] Daily login handler error:', error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Unknown error during daily login verification',
    }
  }
}
