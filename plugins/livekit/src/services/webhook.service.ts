import 'only-server'
import { WebhookReceiver } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'

export async function verifyAndParseWebhook(
  body: string,
  authHeader: string | null,
  payload?: BasePayload,
) {
  const config = await resolveRuntimeLiveKitConfig(payload)
  const signingSecret = config.webhookSecret || config.apiSecret
  if (!config.apiKey || !signingSecret) {
    throw new Error(
      '[@bunyaan/payload-livekit] Webhook signing credentials not configured — cannot verify webhook.',
    )
  }

  const receiver = new WebhookReceiver(config.apiKey, signingSecret)
  const event = await receiver.receive(body, authHeader ?? '')
  return event
}

/**
 * Map LiveKit webhook event names to live-rooms status values.
 */
export function resolveRoomStatusFromEvent(eventName: string): 'live' | 'ended' | null {
  switch (eventName) {
    case 'room_started':
      return 'live'
    case 'room_finished':
      return 'ended'
    default:
      return null
  }
}
