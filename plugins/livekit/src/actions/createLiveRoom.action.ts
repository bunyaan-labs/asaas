'use server'
import { createLiveKitRoom } from '../services/room.service'
import type { RoomType, RoomAccess } from '../types'
import { getAuthenticatedActionContext } from './_actionAuth'

export interface CreateLiveRoomInput {
  title: string
  roomType?: RoomType
  access?: RoomAccess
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
  if (!user) throw new Error('Unauthorized')
  if (!config.isAdmin(user) && !config.isEditor(user)) {
    throw new Error('Forbidden: only admins or editors can create rooms.')
  }

  const { title, roomType = 'conference', access = 'public', settings = {}, locale = 'en' } = input
  // Only admins can assign another user as host
  const effectiveHostId =
    config.isAdmin(user) && input.hostUserId ? String(input.hostUserId) : String(user.id)

  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    Date.now()
  const livekitRoomName = `lk_${slug}`

  const room = await payload.create({
    collection: 'live-rooms' as any,
    overrideAccess: true,
    data: {
      title: { [locale]: title } as any,
      slug,
      roomType,
      status: 'scheduled',
      access,
      host: effectiveHostId,
      settings: {
        maxParticipants: settings.maxParticipants ?? 50,
        isRecordingEnabled: settings.isRecordingEnabled ?? false,
        enableChat: settings.enableChat ?? true,
        enableScreenShare: settings.enableScreenShare ?? true,
        muteOnEntry: settings.muteOnEntry ?? false,
        autoEndIdleMinutes: settings.autoEndIdleMinutes ?? 15,
      },
      livekitRoomName,
    } as any,
  })

  await createLiveKitRoom(livekitRoomName, {
    maxParticipants: settings.maxParticipants,
    payload,
  })
  return room
}
