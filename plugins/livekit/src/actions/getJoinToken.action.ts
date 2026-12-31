'use server'
import { generateToken } from '../services/token.service'
import {
  authorizeRoomJoin,
  isRoomHostOrAdmin,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import { markLiveRoomAsLiveIfScheduled } from '../services/room.service'
import { writeLiveAuditLog } from '../services/audit.service'
import type { ParticipantRole, TokenResponse } from '../types'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function getJoinTokenAction(options: {
  roomSlug: string
  participantName?: string
  password?: string
  role?: ParticipantRole
}): Promise<TokenResponse> {
  const { roomSlug, participantName, password, role } = options
  const { payload, user, config, ipAddress, userAgent } = await getAuthenticatedActionContext()

  const room = await resolveRoomBySlugOrName(payload, roomSlug, { internalRead: true })
  if (!room) throw new Error(`Room not found: ${roomSlug}`)
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  const authz = await authorizeRoomJoin({
    payload,
    user,
    room,
    password,
    requestedRole: role,
    config,
  })

  if (!authz.ok) {
    await writeLiveAuditLog({
      payload,
      eventType: 'access_denied',
      roomId: room.id as string | number,
      userId: user?.id,
      ipAddress,
      userAgent,
      metadata: { reason: authz.error, roomSlug },
    })
    throw new Error(authz.error)
  }

  const userRecord = user as { name?: string; email?: string } | null
  const resolvedName =
    (typeof participantName === 'string' && participantName.trim()) ||
    userRecord?.name ||
    userRecord?.email ||
    'Guest'

  if (room.status === 'scheduled' && isRoomHostOrAdmin(user, room, config)) {
    await markLiveRoomAsLiveIfScheduled({ payload, room })
  }

  return generateToken({
    roomSlug: room.livekitRoomName as string,
    participantName: resolvedName,
    participantIdentity: authz.participantIdentity,
    role: authz.role,
    configOverride: config,
    restrictedToWaitingRoom: authz.inWaitingRoom,
  })
}
