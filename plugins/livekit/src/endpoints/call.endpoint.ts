import type { Endpoint } from 'payload'
import { initiateCall, joinCall } from '../services/call.service'
import type { CallType } from '../types'

export function createCallEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/call/start
     * Initiates a 1:1 call. The caller gets a token; the callee is notified
     * externally (e.g. via @bunyaan/payload-realtime).
     */
    {
      path: `${basePath}/call/start`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body = (await req.json?.()) as {
          targetUserId?: string
          callType?: CallType
          callerName?: string
        } ?? {}

        const { targetUserId, callType = 'video', callerName } = body
        if (!targetUserId) {
          return Response.json({ error: 'targetUserId is required' }, { status: 400 })
        }

        try {
          const result = await initiateCall({
            callerUserId: String(req.user.id),
            callerName: callerName ?? (req.user as any).name ?? (req.user as any).email ?? 'Caller',
            calleeUserId: targetUserId,
            callType,
          })
          return Response.json(result)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] call/start error:', err)
          return Response.json({ error: 'Failed to start call' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/call/respond
     * Callee accepts or declines. On accept, returns a join token.
     */
    {
      path: `${basePath}/call/respond`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body = (await req.json?.()) as {
          callId?: string
          action?: 'accept' | 'decline'
          callType?: CallType
          calleeName?: string
        } ?? {}

        const { callId, action, callType = 'video', calleeName } = body
        if (!callId || !action) {
          return Response.json({ error: 'callId and action are required' }, { status: 400 })
        }

        if (action === 'decline') {
          return Response.json({ declined: true })
        }

        try {
          const result = await joinCall({
            roomSlug: callId,
            calleeUserId: String(req.user.id),
            calleeName: calleeName ?? (req.user as any).name ?? (req.user as any).email ?? 'Participant',
            callType,
          })
          return Response.json(result)
        } catch (err) {
          return Response.json({ error: 'Failed to join call' }, { status: 500 })
        }
      },
    },
  ]
}
