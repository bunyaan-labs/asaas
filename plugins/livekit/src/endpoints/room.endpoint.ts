import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import {
  listLiveKitRooms,
  getParticipants,
  removeParticipant,
  muteParticipantTrack,
  updateParticipantPermissions,
  sendRoomData,
} from '../services/room.service'
import { isRoomHostOrAdmin, resolveRoomBySlugOrName } from '../services/authz.service'
import { getRequestClientMeta, writeLiveAuditLog } from '../services/audit.service'

const ALLOWED_SERVER_TOPICS = new Set(['lobby', 'poll', 'qna', 'shopping', 'superchat', 'breakout'])

export function createRoomEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * GET /api/livekit/rooms
     * Returns active LiveKit rooms from the SFU (admin/editor only).
     */
    {
      path: `${basePath}/rooms`,
      method: 'get',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        if (!config.isAdmin(req.user as any) && !config.isEditor(req.user as any)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        try {
          const rooms = await listLiveKitRooms(req.payload)
          return Response.json({ rooms })
        } catch {
          return Response.json({ error: 'Failed to list rooms' }, { status: 500 })
        }
      },
    },

    /**
     * GET /api/livekit/rooms/:roomName/participants (host/admin only)
     */
    {
      path: `${basePath}/rooms/:roomName/participants`,
      method: 'get',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(req.user as any, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const participants = await getParticipants(room.livekitRoomName as string, req.payload)
          return Response.json({ participants })
        } catch {
          return Response.json({ error: 'Failed to get participants' }, { status: 500 })
        }
      },
    },

    /**
     * DELETE /api/livekit/rooms/:roomName/participants/:identity (host/admin only)
     */
    {
      path: `${basePath}/rooms/:roomName/participants/:identity`,
      method: 'delete',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const { roomName, identity } = req.routeParams as { roomName: string; identity: string }
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(req.user as any, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          await removeParticipant(room.livekitRoomName as string, identity, req.payload)
          const clientMeta = getRequestClientMeta(req)
          await writeLiveAuditLog({
            payload: req.payload,
            eventType: 'participant_removed',
            roomId: room.id as string | number,
            userId: req.user.id,
            participantIdentity: identity,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
          })
          return Response.json({ success: true })
        } catch {
          return Response.json({ error: 'Failed to remove participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/mute (host/admin only)
     * Body: { identity, trackSid, muted }
     */
    {
      path: `${basePath}/rooms/:roomName/mute`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as {
          identity?: string
          trackSid?: string
          muted?: boolean
        }) ?? {}
        const { identity, trackSid, muted } = body
        if (!identity || !trackSid || typeof muted !== 'boolean') {
          return Response.json(
            { error: 'identity, trackSid, and muted are required' },
            { status: 400 },
          )
        }
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(req.user as any, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          await muteParticipantTrack(
            room.livekitRoomName as string,
            identity,
            trackSid,
            muted,
            req.payload,
          )
          return Response.json({ success: true })
        } catch {
          return Response.json({ error: 'Failed to mute participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/lobby/admit (host/admin only)
     * Upgrades participant SFU permissions and sends server-originated admit packet.
     */
    {
      path: `${basePath}/rooms/:roomName/lobby/admit`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = body.identity
        if (!identity || typeof identity !== 'string') {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(req.user as any, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const lkRoom = room.livekitRoomName as string
          await updateParticipantPermissions(
            lkRoom,
            identity,
            { canSubscribe: true, canPublish: true, canPublishData: true },
            req.payload,
          )
          const encoded = new TextEncoder().encode(
            JSON.stringify({ type: 'lobby', action: 'admit', identity }),
          )
          await sendRoomData(lkRoom, encoded, undefined, { topic: 'lobby', payload: req.payload })
          return Response.json({ success: true, identity })
        } catch {
          return Response.json({ error: 'Failed to admit participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/data (host/admin only)
     * Broadcasts a server-originated data packet (empty sender identity — cannot be spoofed by clients).
     */
    {
      path: `${basePath}/rooms/:roomName/data`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as {
          topic?: string
          data?: Record<string, unknown>
          destinationIdentities?: string[]
        }) ?? {}
        if (!body.topic || !ALLOWED_SERVER_TOPICS.has(body.topic) || !body.data || typeof body.data !== 'object') {
          return Response.json({ error: 'Valid topic and data object are required' }, { status: 400 })
        }
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(req.user as any, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const encoded = new TextEncoder().encode(JSON.stringify(body.data))
          await sendRoomData(
            room.livekitRoomName as string,
            encoded,
            Array.isArray(body.destinationIdentities) ? body.destinationIdentities : undefined,
            { topic: body.topic, payload: req.payload },
          )
          return Response.json({ success: true })
        } catch {
          return Response.json({ error: 'Failed to broadcast room data' }, { status: 500 })
        }
      },
    },
  ]
}
