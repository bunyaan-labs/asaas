'use server'
import { endLiveRoom } from '../services/room.service'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function endLiveRoomAction(roomId: string) {
  const { payload, user, config, ipAddress, userAgent } = await getAuthenticatedActionContext()
  return endLiveRoom({
    payload,
    user,
    roomIdOrSlug: roomId,
    config,
    ipAddress,
    userAgent,
  })
}
