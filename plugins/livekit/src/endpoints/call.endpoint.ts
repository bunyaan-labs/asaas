import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { isRoomHostOrAdmin, isRoomPresenter, resolveRoomBySlugOrName } from '../services/authz.service'
import { initiateCall, joinCall } from '../services/call.service'
import type { CallType } from '../types'

export function createCallEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/call/start
     * Initiates a 1:1 call. Persists caller/callee membership in `live-rooms`
     * so `/call/respond` can authorize the callee.
     */
    {
      path: `${basePath}/call/start`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body =
          ((await req.json?.()) as {
            targetUserId?: string
            callType?: CallType
            callerName?: string
          }) ?? {}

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
            payload: req.payload,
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
     * Callee accepts or declines. Strictly validates caller/callee membership.
     */
    {
      path: `${basePath}/call/respond`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body =
          ((await req.json?.()) as {
            callId?: string
            action?: 'accept' | 'decline'
            callType?: CallType
            calleeName?: string
          }) ?? {}

        const { callId, action, callType = 'video', calleeName } = body
        if (!callId || !action) {
          return Response.json({ error: 'callId and action are required' }, { status: 400 })
        }

        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, callId)
        if (!room || room.roomType !== 'call') {
          return Response.json({ error: 'Call not found' }, { status: 404 })
        }

        const isAllowed =
          isRoomHostOrAdmin(req.user as any, room, config) ||
          isRoomPresenter(req.user as any, room)
        if (!isAllowed) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        if (action === 'decline') {
          await req.payload.update({
            collection: 'live-rooms' as any,
            id: String(room.id),
            data: { status: 'ended' } as any,
            overrideAccess: true,
          })
          return Response.json({ declined: true })
        }

        if (room.status === 'ended') {
          return Response.json({ error: 'Call has ended' }, { status: 410 })
        }

        try {
          const result = await joinCall({
            roomSlug: (room.livekitRoomName as string) || callId,
            calleeUserId: String(req.user.id),
            calleeName: calleeName ?? (req.user as any).name ?? (req.user as any).email ?? 'Participant',
            callType,
            payload: req.payload,
          })
          return Response.json(result)
        } catch {
          return Response.json({ error: 'Failed to join call' }, { status: 500 })
        }
      },
    },
  ]
}
