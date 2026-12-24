import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { tryDecryptLiveKitSecret } from '../security/secrets'
import { getRequestClientMeta, writeLiveAuditLog } from '../services/audit.service'
import {
  extractRelationId,
  isRoomHostOrAdmin,
  resolveRequestUser,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import {
  listEgresses,
  startMultistreamEgress,
  startRoomCompositeRecording,
  stopEgress,
} from '../services/egress.service'
import type { SimulcastPlatform } from '../types'

export function createEgressEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * GET /api/livekit/egress/:roomName (host/admin only)
     * Lists active/recent LiveKit egress jobs for a room.
     */
    {
      path: `${basePath}/egress/:roomName`,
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
          const egresses = await listEgresses(room.livekitRoomName as string, req.payload)
          return Response.json({ egresses })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] egress list error:', err)
          return Response.json({ error: 'Failed to list egresses' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/egress/recording/start (host/admin only)
     */
    {
      path: `${basePath}/egress/recording/start`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body = ((await req.json?.()) as {
          roomSlug?: string
          layout?: 'speaker' | 'grid' | 'custom'
        }) ?? {}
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

        try {
          const result = await startRoomCompositeRecording({
            roomSlug: room.livekitRoomName as string,
            layout: body.layout,
            payload: req.payload,
          })

          await req.payload.create({
            collection: 'live-recordings' as any,
            overrideAccess: true,
            data: {
              room: room.id,
              egressId: result.egressId,
              status: 'starting',
              recordedAt: new Date().toISOString(),
            } as any,
          })

          const clientMeta = getRequestClientMeta(req)
          await writeLiveAuditLog({
            payload: req.payload,
            eventType: 'recording_started',
            roomId: room.id as string | number,
            userId: user.id,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
            metadata: { egressId: result.egressId },
          })

          return Response.json(result)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] recording/start error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to start recording' },
            { status: 500 },
          )
        }
      },
    },

    /**
     * POST /api/livekit/egress/multistream/start (host/admin only)
     */
    {
      path: `${basePath}/egress/multistream/start`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body = ((await req.json?.()) as {
          roomSlug?: string
          destinations?: Array<{ platform: SimulcastPlatform; rtmpUrl: string; streamKey: string }>
        }) ?? {}
        if (!body.roomSlug) {
          return Response.json({ error: 'roomSlug is required' }, { status: 400 })
        }

        const room = await resolveRoomBySlugOrName(req.payload, body.roomSlug, {
          internalRead: true,
        })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }

        let destinations = body.destinations
        if (!Array.isArray(destinations) || destinations.length === 0) {
          const stored = Array.isArray(room.simulcastDestinations)
            ? room.simulcastDestinations
            : []
          destinations = stored
            .filter((d: any) => d?.enabled !== false && d?.rtmpUrl && d?.streamKey)
            .map((d: any) => ({
              platform: d.platform as SimulcastPlatform,
              rtmpUrl: String(d.rtmpUrl),
              streamKey: tryDecryptLiveKitSecret(String(d.streamKey)),
            }))
        }

        if (!destinations || destinations.length === 0) {
          return Response.json({ error: 'No enabled simulcast destinations found' }, { status: 400 })
        }

        try {
          const result = await startMultistreamEgress({
            roomSlug: room.livekitRoomName as string,
            destinations,
            payload: req.payload,
          })
          return Response.json(result)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] multistream/start error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to start multistream' },
            { status: 500 },
          )
        }
      },
    },

    /**
     * POST /api/livekit/egress/stop (admin or host of the recording's room)
     */
    {
      path: `${basePath}/egress/stop`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const body = ((await req.json?.()) as { egressId?: string }) ?? {}
        if (!body.egressId) {
          return Response.json({ error: 'egressId is required' }, { status: 400 })
        }

        const recordings = await req.payload.find({
          collection: 'live-recordings' as any,
          where: { egressId: { equals: body.egressId } },
          limit: 1,
          depth: 1,
          overrideAccess: true,
        })
        const recording = recordings.docs[0] as any
        const roomDoc =
          recording && typeof recording.room === 'object' ? recording.room : null
        const roomId = extractRelationId(recording?.room)

        let allowed = config.isAdmin(user)
        if (!allowed && roomDoc) {
          allowed = isRoomHostOrAdmin(user, roomDoc, config)
        } else if (!allowed && roomId) {
          const fetchedRoom = await req.payload.findByID({
            collection: 'live-rooms' as any,
            id: roomId,
            depth: 0,
            overrideAccess: true,
          })
          allowed = isRoomHostOrAdmin(user, fetchedRoom as any, config)
        }

        if (!allowed) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        try {
          await stopEgress(body.egressId, req.payload)
          const clientMeta = getRequestClientMeta(req)
          await writeLiveAuditLog({
            payload: req.payload,
            eventType: 'recording_stopped',
            roomId: roomId ?? undefined,
            userId: user.id,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
            metadata: { egressId: body.egressId },
          })
          return Response.json({ stopped: true })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] egress/stop error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Failed to stop egress' },
            { status: 500 },
          )
        }
      },
    },
  ]
}
