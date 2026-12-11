import { toYmdUTC, toMonthUTC, startOfUTCDay, startOfUTCWeek } from './dates'
import { CountryViews, normalizeCountries } from './geo'

export type PeriodDay = { ymdUTC: string; views: number; countries?: CountryViews[] }
export type PeriodWeek = { weekStartYmdUTC: string; views: number; countries?: CountryViews[] }
export type PeriodMonth = { monthUTC: string; views: number; countries?: CountryViews[] }
export type PeriodYear = { yearUTC: number; views: number; countries?: CountryViews[] }

/**
 * Increments the view count for a specific country in a CountryViews array.
 */
export const incCountry = (
  countries: CountryViews[],
  code: string,
  amount: number,
): CountryViews[] => {
  const out = [...countries]
  const idx = out.findIndex((c) => c.code === code)
  if (idx >= 0) {
    out[idx] = { ...out[idx], views: out[idx].views + amount }
  } else {
    out.push({ code, views: amount })
  }
  out.sort((a, b) => b.views - a.views)
  return out
}

/**
 * Ensures that a 7-day bucket array is complete and sorted up to the current date.
 */
export const ensureDayBuckets = (existing: PeriodDay[], now: Date): PeriodDay[] => {
  const byKey = new Map<string, PeriodDay>()
  for (const item of existing) {
    if (!item || typeof item.ymdUTC !== 'string') continue
    byKey.set(item.ymdUTC, {
      ymdUTC: item.ymdUTC,
      views: Number(item.views ?? 0) || 0,
      countries: normalizeCountries((item as any).countries),
    })
  }

  const out: PeriodDay[] = []
  const todayStart = startOfUTCDay(now)
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000)
    const key = toYmdUTC(d)
    out.push(byKey.get(key) ?? { ymdUTC: key, views: 0, countries: [] })
  }
  return out
}

/**
 * Ensures that a 4-week bucket array is complete and sorted up to the current week.
 */
export const ensureWeekBuckets = (existing: PeriodWeek[], now: Date): PeriodWeek[] => {
  const byKey = new Map<string, PeriodWeek>()
  for (const item of existing) {
    if (!item || typeof item.weekStartYmdUTC !== 'string') continue
    byKey.set(item.weekStartYmdUTC, {
      weekStartYmdUTC: item.weekStartYmdUTC,
      views: Number(item.views ?? 0) || 0,
      countries: normalizeCountries((item as any).countries),
    })
  }

  const out: PeriodWeek[] = []
  const thisWeekStart = startOfUTCWeek(now)
  for (let i = 3; i >= 0; i -= 1) {
    const d = new Date(thisWeekStart.getTime() - i * 7 * 24 * 60 * 60 * 1000)
    const key = toYmdUTC(d)
    out.push(byKey.get(key) ?? { weekStartYmdUTC: key, views: 0, countries: [] })
  }
  return out
}

/**
 * Ensures that a 12-month bucket array is complete and sorted up to the current month.
 */
export const ensureMonthBuckets = (existing: PeriodMonth[], now: Date): PeriodMonth[] => {
  const byKey = new Map<string, PeriodMonth>()
  for (const item of existing) {
    if (!item || typeof item.monthUTC !== 'string') continue
    byKey.set(item.monthUTC, {
      monthUTC: item.monthUTC,
      views: Number(item.views ?? 0) || 0,
      countries: normalizeCountries((item as any).countries),
    })
  }

  const out: PeriodMonth[] = []
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(y, m - i, 1, 0, 0, 0, 0))
    const key = toMonthUTC(d)
    out.push(byKey.get(key) ?? { monthUTC: key, views: 0, countries: [] })
  }
  return out
}

/**
 * Ensures that a 10-year bucket array is complete and sorted up to the current year.
 */
export const ensureYearBuckets = (existing: PeriodYear[], now: Date): PeriodYear[] => {
  const byKey = new Map<number, PeriodYear>()
  for (const item of existing) {
    const year = Number((item as any)?.yearUTC)
    if (!Number.isFinite(year)) continue
    byKey.set(year, {
      yearUTC: year,
      views: Number(item.views ?? 0) || 0,
      countries: normalizeCountries((item as any).countries),
    })
  }

  const out: PeriodYear[] = []
  const thisYear = now.getUTCFullYear()
  for (let i = 9; i >= 0; i -= 1) {
    const year = thisYear - i
    out.push(byKey.get(year) ?? { yearUTC: year, views: 0, countries: [] })
  }
  return out
}

/**
 * Aggregates views by country from a list of period data points.
 */
export const aggregateCountries = (days: unknown): CountryViews[] => {
  if (!Array.isArray(days)) return []
  const map = new Map<string, number>()
  for (const d of days) {
    const arr = normalizeCountries((d as any)?.countries)
    for (const c of arr) {
      map.set(c.code, (map.get(c.code) ?? 0) + (Number(c.views ?? 0) || 0))
    }
  }
  const out = Array.from(map.entries()).map(([code, views]) => ({ code, views }))
  out.sort((a, b) => b.views - a.views)
  return out
}
