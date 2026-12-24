import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { dispatchAgent } from '../services/agent.service'
import { generateMeetingSummary } from '../services/ai.service'
import {
  isRoomHostOrAdmin,
  resolveRequestUser,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import {
  createRtmpIngress,
  createWhipIngress,
  deleteIngress,
  listIngresses,
} from '../services/ingress.service'
import type { StreamType } from '../types'

/**
 * REST endpoints for RTMP/WHIP ingress, AI agent dispatch, and meeting summaries.
 * Keeps all server capabilities accessible over HTTP for web and mobile apps.
 */
export function createMediaEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/ingress (host/admin only)
     * Creates an RTMP or WHIP ingress and persists credentials on `live-rooms.integration.ingress`.
     */
    {
      path: `${basePath}/ingress`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        const body =
          ((await req.json?.()) as {
            roomSlug?: string
            streamType?: StreamType
            participantName?: string
          } | null) ?? {}
        if (!body.roomSlug) {
          return Response.json({ error: 'roomSlug is required' }, { status: 400 })
        }

        const room = await resolveRoomBySlugOrName(req.payload, body.roomSlug)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }

        const streamType: StreamType = body.streamType === 'whip' ? 'whip' : 'rtmp'
        try {
          const info =
            streamType === 'whip'
              ? await createWhipIngress(
                  room.livekitRoomName as string,
                  body.participantName,
                  req.payload,
                )
              : await createRtmpIngress(
                  room.livekitRoomName as string,
                  body.participantName,
                  req.payload,
                )

          await req.payload.update({
            collection: 'live-rooms' as any,
            id: String(room.id),
            overrideAccess: true,
            data: {
              integration: {
                ...((room.integration as Record<string, unknown>) ?? {}),
                ingress: {
                  serverUrl: info.url,
                  streamKey: info.streamKey,
                  streamType,
                },
              },
            } as any,
          })

          return Response.json({ ...info, streamType }, { status: 201 })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] POST /ingress error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to create ingress' },
            { status: 500 },
          )
        }
      },
    },

    /**
     * GET /api/livekit/ingress/:roomName (host/admin only)
     */
    {
      path: `${basePath}/ingress/:roomName`,
      method: 'get',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        const roomName = String(req.routeParams?.roomName ?? '')
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }

        try {
          const ingresses = await listIngresses(room.livekitRoomName as string, req.payload)
          return Response.json({ ingresses })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] GET /ingress/:roomName error:', err)
          return Response.json({ error: 'Failed to list ingresses' }, { status: 500 })
        }
      },
    },

    /**
     * DELETE /api/livekit/ingress/:ingressId (admin/editor only)
     */
    {
      path: `${basePath}/ingress/:ingressId`,
      method: 'delete',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        if (!config.isAdmin(user) && !config.isEditor(user)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        const ingressId = String(req.routeParams?.ingressId ?? '')
        if (!ingressId) return Response.json({ error: 'ingressId is required' }, { status: 400 })

        try {
          await deleteIngress(ingressId, req.payload)
          return Response.json({ deleted: true, ingressId })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] DELETE /ingress/:ingressId error:', err)
          return Response.json({ error: 'Failed to delete ingress' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/agents/dispatch (host/admin only)
     */
    {
      path: `${basePath}/agents/dispatch`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        const body =
          ((await req.json?.()) as {
            roomSlug?: string
            agentType?: 'transcriber' | 'summariser' | 'voice_assistant'
            agentName?: string
            metadata?: Record<string, unknown>
          } | null) ?? {}
        if (!body.roomSlug || !body.agentType) {
          return Response.json({ error: 'roomSlug and agentType are required' }, { status: 400 })
        }

        const room = await resolveRoomBySlugOrName(req.payload, body.roomSlug)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }

        try {
          await dispatchAgent({
            roomName: room.livekitRoomName as string,
            agentType: body.agentType,
            agentName: body.agentName,
            metadata: body.metadata,
            payload: req.payload,
          })
          return Response.json({ dispatched: true })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] POST /agents/dispatch error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to dispatch agent' },
            { status: 500 },
          )
        }
      },
    },

    /**
     * POST /api/livekit/summary (host/admin only)
     */
    {
      path: `${basePath}/summary`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        const body =
          ((await req.json?.()) as {
            roomSlug?: string
            roomTitle?: string
            transcript?: string
            durationSeconds?: number
            participantNames?: string[]
            locale?: 'en' | 'ar'
            redactPII?: boolean
          } | null) ?? {}

        if (!body.roomSlug || typeof body.transcript !== 'string') {
          return Response.json({ error: 'roomSlug and transcript are required' }, { status: 400 })
        }

        const room = await resolveRoomBySlugOrName(req.payload, body.roomSlug)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        const title =
          body.roomTitle ??
          (typeof room.title === 'string'
            ? room.title
            : (room.title as Record<string, string> | undefined)?.[body.locale ?? 'en'] ??
              String(room.slug ?? 'Live Session'))

        try {
          const summary = await generateMeetingSummary({
            roomTitle: title,
            transcript: body.transcript,
            durationSeconds: typeof body.durationSeconds === 'number' ? body.durationSeconds : 0,
            participantNames: Array.isArray(body.participantNames) ? body.participantNames : [],
            locale: body.locale,
            redactPII: body.redactPII,
          })
          return Response.json(summary)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] POST /summary error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to generate summary' },
            { status: 500 },
          )
        }
      },
    },
  ]
}
