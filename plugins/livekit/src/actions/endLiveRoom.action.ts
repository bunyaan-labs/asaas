'use server'
import { getPayload } from 'payload'
import { deleteLiveKitRoom } from '../services/room.service'

export async function endLiveRoomAction(roomId: string) {
  const config = await import('@payload-config')
  const payload = await getPayload({ config: config.default as any })

  const room = await payload.findByID({ collection: 'live-rooms', id: roomId })
  if (!room) throw new Error('Room not found')

  if (room.livekitRoomName) {
    try { await deleteLiveKitRoom(room.livekitRoomName as string) } catch { /* already ended */ }
  }

  return payload.update({ collection: 'live-rooms', id: roomId, data: { status: 'ended' } })
}
