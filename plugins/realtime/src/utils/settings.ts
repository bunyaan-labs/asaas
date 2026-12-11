import type { Payload } from 'payload'
import type { NotificationSettingsData } from '../types'
import { getNotificationsConfig, type NotificationsPluginConfig } from './config'

export interface ResolvedSettingsContext {
  settings: NotificationSettingsData | null
  pluginConfig: NotificationsPluginConfig
}

/**
 * Safely reads `NotificationSettings` Global and plugin config without throwing.
 * Works cleanly even when called with partial mock Payload objects in unit tests.
 */
export async function readNotificationSettings(
  payload?: Payload,
): Promise<ResolvedSettingsContext> {
  const pluginConfig = getNotificationsConfig(payload)

  if (!payload || typeof (payload as any).findGlobal !== 'function') {
    return { settings: null, pluginConfig }
  }

  try {
    const doc = await (payload as any).findGlobal({
      slug: pluginConfig.settingsGlobal,
      overrideAccess: true,
    })
    return {
      settings: (doc as NotificationSettingsData | null) ?? null,
      pluginConfig,
    }
  } catch {
    return { settings: null, pluginConfig }
  }
}
