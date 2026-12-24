'use server'
import { isRoomHostOrAdmin } from '../services/authz.service'
import { deleteLiveKitRoom } from '../services/room.service'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function endLiveRoomAction(roomId: string) {
  const { payload, user, config } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const room = (await payload.findByID({
    collection: 'live-rooms' as any,
    id: roomId,
    depth: 0,
    overrideAccess: true,
  })) as Record<string, unknown> | null
  if (!room) throw new Error('Room not found')
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new Error('Forbidden: only the room host or an admin can end this room.')
  }

  if (room.livekitRoomName) {
    try {
      await deleteLiveKitRoom(room.livekitRoomName as string, payload)
    } catch {
      /* already ended */
    }
  }

  return payload.update({
    collection: 'live-rooms' as any,
    id: roomId,
    data: { status: 'ended' } as any,
    overrideAccess: true,
  })
}
