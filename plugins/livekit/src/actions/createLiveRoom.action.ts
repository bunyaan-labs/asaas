'use server'
import { getPayload } from 'payload'
import { createLiveKitRoom } from '../services/room.service'
import type { RoomType, RoomAccess } from '../types'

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
  hostUserId: string
  locale?: string
}

export async function createLiveRoomAction(input: CreateLiveRoomInput) {
  const config = await import('@payload-config')
  const payload = await getPayload({ config: config.default as any })
  const { title, roomType = 'conference', access = 'public', settings = {}, hostUserId, locale = 'en' } = input

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now()
  const livekitRoomName = `lk_${slug}`

  const room = await payload.create({
    collection: 'live-rooms',
    data: {
      title: { [locale]: title } as any,
      slug,
      roomType,
      status: 'scheduled',
      access,
      host: hostUserId,
      settings: {
        maxParticipants: settings.maxParticipants ?? 50,
        isRecordingEnabled: settings.isRecordingEnabled ?? false,
        enableChat: settings.enableChat ?? true,
        enableScreenShare: settings.enableScreenShare ?? true,
        muteOnEntry: settings.muteOnEntry ?? false,
        autoEndIdleMinutes: settings.autoEndIdleMinutes ?? 15,
      },
      livekitRoomName,
    },
  })

  await createLiveKitRoom(livekitRoomName, { maxParticipants: settings.maxParticipants })
  return room
}
