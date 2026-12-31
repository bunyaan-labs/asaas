import 'only-server'
import { WebhookReceiver } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { getLiveKitNotConfiguredMessage, resolveRuntimeLiveKitConfig } from '../config'

export async function verifyAndParseWebhook(
  body: string,
  authHeader: string | null,
  payload?: BasePayload,
) {
  const config = await resolveRuntimeLiveKitConfig(payload)
  const signingSecret = config.webhookSecret || config.apiSecret
  if (!config.apiKey || !signingSecret) {
    throw new Error(getLiveKitNotConfiguredMessage(config))
  }

  const receiver = new WebhookReceiver(config.apiKey, signingSecret)
  const event = await receiver.receive(body, authHeader ?? '')
  return event
}

/**
 * Map LiveKit webhook event names to live-rooms status values.
 */
export function resolveRoomStatusFromEvent(
  eventName: string,
  room?: { roomType?: string; status?: string } | null,
): 'live' | 'ended' | null {
  switch (eventName) {
    case 'room_started':
      if (room?.status === 'ended' || room?.status === 'cancelled') return null
      return 'live'
    case 'room_finished':
      // Only 1:1 calls auto-end when the SFU room empties.
      // Conferences, streams, and audio rooms stay live until the host explicitly clicks "End for All".
      if (room && room.roomType !== 'call') return null
      if (room?.status === 'ended' || room?.status === 'cancelled') return null
      return 'ended'
    default:
      return null
  }
}
