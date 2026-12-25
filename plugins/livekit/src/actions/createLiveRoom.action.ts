'use server'
import { createAndProvisionLiveRoom } from '../services/room.service'
import type { RoomType, RoomAccess } from '../types'
import { getAuthenticatedActionContext } from './_actionAuth'

export interface CreateLiveRoomInput {
  title: string
  slug?: string
  roomType?: RoomType
  access?: RoomAccess
  allowedRoles?: string[]
  password?: string
  scheduledStart?: string
  scheduledEnd?: string
  settings?: {
    maxParticipants?: number
    isRecordingEnabled?: boolean
    enableChat?: boolean
    enableScreenShare?: boolean
    muteOnEntry?: boolean
    autoEndIdleMinutes?: number
  }
  hostUserId?: string
  locale?: string
}

export async function createLiveRoomAction(input: CreateLiveRoomInput) {
  const { payload, user, config } = await getAuthenticatedActionContext()
  return createAndProvisionLiveRoom({
    ...input,
    payload,
    user,
    config,
  })
}
