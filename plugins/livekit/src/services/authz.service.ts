import 'only-server'
import { randomUUID } from 'node:crypto'
import type { BasePayload } from 'payload'
import type { ResolvedLiveKitConfig } from '../config'
import type { LiveKitRoleUser, ParticipantRole } from '../types'
import { verifyRoomPassword } from '../security/secrets'
import { verifyTicketAccess } from './ticket.service'

export function extractRelationId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' && id.length > 0) return id
    if (typeof id === 'number' && Number.isFinite(id)) return String(id)
  }
  return null
}

export function isRoomHostOrAdmin(
  user: LiveKitRoleUser | null | undefined,
  room: Record<string, unknown> | null | undefined,
  config: Pick<ResolvedLiveKitConfig, 'isAdmin'>,
): boolean {
  if (!user) return false
  if (config.isAdmin(user)) return true
  if (!room) return false
  const hostId = extractRelationId(room.host)
  return Boolean(hostId && hostId === String(user.id))
}

export function isRoomPresenter(
  user: LiveKitRoleUser | null | undefined,
  room: Record<string, unknown> | null | undefined,
): boolean {
  if (!user || !room) return false
  const presenters = room.presenters
  if (!Array.isArray(presenters)) return false
  const userId = String(user.id)
  return presenters.some((entry) => extractRelationId(entry) === userId)
}

function getUserRoles(user: LiveKitRoleUser): string[] {
  const roles = new Set<string>()
  if (typeof user.role === 'string' && user.role.trim()) {
    roles.add(user.role.trim())
  }
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (typeof r === 'string' && r.trim()) {
        roles.add(r.trim())
      }
    }
  }
  return Array.from(roles)
}

export async function resolveRoomBySlugOrName(
  payload: BasePayload,
  slugOrRoomName: string,
  options?: { internalRead?: boolean },
): Promise<Record<string, unknown> | null> {
  if (!slugOrRoomName) return null
  const result = await payload.find({
    collection: 'live-rooms' as any,
    where: {
      or: [
        { slug: { equals: slugOrRoomName } },
        { livekitRoomName: { equals: slugOrRoomName } },
      ],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    ...(options?.internalRead ? { context: { internalLiveKitRead: true } } : {}),
  })
  return (result.docs[0] as unknown as Record<string, unknown>) ?? null
}

export type AuthorizeRoomJoinResult =
  | {
      ok: true
      role: ParticipantRole
      participantIdentity: string
      previewDurationSeconds?: number
      inWaitingRoom?: boolean
    }
  | {
      ok: false
      status: number
      error: string
    }

export async function resolveRequestUser(
  req: { user?: unknown },
  config: Pick<ResolvedLiveKitConfig, 'resolveUser'>,
): Promise<LiveKitRoleUser | null> {
  if (req?.user) {
    return req.user as LiveKitRoleUser
  }
  if (typeof config.resolveUser === 'function') {
    const resolved = await config.resolveUser(req)
    return resolved ?? null
  }
  return null
}

export async function authorizeRoomJoin(options: {
  payload: BasePayload
  user: LiveKitRoleUser | null | undefined
  room: Record<string, unknown>
  password?: string
  requestedRole?: ParticipantRole
  config: ResolvedLiveKitConfig
}): Promise<AuthorizeRoomJoinResult> {
  const { payload, user, room, password, requestedRole, config } = options

  if (!config.enabled) {
    return { ok: false, status: 503, error: 'LiveKit is currently disabled.' }
  }

  if (room.status === 'ended') {
    return { ok: false, status: 410, error: 'This room has ended.' }
  }

  if (room.status === 'cancelled') {
    return { ok: false, status: 410, error: 'This room has been cancelled.' }
  }

  const hostOrAdmin = isRoomHostOrAdmin(user, room, config)
  const presenter = isRoomPresenter(user, room)

  if (room.status === 'scheduled' && !hostOrAdmin) {
    return {
      ok: false,
      status: 403,
      error:
        'This room is scheduled and has not started yet. Please wait for the host to start the meeting.',
    }
  }

  const access = typeof room.access === 'string' ? room.access : 'public'
  let previewDurationSeconds: number | undefined

  if (access === 'members_only' && !user) {
    return { ok: false, status: 401, error: 'Authentication required to join this room.' }
  }

  if (access === 'roles_only') {
    if (!user) {
      return { ok: false, status: 401, error: 'Authentication required to join this room.' }
    }
    if (!hostOrAdmin && !presenter) {
      const allowedRoles = Array.isArray(room.allowedRoles)
        ? room.allowedRoles.filter((r): r is string => typeof r === 'string')
        : []
      const userRoles = getUserRoles(user)
      if (!userRoles.some((r) => allowedRoles.includes(r))) {
        return { ok: false, status: 403, error: 'You do not have the required role to join this room.' }
      }
    }
  }

  if (access === 'ticketed' && !hostOrAdmin && !presenter) {
    if (!user) {
      return { ok: false, status: 401, error: 'Authentication required to verify ticket access.' }
    }
    const ticket = await verifyTicketAccess({
      userId: String(user.id),
      roomId: String(room.id),
      payload,
      user,
      room,
      config,
    })
    previewDurationSeconds = ticket.previewDurationSeconds ?? 0
    if (!ticket.hasAccess) {
      return { ok: false, status: 403, error: 'A valid ticket is required to join this room.' }
    }
  }

  const storedPassword = typeof room.password === 'string' ? room.password : ''
  if (storedPassword && !hostOrAdmin) {
    const candidatePassword = typeof password === 'string' ? password : ''
    if (!candidatePassword || !verifyRoomPassword(candidatePassword, storedPassword)) {
      return { ok: false, status: 403, error: 'Invalid or missing room password.' }
    }
  }

  let effectiveRole: ParticipantRole
  if (hostOrAdmin) {
    if (
      requestedRole === 'presenter' ||
      requestedRole === 'participant' ||
      requestedRole === 'viewer'
    ) {
      effectiveRole = requestedRole
    } else {
      effectiveRole = 'host'
    }
  } else if (presenter) {
    if (requestedRole === 'participant' || requestedRole === 'viewer') {
      effectiveRole = requestedRole
    } else {
      effectiveRole = 'presenter'
    }
  } else if (room.roomType === 'stream') {
    effectiveRole = 'viewer'
  } else {
    effectiveRole = 'participant'
  }

  const participantIdentity = user ? `user_${user.id}` : `guest_${randomUUID()}`
  const roomSettings = room.settings as { enableWaitingRoom?: boolean } | undefined
  const inWaitingRoom =
    Boolean(roomSettings?.enableWaitingRoom) && !hostOrAdmin && !presenter

  return {
    ok: true,
    role: effectiveRole,
    participantIdentity,
    ...(previewDurationSeconds !== undefined ? { previewDurationSeconds } : {}),
    ...(inWaitingRoom ? { inWaitingRoom: true } : {}),
  }
}
