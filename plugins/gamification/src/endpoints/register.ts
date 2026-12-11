import type { Endpoint, PayloadRequest } from 'payload'
import { GamificationEngine } from '../GamificationEngine'
import { getRoleChecksFromPayload } from '../utils/config'
import { rateLimit } from '../utils/rateLimit'

/**
 * POST /api/gamification/register
 *
 * Registers a gamification activity event for the authenticated user.
 */
export const gamificationRegisterEndpoint: Endpoint = {
  path: '/gamification/register',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      const user = req.user
      if (!user) {
        return Response.json(
          { success: false, error: 'Unauthorized: Authentication required.' },
          { status: 401 },
        )
      }

      // Rate limiting: 30 events per user per minute (per server instance)
      const ip =
        req.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ??
        req.headers?.get('x-real-ip') ??
        'unknown'
      const { allowed, retryAfter } = rateLimit(`${user.id}:${ip}`, 'gamification-register', {
        maxRequests: 30,
        windowMs: 60_000,
      })
      if (!allowed) {
        return Response.json(
          { success: false, error: `Rate limit exceeded. Retry in ${retryAfter}s.` },
          { status: 429 },
        )
      }

      const body = ((await req.json?.()) || {}) as {
        userId?: string
        activityKey?: string
        activityId?: string
        value?: number
        metadata?: Record<string, any>
      }

      const { userId, activityKey, activityId, value, metadata } = body

      if (!userId || (!activityKey && !activityId) || typeof value !== 'number') {
        return Response.json(
          {
            success: false,
            error:
              'Missing required parameters: userId, (activityKey or activityId), and value (number) are required.',
          },
          { status: 400 },
        )
      }

      if (
        activityKey &&
        (typeof activityKey !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(activityKey))
      ) {
        return Response.json(
          { success: false, error: 'Invalid activityKey format.' },
          { status: 400 },
        )
      }

      const { isAdmin } = getRoleChecksFromPayload(req.payload)
      const targetUserId = isAdmin(user) ? userId : (user.id as string)

      // Clamp value to safe bounds (1 - 100 points)
      const safeValue = Math.min(100, Math.max(1, Math.floor(value)))

      const result = await GamificationEngine.registerEvent({
        userId: targetUserId,
        activityKey: activityKey as any,
        activityId,
        value: safeValue,
        metadata,
        payload: req.payload,
      })

      if (!result.success) {
        return Response.json(
          {
            success: false,
            error: result.error || 'Failed to register activity event.',
          },
          { status: 422 },
        )
      }

      return Response.json({
        success: true,
        log: result.log,
        rulesEvaluated: result.rulesEvaluated,
        badgeProgress: result.badgeProgress,
        newlyAchievedBadges: result.newlyAchievedBadges,
      })
    } catch (err: any) {
      req.payload.logger?.error?.('[Gamification Register Endpoint] Error:', err)
      return Response.json(
        {
          success: false,
          error: err.message || 'Internal server error.',
        },
        { status: 500 },
      )
    }
  },
}
