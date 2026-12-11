import crypto from 'node:crypto'
import type { Payload } from 'payload'
import { getNotificationsConfig } from '../utils/config'
import { logChannelError, logChannelWarning } from '../utils/logger'

export interface OutboundWebhookPayload {
  event: string
  status: 'sent' | 'partial' | 'failed'
  channels: string[]
  results?: Record<string, unknown>
  timestamp: string
}

/**
 * Signs and dispatches an outbound delivery-status webhook to the configured URL
 * (`webhooks.outboundUrl` or `OUTBOUND_WEBHOOK_URL`). Fails silently with a warning log.
 */
export async function dispatchOutboundWebhook(
  payload: Payload,
  body: OutboundWebhookPayload,
): Promise<{ success: boolean; status?: number }> {
  const pluginConfig = getNotificationsConfig(payload)
  const targetUrl = pluginConfig.webhooks?.outboundUrl || process.env.NOTIFICATIONS_OUTBOUND_WEBHOOK_URL

  if (!targetUrl) {
    return { success: false }
  }

  try {
    const serialized = JSON.stringify(body)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Bunyaan-Event': body.event,
    }

    const secret = pluginConfig.webhooks?.outboundSecret || process.env.NOTIFICATIONS_WEBHOOK_SECRET
    if (secret) {
      const signature = crypto
        .createHmac('sha256', secret)
        .update(serialized)
        .digest('hex')
      headers['X-Bunyaan-Signature'] = `sha256=${signature}`
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: serialized,
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      logChannelWarning(payload, 'webhook', `Outbound webhook returned HTTP ${res.status}`, {
        url: targetUrl,
        event: body.event,
      })
      return { success: false, status: res.status }
    }

    return { success: true, status: res.status }
  } catch (err: unknown) {
    logChannelError(payload, 'webhook', 'Outbound webhook delivery failed', err, {
      url: targetUrl,
      event: body.event,
    })
    return { success: false }
  }
}
