import type { Endpoint, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { i18n } from '../../i18n'
import { toYmdUTC, startOfUTCDay } from '@/core'
import type { BrowserBreakdownItem, HomePageViewsByBrowserResponse, PeriodKey } from './types'

export const homePageViewsByBrowserEndpoint: Endpoint = {
  path: '/analytics/home-page-views/by-browser',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const { payload } = req
    const user = (req as unknown as { user?: unknown }).user

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!adminOrEditor({ req })) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const global = await payload.findGlobal({ slug: 'analytics', overrideAccess: true })
    const settings = await payload.findGlobal({ slug: 'settings', overrideAccess: true })
    if (
      (global && (global as any).enabled === false) ||
      (settings && (settings as any).enableAnalyticsDashboard === false)
    ) {
      return new Response(JSON.stringify({ error: (i18n.en.homePageViews as any).disabled }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const cookieHeader = req.headers.get('cookie') || ''
    const isArabic = cookieHeader.includes('language=ar') || cookieHeader.includes('payload-lng=ar')
    const locale = isArabic ? 'ar' : 'en'

    const labels = {
      chrome: 'Chrome',
      safari: 'Safari',
      edge: 'Edge',
      firefox: 'Firefox',
      opera: 'Opera',
      other: locale === 'ar' ? 'أخرى' : 'Other',
    }

    const now = new Date()
    const todayYmd = toYmdUTC(now)
    const ymdYesterday = toYmdUTC(new Date(startOfUTCDay(now).getTime() - 24 * 60 * 60 * 1000))

    // Helper to generate list of YMD strings
    const getDaysRange = (daysCount: number): string[] => {
      const dates: string[] = []
      const todayStart = startOfUTCDay(now)
      for (let i = 0; i < daysCount; i++) {
        const d = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000)
        dates.push(toYmdUTC(d))
      }
      return dates
    }

    const last7DaysList = getDaysRange(7)
    const last28DaysList = getDaysRange(28)
    const last365DaysList = getDaysRange(365)

    // Fetch all records from browser-analytics
    const { docs: allRecords } = await payload.find({
      collection: 'browser-analytics' as any,
      limit: 1000,
      overrideAccess: true,
    })

    const recordMap = new Map<
      string,
      {
        chrome: number
        safari: number
        edge: number
        firefox: number
        opera: number
        other: number
      }
    >()
    for (const doc of allRecords) {
      if (doc && doc.date) {
        recordMap.set(doc.date, {
          chrome: Number(doc.chrome ?? 0) || 0,
          safari: Number(doc.safari ?? 0) || 0,
          edge: Number(doc.edge ?? 0) || 0,
          firefox: Number(doc.firefox ?? 0) || 0,
          opera: Number(doc.opera ?? 0) || 0,
          other: Number(doc.other ?? 0) || 0,
        })
      }
    }

    // Helper to aggregate counts for a list of dates
    const aggregateDates = (dates: string[]) => {
      let chrome = 0
      let safari = 0
      let edge = 0
      let firefox = 0
      let opera = 0
      let other = 0

      for (const d of dates) {
        const rec = recordMap.get(d)
        if (rec) {
          chrome += rec.chrome
          safari += rec.safari
          edge += rec.edge
          firefox += rec.firefox
          opera += rec.opera
          other += rec.other
        }
      }

      return { chrome, safari, edge, firefox, opera, other }
    }

    const todayAgg = aggregateDates([todayYmd])
    const yesterdayAgg = aggregateDates([ymdYesterday])
    const last7DaysAgg = aggregateDates(last7DaysList)
    const last4WeeksAgg = aggregateDates(last28DaysList)
    const last12MonthsAgg = aggregateDates(last365DaysList)
    const allTimeAgg = aggregateDates(Array.from(recordMap.keys()))

    // Fallback: If today has 0 recorded views yet in browser-analytics, check live active-sessions
    const totalToday =
      todayAgg.chrome +
      todayAgg.safari +
      todayAgg.edge +
      todayAgg.firefox +
      todayAgg.opera +
      todayAgg.other
    if (totalToday === 0) {
      try {
        const { docs: activeSessions } = await payload.find({
          collection: 'active-sessions' as any,
          limit: 500,
          overrideAccess: true,
        })
        for (const s of activeSessions) {
          const br = (s.browser || '').toLowerCase()
          if (br.includes('chrome') && !br.includes('edg') && !br.includes('opr')) todayAgg.chrome++
          else if (br.includes('safari') && !br.includes('chrome')) todayAgg.safari++
          else if (br.includes('edge') || br.includes('edg')) todayAgg.edge++
          else if (br.includes('firefox')) todayAgg.firefox++
          else if (br.includes('opera') || br.includes('opr')) todayAgg.opera++
          else todayAgg.chrome++
        }
      } catch {
        // ignore
      }
    }

    const formatBreakdown = (counts: {
      chrome: number
      safari: number
      edge: number
      firefox: number
      opera: number
      other: number
    }): BrowserBreakdownItem[] => {
      const items: BrowserBreakdownItem[] = [
        { browser: 'chrome', label: labels.chrome, views: counts.chrome },
        { browser: 'safari', label: labels.safari, views: counts.safari },
        { browser: 'edge', label: labels.edge, views: counts.edge },
        { browser: 'firefox', label: labels.firefox, views: counts.firefox },
        { browser: 'opera', label: labels.opera, views: counts.opera },
      ]
      if (counts.other > 0) {
        items.push({ browser: 'other', label: labels.other, views: counts.other })
      }
      items.sort((a, b) => b.views - a.views)
      return items
    }

    const byPeriod: Record<PeriodKey, BrowserBreakdownItem[]> = {
      today: formatBreakdown(todayAgg),
      yesterday: formatBreakdown(yesterdayAgg),
      last7Days: formatBreakdown(last7DaysAgg),
      last4Weeks: formatBreakdown(last4WeeksAgg),
      last12Months: formatBreakdown(last12MonthsAgg),
      last10Years: formatBreakdown(allTimeAgg),
    }

    let requestedPeriod: any = 'last7Days'
    try {
      if (req.url) {
        const url = new URL(req.url)
        const p = url.searchParams.get('period')
        if (p && p in byPeriod) requestedPeriod = p
      }
    } catch {
      // fallback
    }

    const browsers = byPeriod[requestedPeriod as keyof typeof byPeriod] || byPeriod.last7Days

    const out: HomePageViewsByBrowserResponse = {
      browsers,
      period: requestedPeriod,
      byPeriod,
    }

    return new Response(JSON.stringify(out), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
