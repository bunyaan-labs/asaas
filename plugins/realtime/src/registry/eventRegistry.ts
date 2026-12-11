import { adminNotificationsConfig, type AdminNotificationConfig } from './adminEvents'

export type NotificationChannel =
  | 'realtime'
  | 'socket'
  | 'in-app'
  | 'email'
  | 'sms'
  | 'push'
  | 'whatsapp'
  | 'telegram'
  | 'apprise'
  | 'database'
  | 'alert'

export type NotificationCategory =
  | 'orders'
  | 'bookings'
  | 'security'
  | 'marketing'
  | 'social'
  | 'gamification'
  | 'system'
  | (string & {})

export interface EventDefinition {
  eventType: string
  prefKey?: string
  category?: NotificationCategory
  label?: { en: string; ar: string }
  channels: NotificationChannel[]
  defaultValue?: boolean
  critical?: boolean
  subject?: (data: any, locale?: string) => string
}

export class EventRegistry {
  private events: Map<string, EventDefinition> = new Map()

  constructor(initialEvents?: EventDefinition[]) {
    // Seed with baseline system admin events only
    adminNotificationsConfig.forEach((cfg) => {
      this.events.set(cfg.eventType, {
        eventType: cfg.eventType,
        prefKey: cfg.prefKey,
        category: 'system',
        label: cfg.label,
        defaultValue: cfg.defaultValue ?? true,
        channels: ['email', 'realtime', 'alert'],
      })
    })

    if (initialEvents && initialEvents.length > 0) {
      initialEvents.forEach((ev) => this.register(ev))
    }
  }

  public register(def: EventDefinition): void {
    this.events.set(def.eventType, def)
  }

  public registerMany(defs: EventDefinition[]): void {
    for (const def of defs) {
      this.register(def)
    }
  }

  public get(eventType: string): EventDefinition | undefined {
    return this.events.get(eventType)
  }

  public getAll(): EventDefinition[] {
    return Array.from(this.events.values())
  }

  public getAdminConfig(): AdminNotificationConfig[] {
    return Array.from(this.events.values())
      .filter((e) => Boolean(e.prefKey && e.label))
      .map((e) => ({
        eventType: e.eventType,
        prefKey: e.prefKey!,
        label: e.label!,
        defaultValue: e.defaultValue ?? true,
      }))
  }
}

/**
 * Module-level event registry singleton.
 *
 * @deprecated Prefer passing `events` via `PluginOptions` or reading from
 * `getEventRegistryFromPayload(payload)` in request handlers.
 */
export const eventRegistry = new EventRegistry()

/**
 * Registers a custom notification event in the module-level registry.
 */
export function registerNotificationEvent(def: EventDefinition): void {
  eventRegistry.register(def)
}

/**
 * Registers multiple notification events in the module-level registry.
 */
export function registerNotificationEvents(defs: EventDefinition[]): void {
  eventRegistry.registerMany(defs)
}
