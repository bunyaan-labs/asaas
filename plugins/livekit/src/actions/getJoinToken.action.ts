'use server'
import { getPayload } from 'payload'
import { generateToken } from '../services/token.service'
import type { ParticipantRole, TokenResponse } from '../types'

export async function getJoinTokenAction(options: {
  roomSlug: string
  participantName: string
  userId?: string
  role?: ParticipantRole
}): Promise<TokenResponse> {
  const { roomSlug, participantName, userId, role } = options

  // Lazy-load Payload to avoid import issues in server actions
  const config = await import('@payload-config')
  const payload = await getPayload({ config: config.default as any })

  const rooms = await payload.find({
    collection: 'live-rooms',
    where: { slug: { equals: roomSlug } },
    limit: 1,
  })

  const room = rooms.docs[0]
  if (!room) throw new Error(`Room not found: ${roomSlug}`)
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  return generateToken({
    roomSlug: room.livekitRoomName as string,
    participantName,
    participantIdentity: userId,
    role: role ?? 'participant',
  })
}
