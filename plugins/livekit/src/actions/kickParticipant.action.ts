'use server'
import { writeLiveAuditLog } from '../services/audit.service'
import { isRoomHostOrAdmin, resolveRoomBySlugOrName } from '../services/authz.service'
import { removeParticipant } from '../services/room.service'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function kickParticipantAction(options: { roomSlug: string; identity: string }) {
  const { payload, user, config, ipAddress, userAgent } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const room = await resolveRoomBySlugOrName(payload, options.roomSlug)
  if (!room) throw new Error(`Room not found: ${options.roomSlug}`)
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new Error('Forbidden: only the room host or an admin can remove participants.')
  }
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  await removeParticipant(room.livekitRoomName as string, options.identity, payload)
  await writeLiveAuditLog({
    payload,
    eventType: 'participant_removed',
    roomId: room.id as string | number,
    userId: user.id,
    participantIdentity: options.identity,
    ipAddress,
    userAgent,
  })
  return { kicked: true }
}
