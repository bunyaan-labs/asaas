import type { Payload } from 'payload'
import { dispatchEventAsync } from '../dispatcher/dispatchEvent'
import type { NotificationEvent } from '../types'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'

export interface DispatchRealtimeArgs {
  payload: Payload
  event: NotificationEvent
  gatewayOverride?: string
}

export interface DispatchRealtimeResult {
  success: boolean
  error?: string
}

export async function dispatchRealtime(args: DispatchRealtimeArgs): Promise<DispatchRealtimeResult> {
  const { payload, event, gatewayOverride } = args

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.realtime === false) {
      logChannelWarning(payload, 'realtime', 'Realtime channel is disabled in plugin options.', {
        event: event.event,
      })
      return { success: false, error: 'Realtime channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(payload, 'realtime', 'Notifications are globally disabled in NotificationSettings.', {
        event: event.event,
      })
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.wsEnabled === false) {
      logChannelWarning(payload, 'realtime', 'WebSocket channel is disabled in NotificationSettings.', {
        event: event.event,
      })
      return { success: false, error: 'WebSocket channel disabled in settings' }
    }

    await dispatchEventAsync(payload, event, { saasGatewayUrl: gatewayOverride })
    return { success: true }
  } catch (err: unknown) {
    const errorMsg = logChannelError(payload, 'realtime', 'Realtime dispatch failed', err, {
      event: event.event,
    })
    return { success: false, error: errorMsg }
  }
}
