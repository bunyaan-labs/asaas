import type { Payload } from 'payload'
import type { NotificationCategory, NotificationChannel } from '../types'
import { logChannelWarning } from '../utils/logger'

export interface QuietHoursConfig {
  enabled?: boolean
  startHour?: number
  endHour?: number
  timezoneOffsetMinutes?: number
}

export interface CategoryPreferenceEntry {
  category: NotificationCategory
  inApp?: boolean
  email?: boolean
  push?: boolean
  sms?: boolean
  whatsapp?: boolean
  telegram?: boolean
}

export interface ChannelResolutionArgs {
  payload: Payload
  userId?: string
  event: string
  category?: NotificationCategory
  requestedChannels: NotificationChannel[]
  critical?: boolean
  now?: Date
}

function channelToPrefField(channel: NotificationChannel): keyof CategoryPreferenceEntry | null {
  switch (channel) {
    case 'in-app':
    case 'realtime':
    case 'socket':
    case 'alert':
      return 'inApp'
    case 'email':
      return 'email'
    case 'push':
      return 'push'
    case 'sms':
      return 'sms'
    case 'whatsapp':
      return 'whatsapp'
    case 'telegram':
    case 'apprise':
      return 'telegram'
    default:
      return null
  }
}

/**
 * Checks whether the current local time falls inside the user's configured quiet hours.
 * Correctly handles ranges that cross midnight (e.g. startHour: 22 -> endHour: 8).
 */
export function isWithinQuietHours(quietHours?: QuietHoursConfig | null, now = new Date()): boolean {
  if (!quietHours?.enabled) return false
  const start = typeof quietHours.startHour === 'number' ? quietHours.startHour : 22
  const end = typeof quietHours.endHour === 'number' ? quietHours.endHour : 7
  if (start === end) return false

  const offsetMs = (quietHours.timezoneOffsetMinutes ?? 0) * 60_000
  const adjusted = new Date(now.getTime() + offsetMs)
  const hour = adjusted.getUTCHours()

  if (start < end) {
    return hour >= start && hour < end
  }
  return hour >= start || hour < end
}

/**
 * Filters `requestedChannels` based on a user's `notification-preferences` record:
 * - Honors `critical: true` bypass (security / OTP / password resets are never suppressed).
 * - Checks category × channel opt-outs (`categories` array on `notification-preferences`).
 * - Checks quiet hours (suppressing disruptive push/sms/whatsapp/telegram during quiet hours).
 * - Fails open cleanly if `notification-preferences` does not exist or cannot be queried.
 */
export async function resolveAllowedChannels(
  args: ChannelResolutionArgs,
): Promise<NotificationChannel[]> {
  const { payload, userId, event, category, requestedChannels, critical, now } = args

  if (critical || !userId || typeof (payload as any)?.find !== 'function') {
    return requestedChannels
  }

  try {
    const res = await (payload as any)
      .find({
        collection: 'notification-preferences',
        where: { user: { equals: userId } },
        limit: 1,
        overrideAccess: true,
      })
      .catch(() => null)

    const prefDoc = res?.docs?.[0]
    if (!prefDoc) {
      return requestedChannels
    }

    // Legacy group object check (`preferences[prefKey] === false`)
    if (prefDoc.preferences && typeof prefDoc.preferences === 'object' && !Array.isArray(prefDoc.preferences)) {
      const normalizedKey = event.toLowerCase().replace(/[^a-z0-9]+/g, '_')
      if (prefDoc.preferences[normalizedKey] === false || prefDoc.preferences[event] === false) {
        logChannelWarning(
          payload,
          'router',
          `User "${userId}" disabled notifications for "${event}" in NotificationPreferences.`,
        )
        return []
      }
    }

    // Optional array-based event rule check
    if (Array.isArray(prefDoc.preferences)) {
      const eventRule = prefDoc.preferences.find(
        (rule: any) =>
          Array.isArray(rule?.events) && rule.events.includes(event),
      )
      if (eventRule && Array.isArray(eventRule.channels) && eventRule.channels.length === 0) {
        logChannelWarning(
          payload,
          'router',
          `User "${userId}" opted out of event "${event}" in NotificationPreferences.`,
        )
        return []
      }
    }

    const inQuietHours = isWithinQuietHours(prefDoc.quietHours, now)
    const categoryRule: CategoryPreferenceEntry | undefined =
      category && Array.isArray(prefDoc.categories)
        ? prefDoc.categories.find((c: any) => c?.category === category)
        : undefined

    const filtered: NotificationChannel[] = []
    for (const channel of requestedChannels) {
      // Quiet hours suppress disruptive external ping channels for non-critical events
      if (
        inQuietHours &&
        (channel === 'push' || channel === 'sms' || channel === 'whatsapp' || channel === 'telegram')
      ) {
        logChannelWarning(
          payload,
          channel,
          `Suppressed "${channel}" for user "${userId}" due to configured quiet hours.`,
          { event },
        )
        continue
      }

      if (categoryRule) {
        const key = channelToPrefField(channel)
        if (key && categoryRule[key] === false) {
          logChannelWarning(
            payload,
            channel,
            `User "${userId}" opted out of "${channel}" for category "${category}".`,
            { event },
          )
          continue
        }
      }

      filtered.push(channel)
    }

    return filtered
  } catch {
    return requestedChannels
  }
}
