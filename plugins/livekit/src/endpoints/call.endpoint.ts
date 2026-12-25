import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import {
  isRoomHostOrAdmin,
  isRoomPresenter,
  resolveRequestUser,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import {
  endCallSession,
  initiateCall,
  joinCall,
  listPendingIncomingCalls,
} from '../services/call.service'
import { LiveKitServiceError } from '../services/room.service'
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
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
          const userRecord = user as { name?: string; email?: string }
          const result = await initiateCall({
            callerUserId: String(user.id),
            callerName: callerName ?? userRecord.name ?? userRecord.email ?? 'Caller',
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
     * GET /api/livekit/call/pending
     * Returns active incoming calls for the authenticated user (mobile CallKit / FCM / resume hydration).
     */
    {
      path: `${basePath}/call/pending`,
      method: 'get',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        try {
          const calls = await listPendingIncomingCalls({
            payload: req.payload,
            user,
          })
          return Response.json({ calls })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] call/pending error:', err)
          return Response.json({ error: 'Failed to list pending calls' }, { status: 500 })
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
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

        const room = await resolveRoomBySlugOrName(req.payload, callId)
        if (!room || room.roomType !== 'call') {
          return Response.json({ error: 'Call not found' }, { status: 404 })
        }

        const isAllowed =
          isRoomHostOrAdmin(user, room, config) || isRoomPresenter(user, room)
        if (!isAllowed) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        const roomSlug = (room.livekitRoomName as string) || callId

        if (action === 'decline') {
          await req.payload.update({
            collection: 'live-rooms' as any,
            id: String(room.id),
            data: { status: 'ended' } as any,
            overrideAccess: true,
          })
          try {
            await config.hooks?.onCallDeclined?.({
              payload: req.payload,
              callId,
              roomSlug,
              userId: String(user.id),
            })
          } catch (hookErr) {
            console.warn('[@bunyaan/payload-livekit] onCallDeclined hook failed:', hookErr)
          }
          return Response.json({ declined: true })
        }

        if (room.status === 'ended') {
          return Response.json({ error: 'Call has ended' }, { status: 410 })
        }

        try {
          const userRecord = user as { name?: string; email?: string }
          const resolvedCalleeName =
            calleeName ?? userRecord.name ?? userRecord.email ?? 'Participant'
          const result = await joinCall({
            roomSlug,
            calleeUserId: String(user.id),
            calleeName: resolvedCalleeName,
            callType,
            payload: req.payload,
          })
          try {
            await config.hooks?.onCallAccepted?.({
              payload: req.payload,
              callId,
              roomSlug,
              calleeUserId: String(user.id),
              calleeName: resolvedCalleeName,
              callType,
            })
          } catch (hookErr) {
            console.warn('[@bunyaan/payload-livekit] onCallAccepted hook failed:', hookErr)
          }
          return Response.json(result)
        } catch {
          return Response.json({ error: 'Failed to join call' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/call/end
     * Ends an active 1:1 call (authorized for caller, callee, or admin).
     */
    {
      path: `${basePath}/call/end`,
      method: 'post',
      handler: async (req) => {
        try {
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const user = await resolveRequestUser(req, config)
          const body = ((await req.json?.()) as { callId?: string } | null) ?? {}
          if (!body.callId) {
            return Response.json({ error: 'callId is required' }, { status: 400 })
          }

          const result = await endCallSession({
            payload: req.payload,
            user,
            callId: body.callId,
            config,
          })
          return Response.json(result)
        } catch (err) {
          if (err instanceof LiveKitServiceError) {
            return Response.json({ error: err.message }, { status: err.status })
          }
          console.error('[@bunyaan/payload-livekit] call/end error:', err)
          return Response.json({ error: 'Failed to end call' }, { status: 500 })
        }
      },
    },
  ]
}
