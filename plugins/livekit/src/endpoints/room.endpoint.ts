import { randomUUID } from 'node:crypto'
import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'
import {
  createAndProvisionLiveRoom,
  endLiveRoom,
  listLiveKitRooms,
  listPublicLiveRooms,
  markLiveRoomAsLiveIfScheduled,
  getParticipants,
  removeParticipant,
  muteParticipantTrack,
  updateParticipantPermissions,
  updateParticipantRoleAndPermissions,
  sendRoomData,
  sanitizePublicRoom,
  LiveKitServiceError,
} from '../services/room.service'
import {
  isRoomHostOrAdmin,
  resolveRequestUser,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import { getRequestClientMeta, writeLiveAuditLog } from '../services/audit.service'
import type { CreateRoomRequest, RoomAccess, RoomStatus, RoomType } from '../types'

const ALLOWED_SERVER_TOPICS = new Set(['lobby', 'poll', 'qna', 'shopping', 'superchat', 'breakout'])
const VALID_STATUSES = new Set<RoomStatus>(['scheduled', 'live', 'ended', 'cancelled'])
const VALID_PUBLIC_ROOM_TYPES = new Set<Exclude<RoomType, 'call'>>([
  'conference',
  'stream',
  'audio_room',
])
const VALID_ACCESS = new Set<RoomAccess>(['public', 'members_only', 'roles_only', 'ticketed'])

function parseCsvList(raw: string | null): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function createRoomEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * GET /api/livekit/directory
     * Public/authenticated sanitized room listing for decoupled web & mobile apps.
     * Always excludes private 1:1 `call` rooms and strips sensitive credentials.
     */
    {
      path: `${basePath}/directory`,
      method: 'get',
      handler: async (req) => {
        try {
          const url = new URL(req.url || 'http://localhost/api/livekit/directory')
          const status = parseCsvList(url.searchParams.get('status')).filter((s): s is RoomStatus =>
            VALID_STATUSES.has(s as RoomStatus),
          )
          const roomType = parseCsvList(url.searchParams.get('roomType')).filter(
            (t): t is Exclude<RoomType, 'call'> =>
              VALID_PUBLIC_ROOM_TYPES.has(t as Exclude<RoomType, 'call'>),
          )
          const access = parseCsvList(url.searchParams.get('access')).filter((a): a is RoomAccess =>
            VALID_ACCESS.has(a as RoomAccess),
          )
          const search = url.searchParams.get('search') ?? undefined
          const limitRaw = url.searchParams.get('limit')
          const pageRaw = url.searchParams.get('page')

          const directory = await listPublicLiveRooms({
            payload: req.payload,
            status: status.length > 0 ? status : undefined,
            roomType: roomType.length > 0 ? roomType : undefined,
            access: access.length > 0 ? access : undefined,
            search,
            limit: limitRaw ? Number(limitRaw) : undefined,
            page: pageRaw ? Number(pageRaw) : undefined,
          })
          return Response.json(directory)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] GET /directory error:', err)
          return Response.json({ error: 'Failed to list rooms directory' }, { status: 500 })
        }
      },
    },

    /**
     * GET /api/livekit/rooms
     * Returns active LiveKit rooms from the SFU (admin/editor only).
     */
    {
      path: `${basePath}/rooms`,
      method: 'get',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        if (!config.isAdmin(user) && !config.isEditor(user)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        try {
          const rooms = await listLiveKitRooms(req.payload)
          // Project protobuf Room objects to plain JSON-safe objects (avoids BigInt JSON errors)
          const safeRooms = rooms.map((r: any) => ({
            sid: typeof r?.sid === 'string' ? r.sid : '',
            name: typeof r?.name === 'string' ? r.name : '',
            numParticipants: typeof r?.numParticipants === 'number' ? r.numParticipants : Number(r?.numParticipants ?? 0),
            maxParticipants: typeof r?.maxParticipants === 'number' ? r.maxParticipants : Number(r?.maxParticipants ?? 0),
            emptyTimeout: typeof r?.emptyTimeout === 'number' ? r.emptyTimeout : Number(r?.emptyTimeout ?? 0),
            creationTime: r?.creationTime !== undefined ? Number(r.creationTime) : undefined,
            metadata: typeof r?.metadata === 'string' ? r.metadata : '',
          }))
          return Response.json({ rooms: safeRooms })
        } catch {
          return Response.json({ error: 'Failed to list rooms' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms
     * Creates a `live-rooms` document and provisions its LiveKit SFU room (admin/editor only).
     */
    {
      path: `${basePath}/rooms`,
      method: 'post',
      handler: async (req) => {
        try {
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const user = await resolveRequestUser(req, config)
          const body = ((await req.json?.()) as CreateRoomRequest | null) ?? ({} as CreateRoomRequest)

          const room = await createAndProvisionLiveRoom({
            ...body,
            payload: req.payload,
            user,
            config,
          })
          return Response.json({ room: sanitizePublicRoom(room as unknown as Record<string, unknown>) }, { status: 201 })
        } catch (err) {
          if (err instanceof LiveKitServiceError) {
            return Response.json({ error: err.message }, { status: err.status })
          }
          console.error('[@bunyaan/payload-livekit] POST /rooms error:', err)
          return Response.json({ error: 'Failed to create room' }, { status: 500 })
        }
      },
    },

    /**
     * GET /api/livekit/rooms/:roomName
     * Returns a sanitized public room DTO (never exposes password hashes or stream keys).
     */
    {
      path: `${basePath}/rooms/:roomName`,
      method: 'get',
      handler: async (req) => {
        const roomName = String(req.routeParams?.roomName ?? '')
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        return Response.json({ room: sanitizePublicRoom(room) })
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/start (host/admin only)
     * Explicitly transitions a `scheduled` room to `live` without requiring a web page load.
     */
    {
      path: `${basePath}/rooms/:roomName/start`,
      method: 'post',
      handler: async (req) => {
        try {
          const roomName = String(req.routeParams?.roomName ?? '')
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const user = await resolveRequestUser(req, config)
          if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

          const room = await resolveRoomBySlugOrName(req.payload, roomName, {
            internalRead: true,
          })
          if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
          if (!isRoomHostOrAdmin(user, room, config)) {
            return Response.json({ error: 'Forbidden' }, { status: 403 })
          }
          if (room.status === 'ended' || room.status === 'cancelled') {
            return Response.json(
              { error: `Cannot start a room that is ${room.status}.` },
              { status: 410 },
            )
          }

          await markLiveRoomAsLiveIfScheduled({ payload: req.payload, room })
          return Response.json({
            started: true,
            room: sanitizePublicRoom(room),
          })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] POST /rooms/:roomName/start error:', err)
          return Response.json({ error: 'Failed to start room' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/end (host/admin only)
     * Closes the SFU room, marks DB status `'ended'`, writes audit log, and fires `hooks.onRoomEnded`.
     */
    {
      path: `${basePath}/rooms/:roomName/end`,
      method: 'post',
      handler: async (req) => {
        try {
          const roomName = String(req.routeParams?.roomName ?? '')
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const user = await resolveRequestUser(req, config)
          const clientMeta = getRequestClientMeta(req)

          const room = await endLiveRoom({
            payload: req.payload,
            user,
            roomIdOrSlug: roomName,
            config,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
          })
          return Response.json({
            ended: true,
            room: sanitizePublicRoom(room as unknown as Record<string, unknown>),
          })
        } catch (err) {
          if (err instanceof LiveKitServiceError) {
            return Response.json({ error: err.message }, { status: err.status })
          }
          console.error('[@bunyaan/payload-livekit] POST /rooms/:roomName/end error:', err)
          return Response.json({ error: 'Failed to end room' }, { status: 500 })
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
          const participants = await getParticipants(room.livekitRoomName as string, req.payload)
          // Project protobuf ParticipantInfo to plain JSON-safe objects (avoids BigInt JSON errors)
          const safeParticipants = participants.map((p: any) => ({
            sid: typeof p?.sid === 'string' ? p.sid : '',
            identity: typeof p?.identity === 'string' ? p.identity : '',
            name: typeof p?.name === 'string' ? p.name : '',
            state: typeof p?.state === 'number' ? p.state : Number(p?.state ?? 0),
            metadata: typeof p?.metadata === 'string' ? p.metadata : '',
            joinedAt: p?.joinedAt !== undefined ? Number(p.joinedAt) : undefined,
            permission: p?.permission
              ? {
                  canSubscribe: Boolean(p.permission.canSubscribe),
                  canPublish: Boolean(p.permission.canPublish),
                  canPublishData: Boolean(p.permission.canPublishData),
                  canUpdateMetadata: Boolean(p.permission.canUpdateMetadata),
                  hidden: Boolean(p.permission.hidden),
                  recorder: Boolean(p.permission.recorder),
                }
              : undefined,
          }))
          return Response.json({ participants: safeParticipants })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] GET /rooms/:roomName/participants error:', err)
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const { roomName, identity } = req.routeParams as { roomName: string; identity: string }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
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
            userId: user.id,
            participantIdentity: identity,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
          })
          return Response.json({ success: true })
        } catch (err) {
          console.error(
            '[@bunyaan/payload-livekit] DELETE /rooms/:roomName/participants/:identity error:',
            err,
          )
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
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
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = body.identity
        if (!identity || typeof identity !== 'string') {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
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
            {
              canSubscribe: true,
              canPublish: true,
              canPublishData: true,
              canUpdateMetadata: false,
            },
            req.payload,
          )
          try {
            const encoded = new TextEncoder().encode(
              JSON.stringify({ type: 'lobby', action: 'admit', identity }),
            )
            await sendRoomData(lkRoom, encoded, undefined, { topic: 'lobby', payload: req.payload })
          } catch (dataErr) {
            console.warn('[@bunyaan/payload-livekit] /lobby/admit sendData warning:', dataErr)
          }
          return Response.json({ success: true, identity })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /lobby/admit error:', err)
          return Response.json({ error: 'Failed to admit participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/lobby/decline (host/admin only)
     * Sends server-originated decline packet and removes participant best-effort.
     */
    {
      path: `${basePath}/rooms/:roomName/lobby/decline`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = body.identity
        if (!identity || typeof identity !== 'string') {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const lkRoom = room.livekitRoomName as string
          const encoded = new TextEncoder().encode(
            JSON.stringify({ type: 'lobby', action: 'decline', identity }),
          )
          await sendRoomData(lkRoom, encoded, undefined, { topic: 'lobby', payload: req.payload })
          try {
            await removeParticipant(lkRoom, identity, req.payload)
          } catch {
            /* participant may have already disconnected */
          }
          return Response.json({ success: true, identity })
        } catch {
          return Response.json({ error: 'Failed to decline participant' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/cohosts/invite (host/admin only)
     * Sends a server-originated invitation prompt to a viewer so they must
     * explicitly accept before starting to broadcast live to the audience.
     */
    {
      path: `${basePath}/rooms/:roomName/cohosts/invite`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = typeof body.identity === 'string' ? body.identity.trim() : ''
        if (!identity) {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const lkRoom = room.livekitRoomName as string
          const hostName =
            (user as { name?: string; email?: string })?.name ||
            (user as { name?: string; email?: string })?.email ||
            'Host'
          const encoded = encodeDataPacket({
            type: 'cohost',
            action: 'invited',
            identity,
            hostName,
          })
          await sendRoomData(lkRoom, encoded, undefined, {
            topic: LIVEKIT_DATA_TOPICS.cohost,
            payload: req.payload,
          })
          return Response.json({ success: true, identity, invited: true })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /cohosts/invite error:', err)
          return Response.json({ error: 'Failed to invite co-host' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/cohosts/promote (host/admin only)
     * Upgrades a viewer's SFU permissions and metadata to co-host (`presenter`)
     * so multiple partners can broadcast live together.
     */
    {
      path: `${basePath}/rooms/:roomName/cohosts/promote`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = typeof body.identity === 'string' ? body.identity.trim() : ''
        if (!identity) {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const lkRoom = room.livekitRoomName as string
          await updateParticipantRoleAndPermissions(lkRoom, identity, {
            metadata: JSON.stringify({ role: 'presenter' }),
            permission: {
              canSubscribe: true,
              canPublish: true,
              canPublishData: true,
              canUpdateMetadata: false,
            },
            payload: req.payload,
          })
          try {
            const encoded = encodeDataPacket({
              type: 'cohost',
              action: 'promoted',
              identity,
            })
            await sendRoomData(lkRoom, encoded, undefined, {
              topic: LIVEKIT_DATA_TOPICS.cohost,
              payload: req.payload,
            })
          } catch (dataErr) {
            console.warn('[@bunyaan/payload-livekit] /cohosts/promote sendData warning:', dataErr)
          }
          return Response.json({ success: true, identity, role: 'presenter' })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /cohosts/promote error:', err)
          return Response.json({ error: 'Failed to promote co-host' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/cohosts/demote (host/admin only)
     * Revokes a co-host's publishing permission and returns them to `viewer`.
     */
    {
      path: `${basePath}/rooms/:roomName/cohosts/demote`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as { identity?: string }) ?? {}
        const identity = typeof body.identity === 'string' ? body.identity.trim() : ''
        if (!identity) {
          return Response.json({ error: 'identity is required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName, { internalRead: true })
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }
        try {
          const lkRoom = room.livekitRoomName as string
          await updateParticipantRoleAndPermissions(lkRoom, identity, {
            metadata: JSON.stringify({ role: 'viewer' }),
            permission: {
              canSubscribe: true,
              canPublish: false,
              canPublishData: true,
              canUpdateMetadata: false,
            },
            payload: req.payload,
          })
          try {
            const encoded = encodeDataPacket({
              type: 'cohost',
              action: 'demoted',
              identity,
            })
            await sendRoomData(lkRoom, encoded, undefined, {
              topic: LIVEKIT_DATA_TOPICS.cohost,
              payload: req.payload,
            })
          } catch (dataErr) {
            console.warn('[@bunyaan/payload-livekit] /cohosts/demote sendData warning:', dataErr)
          }
          return Response.json({ success: true, identity, role: 'viewer' })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /cohosts/demote error:', err)
          return Response.json({ error: 'Failed to demote co-host' }, { status: 500 })
        }
      },
    },

    /**
     * POST /api/livekit/rooms/:roomName/superchat
     * Verifies payment (when configured; fails closed in production without a verifier),
     * broadcasts a non-spoofable server-originated Super Chat packet, and triggers
     * `hooks.onSuperChatSent`.
     */
    {
      path: `${basePath}/rooms/:roomName/superchat`,
      method: 'post',
      handler: async (req) => {
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

        const roomName = String(req.routeParams?.roomName ?? '')
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!room.livekitRoomName) {
          return Response.json({ error: 'Room is not provisioned yet.' }, { status: 409 })
        }

        const ticketing =
          room.ticketing && typeof room.ticketing === 'object'
            ? (room.ticketing as Record<string, unknown>)
            : undefined
        const tippingEnabled = ticketing?.enableTipping === true
        if (!tippingEnabled && !isRoomHostOrAdmin(user, room, config)) {
          return Response.json({ error: 'Super Chat is not enabled for this room.' }, { status: 403 })
        }

        const body =
          ((await req.json?.()) as {
            text?: string
            amount?: number
            currency?: string
            paymentReference?: string
          } | null) ?? {}

        const amount = Number(body.amount)
        if (!Number.isFinite(amount) || amount <= 0) {
          return Response.json({ error: 'amount must be a positive number' }, { status: 400 })
        }

        const currency = typeof body.currency === 'string' ? body.currency.trim().toUpperCase() : ''
        if (!currency) {
          return Response.json({ error: 'currency is required' }, { status: 400 })
        }

        const text = typeof body.text === 'string' ? body.text.trim().slice(0, 300) : ''

        if (typeof config.verifySuperChatPayment === 'function') {
          try {
            const verification = await config.verifySuperChatPayment({
              payload: req.payload,
              user,
              room,
              amount,
              currency,
              paymentReference: body.paymentReference,
            })
            if (!verification?.verified) {
              return Response.json(
                { error: verification?.error || 'Payment verification failed' },
                { status: 402 },
              )
            }
          } catch {
            return Response.json({ error: 'Payment verification failed' }, { status: 402 })
          }
        } else if (
          config.allowUnverifiedSuperChat !== true &&
          process.env.NODE_ENV === 'production'
        ) {
          return Response.json(
            { error: 'Super Chat payment verifier is not configured.' },
            { status: 501 },
          )
        }

        const color =
          amount >= 100
            ? '#fbbf24'
            : amount >= 50
              ? '#a855f7'
              : amount >= 20
                ? '#3b82f6'
                : amount >= 5
                  ? '#22c55e'
                  : '#94a3b8'

        const userRecord = user as { name?: string; email?: string }
        const superChat = {
          id: `sc_${randomUUID()}`,
          senderName: userRecord.name || userRecord.email || 'Supporter',
          senderIdentity: `user_${user.id}`,
          text,
          amount,
          currency,
          color,
          sentAt: Date.now(),
          isPinned: true,
        }

        const lkRoom = room.livekitRoomName as string
        try {
          await sendRoomData(
            lkRoom,
            encodeDataPacket({ type: 'superchat', superChat }),
            undefined,
            { topic: 'superchat', payload: req.payload },
          )
        } catch {
          return Response.json({ error: 'Failed to broadcast Super Chat' }, { status: 500 })
        }

        try {
          await config.hooks?.onSuperChatSent?.({
            payload: req.payload,
            roomId: room.id as string | number,
            livekitRoomName: lkRoom,
            userId: String(user.id),
            amount,
            currency,
            text,
            superChatId: superChat.id,
          })
        } catch (hookErr) {
          console.warn('[@bunyaan/payload-livekit] onSuperChatSent hook failed:', hookErr)
        }

        return Response.json({ superChat }, { status: 201 })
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
        const config = await resolveRuntimeLiveKitConfig(req.payload)
        const user = await resolveRequestUser(req, config)
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        const roomName = String(req.routeParams?.roomName ?? '')
        const body = ((await req.json?.()) as {
          topic?: string
          data?: Record<string, unknown>
          destinationIdentities?: string[]
        }) ?? {}
        if (!body.topic || !ALLOWED_SERVER_TOPICS.has(body.topic) || !body.data || typeof body.data !== 'object') {
          return Response.json({ error: 'Valid topic and data object are required' }, { status: 400 })
        }
        const room = await resolveRoomBySlugOrName(req.payload, roomName)
        if (!room) return Response.json({ error: 'Room not found' }, { status: 404 })
        if (!isRoomHostOrAdmin(user, room, config)) {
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
