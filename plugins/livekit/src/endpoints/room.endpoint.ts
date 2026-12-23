import type { Endpoint } from 'payload'
import { listLiveKitRooms, getParticipants, removeParticipant, muteParticipantTrack } from '../services/room.service'

export function createRoomEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * GET /api/livekit/rooms
     * Returns active LiveKit rooms from the SFU.
     */
    {
      path: `${basePath}/rooms`,
      method: 'get',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        try {
          const rooms = await listLiveKitRooms()
          return Response.json({ rooms })
        } catch (err) {
          return Response.json({ error: 'Failed to list rooms' }, { status: 500 })
        }
      },
    },

    /**
     * GET /api/livekit/rooms/:roomName/participants
     */
    {
      path: `${basePath}/rooms/:roomName/participants`,
      method: 'get',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = req.routeParams?.roomName as string
        try {
          const participants = await getParticipants(roomName)
          return Response.json({ participants })
        } catch (err) {
          return Response.json({ error: 'Failed to get participants' }, { status: 500 })
        }
      },
    },

    /**
     * DELETE /api/livekit/rooms/:roomName/participants/:identity
     * Kick a participant from a room.
     */
    {
      path: `${basePath}/rooms/:roomName/participants/:identity`,
      method: 'delete',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const { roomName, identity } = req.routeParams as { roomName: string; identity: string }
        try {
          await removeParticipant(roomName, identity)
          return Response.json({ success: true })
        } catch (err) {
          return Response.json({ error: 'Failed to remove participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/mute
     * Body: { identity, trackSid, muted }
     */
    {
      path: `${basePath}/rooms/:roomName/mute`,
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = req.routeParams?.roomName as string
        const body = (await req.json?.()) as { identity?: string; trackSid?: string; muted?: boolean } ?? {}
        const { identity, trackSid, muted } = body
        if (!identity || !trackSid || typeof muted !== 'boolean') {
          return Response.json({ error: 'identity, trackSid, and muted are required' }, { status: 400 })
        }
        try {
          await muteParticipantTrack(roomName, identity, trackSid, muted)
          return Response.json({ success: true })
        } catch (err) {
          return Response.json({ error: 'Failed to mute participant' }, { status: 500 })
        }
      },
    },
  ]
}
