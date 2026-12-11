import type { Option } from 'payload'

/**
 * Standard IANA timezones list.
 * Includes UTC at the top, followed by all timezones supported by the runtime environment.
 */
export function getTimezoneSelectOptions(): Option[] {
  const timezonesSet = new Set<string>()

  // Always include UTC first
  timezonesSet.add('UTC')

  if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
    try {
      const ianaList = Intl.supportedValuesOf('timeZone')
      for (const tz of ianaList) {
        timezonesSet.add(tz)
      }
    } catch {
      // Fallback below
    }
  }

  // Fallback list of major worldwide timezones if Intl.supportedValuesOf is unavailable
  if (timezonesSet.size <= 1) {
    const fallbackList = [
      'Europe/London',
      'Europe/Dublin',
      'Europe/Paris',
      'Europe/Berlin',
      'Europe/Madrid',
      'Europe/Rome',
      'Europe/Amsterdam',
      'Europe/Brussels',
      'Europe/Stockholm',
      'Europe/Vienna',
      'Europe/Warsaw',
      'Europe/Athens',
      'Europe/Helsinki',
      'Europe/Istanbul',
      'Europe/Moscow',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'America/Phoenix',
      'America/Anchorage',
      'America/Honolulu',
      'America/Toronto',
      'America/Vancouver',
      'America/Montreal',
      'America/Mexico_City',
      'America/Bogota',
      'America/Lima',
      'America/Santiago',
      'America/Buenos_Aires',
      'America/Sao_Paulo',
      'Asia/Riyadh',
      'Asia/Dubai',
      'Asia/Kuwait',
      'Asia/Qatar',
      'Asia/Bahrain',
      'Asia/Muscat',
      'Asia/Amman',
      'Asia/Beirut',
      'Asia/Jerusalem',
      'Asia/Damascus',
      'Asia/Baghdad',
      'Asia/Tehran',
      'Asia/Karachi',
      'Asia/Kolkata',
      'Asia/Dhaka',
      'Asia/Bangkok',
      'Asia/Jakarta',
      'Asia/Singapore',
      'Asia/Kuala_Lumpur',
      'Asia/Hong_Kong',
      'Asia/Shanghai',
      'Asia/Tokyo',
      'Asia/Seoul',
      'Australia/Sydney',
      'Australia/Melbourne',
      'Australia/Brisbane',
      'Australia/Adelaide',
      'Australia/Perth',
      'Pacific/Auckland',
      'Pacific/Fiji',
      'Africa/Cairo',
      'Africa/Johannesburg',
      'Africa/Lagos',
      'Africa/Nairobi',
      'Africa/Casablanca',
    ]
    for (const tz of fallbackList) {
      timezonesSet.add(tz)
    }
  }

  const now = new Date()
  return Array.from(timezonesSet).map((tz) => {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        timeZoneName: 'shortOffset',
      })
      const parts = formatter.formatToParts(now)
      const offset = parts.find((p) => p.type === 'timeZoneName')?.value || ''
      return {
        label: `${tz.replace(/_/g, ' ')}${offset ? ` (${offset})` : ''}`,
        value: tz,
      }
    } catch {
      return {
        label: tz.replace(/_/g, ' '),
        value: tz,
      }
    }
  })
}

export const timezoneOptions: Option[] = getTimezoneSelectOptions()
export const DEFAULT_TIMEZONE = 'Europe/London'

