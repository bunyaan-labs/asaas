'use server'
import { muteParticipantTrack } from '../services/room.service'

export async function muteParticipantAction(options: {
  roomSlug: string
  identity: string
  trackSid: string
  muted?: boolean
}) {
  const { roomSlug, identity, trackSid, muted = true } = options
  await muteParticipantTrack(roomSlug, identity, trackSid, muted)
  return { muted }
}
