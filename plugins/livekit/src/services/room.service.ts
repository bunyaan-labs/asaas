import 'only-server'
import { DataPacket_Kind, RoomServiceClient, type ParticipantPermission } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import {
  assertLiveKitCredentials,
  resolveRuntimeLiveKitConfig,
  type ResolvedLiveKitConfig,
} from '../config'
import type {
  CreateRoomRequest,
  LiveKitRoleUser,
  PublicLiveRoom,
  RoomAccess,
  RoomSettings,
  RoomStatus,
  RoomType,
} from '../types'
import { writeLiveAuditLog } from './audit.service'
import { extractRelationId, isRoomHostOrAdmin, resolveRoomBySlugOrName } from './authz.service'
import {
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type RoomLifecycleDataPacket,
} from '../sdk/protocol'

async function getClient(
  payload?: BasePayload,
): Promise<{ client: RoomServiceClient; config: ResolvedLiveKitConfig }> {
  const config = await resolveRuntimeLiveKitConfig(payload)
  assertLiveKitCredentials(config)
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return { client: new RoomServiceClient(apiUrl, config.apiKey, config.apiSecret), config }
}

export async function createLiveKitRoom(
  roomName: string,
  options?: {
    maxParticipants?: number
    emptyTimeout?: number
    metadata?: string
    payload?: BasePayload
  },
): Promise<void> {
  const { client, config } = await getClient(options?.payload)
  await client.createRoom({
    name: roomName,
    maxParticipants: options?.maxParticipants ?? config.roomDefaults.maxParticipants,
    emptyTimeout: options?.emptyTimeout ?? config.roomDefaults.emptyTimeout,
    metadata: options?.metadata,
  })
}

export async function deleteLiveKitRoom(roomName: string, payload?: BasePayload): Promise<void> {
  const { client } = await getClient(payload)
  await client.deleteRoom(roomName)
}

export async function listLiveKitRooms(payload?: BasePayload) {
  const { client } = await getClient(payload)
  return client.listRooms()
}

export async function getParticipants(roomName: string, payload?: BasePayload) {
  const { client } = await getClient(payload)
  return client.listParticipants(roomName)
}

export async function removeParticipant(
  roomName: string,
  identity: string,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.removeParticipant(roomName, identity)
}

export async function muteParticipantTrack(
  roomName: string,
  identity: string,
  trackSid: string,
  muted: boolean,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.mutePublishedTrack(roomName, identity, trackSid, muted)
}

export async function updateParticipantPermissions(
  roomName: string,
  identity: string,
  permission: Partial<ParticipantPermission>,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.updateParticipant(roomName, identity, { permission })
}

export async function updateParticipantRoleAndPermissions(
  roomName: string,
  identity: string,
  options: {
    permission: Partial<ParticipantPermission>
    metadata?: string
    payload?: BasePayload
  },
): Promise<void> {
  const { client } = await getClient(options.payload)
  await client.updateParticipant(roomName, identity, {
    permission: options.permission,
    ...(options.metadata !== undefined ? { metadata: options.metadata } : {}),
  })
}

export async function updateRoomMetadata(
  roomName: string,
  metadata: string,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.updateRoomMetadata(roomName, metadata)
}

export async function sendRoomData(
  roomName: string,
  data: Uint8Array,
  destinationIdentities?: string[],
  options?: { topic?: string; payload?: BasePayload },
): Promise<void> {
  const { client } = await getClient(options?.payload)
  await client.sendData(roomName, data, DataPacket_Kind.RELIABLE, {
    destinationIdentities,
    topic: options?.topic,
  })
}

/**
 * Projects a raw `live-rooms` document into a safe public DTO without exposing
 * password hashes, simulcast stream keys, or RTMP/WHIP ingress secrets.
 */
export function sanitizePublicRoom(room: Record<string, unknown>): PublicLiveRoom {
  const ticketing =
    room.ticketing && typeof room.ticketing === 'object'
      ? (room.ticketing as Record<string, unknown>)
      : undefined

  return {
    id: String(room.id ?? ''),
    title:
      typeof room.title === 'string' ||
      (room.title && typeof room.title === 'object' && !Array.isArray(room.title))
        ? (room.title as string | Record<string, string>)
        : '',
    slug: String(room.slug ?? ''),
    roomType: (room.roomType as RoomType) ?? 'conference',
    status: (room.status as RoomStatus) ?? 'scheduled',
    access: (room.access as RoomAccess) ?? 'public',
    hasPassword: typeof room.password === 'string' && room.password.length > 0,
    ...(typeof room.scheduledStart === 'string' ? { scheduledStart: room.scheduledStart } : {}),
    ...(typeof room.scheduledEnd === 'string' ? { scheduledEnd: room.scheduledEnd } : {}),
    ...(room.settings && typeof room.settings === 'object'
      ? { settings: room.settings as Partial<RoomSettings> }
      : {}),
    ...(typeof room.livekitRoomName === 'string'
      ? { livekitRoomName: room.livekitRoomName }
      : {}),
    ...(extractRelationId(room.host) ? { hostId: extractRelationId(room.host) as string } : {}),
    ...(ticketing
      ? {
          ticketing: {
            ...(typeof ticketing.price === 'number' ? { price: ticketing.price } : {}),
            ...(typeof ticketing.currency === 'string' ? { currency: ticketing.currency } : {}),
            ...(typeof ticketing.maxTickets === 'number'
              ? { maxTickets: ticketing.maxTickets }
              : {}),
            ...(typeof ticketing.previewDurationSeconds === 'number'
              ? { previewDurationSeconds: ticketing.previewDurationSeconds }
              : {}),
            ...(typeof ticketing.enableTipping === 'boolean'
              ? { enableTipping: ticketing.enableTipping }
              : {}),
          },
        }
      : {}),
  }
}

/**
 * Pure framework-agnostic directory listing for decoupled web & mobile apps.
 * Always excludes private 1:1 `call` rooms and projects every doc through `sanitizePublicRoom()`.
 */
export async function listPublicLiveRooms(options: {
  payload: BasePayload
  status?: RoomStatus[]
  roomType?: Array<Exclude<RoomType, 'call'>>
  access?: RoomAccess[]
  search?: string
  limit?: number
  page?: number
}): Promise<{
  rooms: PublicLiveRoom[]
  totalDocs: number
  page: number
  totalPages: number
  hasNextPage: boolean
}> {
  const { payload } = options
  const limit = Math.min(100, Math.max(1, Math.floor(Number(options.limit) || 24)))
  const page = Math.max(1, Math.floor(Number(options.page) || 1))
  const allowedStatuses: RoomStatus[] =
    Array.isArray(options.status) && options.status.length > 0
      ? options.status
      : ['scheduled', 'live']

  const clauses: Array<Record<string, unknown>> = [
    { roomType: { not_equals: 'call' } },
    { status: { in: allowedStatuses } },
  ]

  if (Array.isArray(options.roomType) && options.roomType.length > 0) {
    clauses.push({ roomType: { in: options.roomType } })
  }
  if (Array.isArray(options.access) && options.access.length > 0) {
    clauses.push({ access: { in: options.access } })
  }
  const search = typeof options.search === 'string' ? options.search.trim() : ''
  if (search.length > 0) {
    clauses.push({
      or: [{ title: { like: search } }, { slug: { like: search } }],
    })
  }

  const result = await payload.find({
    collection: 'live-rooms' as any,
    where: { and: clauses } as any,
    limit,
    page,
    sort: '-createdAt',
    depth: 0,
    overrideAccess: true,
    context: { internalLiveKitRead: true },
  })

  const docs = Array.isArray(result.docs) ? result.docs : []
  const rooms = docs.map((doc) => sanitizePublicRoom(doc as unknown as Record<string, unknown>))
  const totalDocs = typeof result.totalDocs === 'number' ? result.totalDocs : rooms.length
  const totalPages = typeof result.totalPages === 'number' ? result.totalPages : Math.max(1, Math.ceil(totalDocs / limit))

  return {
    rooms,
    totalDocs,
    page: typeof result.page === 'number' ? result.page : page,
    totalPages,
    hasNextPage: Boolean(result.hasNextPage),
  }
}

export class LiveKitServiceError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'LiveKitServiceError'
    this.status = status
  }
}

/**
 * Pure framework-agnostic service that creates a `live-rooms` record and
 * provisions its LiveKit SFU room. Works identically on localized and
 * non-localized Payload CMS projects.
 */
export async function createAndProvisionLiveRoom(
  options: CreateRoomRequest & {
    payload: BasePayload
    user: LiveKitRoleUser | null | undefined
    config?: ResolvedLiveKitConfig
  },
) {
  const { payload, user } = options
  const config = options.config ?? (await resolveRuntimeLiveKitConfig(payload))

  if (!user) throw new LiveKitServiceError('Unauthorized', 401)
  if (!config.isAdmin(user) && !config.isEditor(user)) {
    throw new LiveKitServiceError('Forbidden: only admins or editors can create rooms.', 403)
  }

  const title = typeof options.title === 'string' ? options.title.trim() : ''
  if (!title) throw new LiveKitServiceError('title is required', 400)

  const roomType = options.roomType ?? 'conference'
  const access = options.access ?? 'public'
  const settings = options.settings ?? {}
  const effectiveHostId =
    config.isAdmin(user) && options.hostUserId ? String(options.hostUserId) : String(user.id)

  const baseSlug = (options.slug?.trim() || title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const slug = options.slug?.trim()
    ? baseSlug || `room-${Date.now()}`
    : `${baseSlug || 'room'}-${Date.now()}`
  const livekitRoomName = `lk_${slug}`

  const isLocalized = Boolean(payload.config?.localization)
  const trimmedPassword = typeof options.password === 'string' ? options.password.trim() : ''

  const room = await payload.create({
    collection: 'live-rooms' as any,
    overrideAccess: true,
    context: { internalLiveKitRead: true },
    ...(isLocalized && options.locale ? { locale: options.locale as any } : {}),
    data: {
      title,
      slug,
      roomType,
      status: 'scheduled',
      access,
      ...(Array.isArray(options.allowedRoles) ? { allowedRoles: options.allowedRoles } : {}),
      ...(trimmedPassword ? { password: trimmedPassword } : {}),
      ...(options.scheduledStart ? { scheduledStart: options.scheduledStart } : {}),
      ...(options.scheduledEnd ? { scheduledEnd: options.scheduledEnd } : {}),
      host: effectiveHostId,
      settings: {
        maxParticipants: settings.maxParticipants ?? config.roomDefaults.maxParticipants,
        isRecordingEnabled: settings.isRecordingEnabled ?? config.roomDefaults.enableRecording,
        enableChat: settings.enableChat ?? config.roomDefaults.enableChat,
        enableScreenShare: settings.enableScreenShare ?? config.roomDefaults.enableScreenShare,
        muteOnEntry: settings.muteOnEntry ?? false,
        enableWaitingRoom: settings.enableWaitingRoom ?? config.roomDefaults.enableWaitingRoom,
        autoEndIdleMinutes: settings.autoEndIdleMinutes ?? config.roomDefaults.autoEndIdleMinutes,
      },
      livekitRoomName,
    } as any,
  })

  await createLiveKitRoom(livekitRoomName, {
    maxParticipants: settings.maxParticipants ?? config.roomDefaults.maxParticipants,
    payload,
  })

  try {
    await config.hooks?.onRoomCreated?.({
      payload,
      roomId: String((room as any).id),
      slug,
      livekitRoomName,
      hostUserId: effectiveHostId,
      roomType,
    })
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] onRoomCreated hook failed:', err)
  }

  return room
}

/**
 * Transitions a `scheduled` room to `live` when a host or admin starts it.
 * Safe and idempotent — returns `false` if already live/ended or update fails.
 */
export async function markLiveRoomAsLiveIfScheduled(options: {
  payload: BasePayload
  room: Record<string, unknown>
}): Promise<boolean> {
  const { payload, room } = options
  if (room.status !== 'scheduled' || room.id === undefined || room.id === null) {
    return false
  }
  if (typeof payload.update !== 'function') {
    return false
  }
  try {
    await payload.update({
      collection: 'live-rooms' as any,
      id: String(room.id),
      data: { status: 'live' } as any,
      overrideAccess: true,
      context: { internalLiveKitRead: true },
    })
    room.status = 'live'
    try {
      await writeLiveAuditLog({
        payload,
        eventType: 'session_started',
        roomId: room.id as string | number,
        metadata: { livekitRoomName: room.livekitRoomName, slug: room.slug },
      })
    } catch {
      // Non-fatal audit log failure
    }
    return true
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] markLiveRoomAsLiveIfScheduled failed:', err)
    return false
  }
}

/**
 * Pure framework-agnostic service that ends a live room (resolving by ID,
 * slug, or `livekitRoomName`), deletes the SFU room best-effort, writes an
 * audit entry, and invokes `hooks.onRoomEnded`.
 */
export async function endLiveRoom(options: {
  payload: BasePayload
  user: LiveKitRoleUser | null | undefined
  roomIdOrSlug: string
  config?: ResolvedLiveKitConfig
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const { payload, user, roomIdOrSlug } = options
  const config = options.config ?? (await resolveRuntimeLiveKitConfig(payload))

  if (!user) throw new LiveKitServiceError('Unauthorized', 401)

  let room = await resolveRoomBySlugOrName(payload, roomIdOrSlug)
  if (!room && typeof payload.findByID === 'function') {
    try {
      room = (await payload.findByID({
        collection: 'live-rooms' as any,
        id: roomIdOrSlug,
        depth: 0,
        overrideAccess: true,
      })) as unknown as Record<string, unknown> | null
    } catch {
      room = null
    }
  }

  if (!room) throw new LiveKitServiceError('Room not found', 404)
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new LiveKitServiceError(
      'Forbidden: only the room host or an admin can end this room.',
      403,
    )
  }

  if (typeof room.livekitRoomName === 'string' && room.livekitRoomName) {
    try {
      const encoded = encodeDataPacket<RoomLifecycleDataPacket>({
        type: 'room',
        action: 'ended',
        reason: 'host_ended',
      })
      await sendRoomData(room.livekitRoomName, encoded, undefined, {
        topic: LIVEKIT_DATA_TOPICS.room,
        payload,
      })
    } catch {
      /* room may have no active participants or already be closed */
    }
    try {
      await deleteLiveKitRoom(room.livekitRoomName, payload)
    } catch (err) {
      console.warn('[@bunyaan/payload-livekit] deleteLiveKitRoom failed:', err)
    }
  }

  const updated = await payload.update({
    collection: 'live-rooms' as any,
    id: String(room.id),
    data: { status: 'ended' } as any,
    overrideAccess: true,
    context: { internalLiveKitRead: true },
  })

  await writeLiveAuditLog({
    payload,
    eventType: 'session_ended',
    roomId: room.id as string | number,
    userId: user.id,
    ipAddress: options.ipAddress ?? null,
    userAgent: options.userAgent ?? null,
    metadata: { livekitRoomName: room.livekitRoomName, slug: room.slug },
  })

  try {
    await config.hooks?.onRoomEnded?.({
      payload,
      roomId: String(room.id),
      slug: String(room.slug ?? ''),
      livekitRoomName:
        typeof room.livekitRoomName === 'string' ? room.livekitRoomName : undefined,
      endedByUserId: user.id !== undefined ? String(user.id) : undefined,
    })
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] onRoomEnded hook failed:', err)
  }

  return updated
}
