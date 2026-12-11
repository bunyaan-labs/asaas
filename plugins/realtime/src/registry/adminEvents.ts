export interface AdminNotificationConfig {
  eventType: string
  prefKey: string
  label: { en: string; ar: string }
  defaultValue?: boolean
}

/**
 * Baseline system admin notification preferences.
 * Consumer applications and ecosystem plugins (such as `@bunyaan/asaas`) can extend
 * this registry with domain-specific events via `registerAdminNotificationEvents()`
 * or `realtimePlugin({ adminEvents: [...] })`.
 */
export const adminNotificationsConfig: AdminNotificationConfig[] = [
  {
    eventType: 'SYSTEM_ALERT',
    prefKey: 'systemAlert',
    label: { en: 'System Alerts', ar: 'تنبيهات النظام' },
    defaultValue: true,
  },
]

/**
 * Registers additional admin notification preference checkboxes into the runtime config.
 */
export function registerAdminNotificationEvents(events: AdminNotificationConfig[]): void {
  for (const cfg of events) {
    const existingIdx = adminNotificationsConfig.findIndex(
      (e) => e.eventType === cfg.eventType || e.prefKey === cfg.prefKey,
    )
    if (existingIdx !== -1) {
      adminNotificationsConfig[existingIdx] = cfg
    } else {
      adminNotificationsConfig.push(cfg)
    }
  }
}
