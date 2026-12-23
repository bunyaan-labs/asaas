'use server'
import { removeParticipant } from '../services/room.service'

export async function kickParticipantAction(options: { roomSlug: string; identity: string }) {
  await removeParticipant(options.roomSlug, options.identity)
  return { kicked: true }
}
