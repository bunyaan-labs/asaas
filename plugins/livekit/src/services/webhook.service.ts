import 'only-server'
import { WebhookReceiver } from 'livekit-server-sdk'
import { getResolvedConfig } from '../config'

export async function verifyAndParseWebhook(
  body: string,
  authHeader: string | null,
) {
  const config = getResolvedConfig()
  if (!config.webhookSecret) {
    throw new Error('[@bunyaan/payload-livekit] webhookSecret not configured — cannot verify webhook.')
  }

  const receiver = new WebhookReceiver(config.apiKey, config.apiSecret)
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
