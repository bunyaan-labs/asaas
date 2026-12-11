import 'only-server'
import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'
import { ToolUserError } from '../errors'

export interface ResolveScheduleOptions {
  maxHorizonDays: number
}

export interface ResolvedSchedule {
  at: Date
  timezone: string
  display: string
}

/**
 * Validates and resolves a scheduled time from an ISO string.
 *
 * - Rejects invalid date strings
 * - Rejects times in the past (or under 1 minute away)
 * - Rejects times beyond the configured horizon
 * - Returns a formatted display string with timezone
 */
export function resolveSchedule(
  iso: string,
  timezone: string,
  opts: ResolveScheduleOptions,
): ResolvedSchedule {
  const at = new Date(iso)

  if (Number.isNaN(at.getTime())) {
    throw new ToolUserError('Invalid date/time')
  }

  const now = Date.now()

  if (at.getTime() < now + 60_000) {
    throw new ToolUserError(
      'That time is in the past (or under 1 minute away). Please pick a later time.',
    )
  }

  if (at.getTime() > now + opts.maxHorizonDays * 86_400_000) {
    throw new ToolUserError(`Schedules are limited to ${opts.maxHorizonDays} days ahead.`)
  }

  const local = new TZDate(at, timezone)
  const display = format(local, 'EEE d MMM yyyy, HH:mm') + ` (${timezone})`

  return { at, timezone, display }
}
