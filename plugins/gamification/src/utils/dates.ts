export const DAY_MS = 24 * 60 * 60 * 1000

export const toYmdLocal = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const startOfUTCDay = (d: Date): Date => {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0))
}

export const toWeekLocal = (date: Date): string => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayNum = d.getDay() || 7
  d.setDate(d.getDate() + 4 - dayNum)
  const yearStart = new Date(d.getFullYear(), 0, 1)
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

export const getPeriodStartDate = (
  period: 'all_time' | 'monthly' | 'weekly' | 'daily',
): Date | null => {
  const now = new Date()
  switch (period) {
    // All period calculations use UTC so they are consistent regardless of server
    // timezone and match the UTC-based deduplication in dailyLogin.action.ts.
    case 'daily': {
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    }
    case 'weekly': {
      // ISO week: Monday = day 1, Sunday = day 7
      const dayOfWeek = now.getUTCDay() === 0 ? 7 : now.getUTCDay()
      return new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayOfWeek + 1),
      )
    }
    case 'monthly': {
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    }
    case 'all_time':
    default:
      return null
  }
}
