'use server'
import { isRoomHostOrAdmin, resolveRoomBySlugOrName } from '../services/authz.service'
import { startMultistreamEgress, stopEgress } from '../services/egress.service'
import type { SimulcastPlatform } from '../types'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function startMultistreamAction(options: {
  roomSlug: string
  destinations: Array<{ platform: SimulcastPlatform; rtmpUrl: string; streamKey: string }>
}) {
  const { payload, user, config } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const room = await resolveRoomBySlugOrName(payload, options.roomSlug)
  if (!room) throw new Error(`Room not found: ${options.roomSlug}`)
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new Error('Forbidden: only the room host or an admin can start multistreaming.')
  }
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  return startMultistreamEgress({
    roomSlug: room.livekitRoomName as string,
    destinations: options.destinations,
    payload,
  })
}

export async function stopMultistreamAction(egressId: string, roomSlug?: string) {
  const { payload, user, config } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  let allowed = config.isAdmin(user) || config.isEditor(user)
  if (!allowed && roomSlug) {
    const room = await resolveRoomBySlugOrName(payload, roomSlug)
    allowed = isRoomHostOrAdmin(user, room, config)
  }
  if (!allowed) {
    throw new Error('Forbidden: only the room host, an editor, or an admin can stop multistreaming.')
  }

  await stopEgress(egressId, payload)
  return { stopped: true }
}
