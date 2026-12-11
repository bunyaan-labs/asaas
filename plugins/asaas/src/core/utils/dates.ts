/**
 * Returns a string date in YYYY-MM-DD format (UTC).
 */
export const toYmdUTC = (d: Date): string => {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Returns a string date in YYYY-MM-DD format (local time).
 */
export const toYmdLocal = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Returns a string date in YYYY-MM format (UTC).
 */
export const toMonthUTC = (d: Date): string => {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * Returns a new Date object set to the beginning of the UTC day (00:00:00.000).
 */
export const startOfUTCDay = (d: Date): Date => {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0))
}

/**
 * Returns a new Date object set to the beginning of the UTC week (Monday 00:00:00.000).
 */
export const startOfUTCWeek = (d: Date): Date => {
  const day = d.getUTCDay() // 0..6 (Sun..Sat)
  const diff = (day + 6) % 7 // days since Monday
  const sod = startOfUTCDay(d)
  return new Date(sod.getTime() - diff * 24 * 60 * 60 * 1000)
}

/**
 * Returns a new Date object set to the beginning of the UTC hour (XX:00:00.000).
 */
export const startOfUTCHour = (d: Date): Date => {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), 0, 0, 0),
  )
}

/** Milliseconds in one day. */
export const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Returns a new Date that is `days` days before the given date.
 */
export const subtractDays = (d: Date, days: number): Date => {
  return new Date(d.getTime() - days * DAY_MS)
}

/**
 * Returns a string date in YYYY-WW (Year-Week) format (UTC).
 */
export const toWeekUTC = (date: Date): string => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

/**
 * Returns a string date in YYYY-WW (Year-Week) format (local time).
 */
export const toWeekLocal = (date: Date): string => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayNum = d.getDay() || 7
  d.setDate(d.getDate() + 4 - dayNum)
  const yearStart = new Date(d.getFullYear(), 0, 1)
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

/**
 * Helper to calculate the start date of a given period
 */
export const getPeriodStartDate = (
  period: 'all_time' | 'monthly' | 'weekly' | 'daily',
): Date | null => {
  const now = new Date()
  switch (period) {
    case 'daily': {
      const d = new Date(now)
      d.setHours(0, 0, 0, 0)
      return d
    }
    case 'weekly': {
      const d = new Date(now)
      const day = d.getDay()
      const diff = d.getDate() - day + (day === 0 ? -6 : 1)
      d.setDate(diff)
      d.setHours(0, 0, 0, 0)
      return d
    }
    case 'monthly': {
      return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
    }
    case 'all_time':
    default:
      return null
  }
}

/**
 * Formats a date into a concise relative period (e.g., "2h", "15m", "3d", "1w", "1mo", "just now")
 */
export const formatRelativePeriod = (
  date: Date | string | number | null | undefined,
  locale: 'en' | 'ar' = 'en',
): string => {
  if (!date) return locale === 'ar' ? 'أبداً' : 'never'

  const d = typeof date === 'object' && date instanceof Date ? date : new Date(date)
  if (isNaN(d.getTime())) return locale === 'ar' ? 'أبداً' : 'never'

  const now = Date.now()
  const diffMs = Math.max(0, now - d.getTime())
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHour = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHour / 24)
  const diffWeek = Math.floor(diffDay / 7)
  const diffMonth = Math.floor(diffDay / 30)

  if (locale === 'ar') {
    if (diffMin < 1) return 'الآن'
    if (diffMin < 60) return `${diffMin} د`
    if (diffHour < 24) return `${diffHour} س`
    if (diffDay < 7) return `${diffDay} ي`
    if (diffWeek < 5) return `${diffWeek} أ`
    return `${diffMonth} ش`
  }

  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m`
  if (diffHour < 24) return `${diffHour}h`
  if (diffDay < 7) return `${diffDay}d`
  if (diffWeek < 5) return `${diffWeek}w`
  return `${diffMonth}mo`
}
