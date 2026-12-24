'use server'
import { isRoomHostOrAdmin, resolveRoomBySlugOrName } from '../services/authz.service'
import { muteParticipantTrack } from '../services/room.service'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function muteParticipantAction(options: {
  roomSlug: string
  identity: string
  trackSid: string
  muted?: boolean
}) {
  const { roomSlug, identity, trackSid, muted = true } = options
  const { payload, user, config } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const room = await resolveRoomBySlugOrName(payload, roomSlug)
  if (!room) throw new Error(`Room not found: ${roomSlug}`)
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new Error('Forbidden: only the room host or an admin can mute participants.')
  }
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  await muteParticipantTrack(room.livekitRoomName as string, identity, trackSid, muted, payload)
  return { muted }
}
