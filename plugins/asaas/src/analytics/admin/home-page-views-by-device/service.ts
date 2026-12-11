import type { Endpoint, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { i18n } from '../../i18n'
import { toYmdUTC, startOfUTCDay } from '@/core'
import type { DeviceBreakdownItem, HomePageViewsByDeviceResponse, PeriodKey } from './types'

export const homePageViewsByDeviceEndpoint: Endpoint = {
  path: '/analytics/home-page-views/by-device',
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
      desktop: locale === 'ar' ? 'كمبيوتر مكتبي' : 'Desktop',
      mobile: locale === 'ar' ? 'هاتف محمول' : 'Mobile',
      tablet: locale === 'ar' ? 'جهاز لوحي' : 'Tablet',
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

    // Fetch all records from device-analytics
    const { docs: allRecords } = await payload.find({
      collection: 'device-analytics' as any,
      limit: 1000,
      overrideAccess: true,
    })

    const recordMap = new Map<
      string,
      { desktop: number; mobile: number; tablet: number; other: number }
    >()
    for (const doc of allRecords) {
      if (doc && doc.date) {
        recordMap.set(doc.date, {
          desktop: Number(doc.desktop ?? 0) || 0,
          mobile: Number(doc.mobile ?? 0) || 0,
          tablet: Number(doc.tablet ?? 0) || 0,
          other: Number(doc.other ?? 0) || 0,
        })
      }
    }

    // Helper to aggregate counts for a list of dates
    const aggregateDates = (dates: string[]) => {
      let desktop = 0
      let mobile = 0
      let tablet = 0
      let other = 0

      for (const d of dates) {
        const rec = recordMap.get(d)
        if (rec) {
          desktop += rec.desktop
          mobile += rec.mobile
          tablet += rec.tablet
          other += rec.other
        }
      }

      return { desktop, mobile, tablet, other }
    }

    const todayAgg = aggregateDates([todayYmd])
    const yesterdayAgg = aggregateDates([ymdYesterday])
    const last7DaysAgg = aggregateDates(last7DaysList)
    const last4WeeksAgg = aggregateDates(last28DaysList)
    const last12MonthsAgg = aggregateDates(last365DaysList)
    const allTimeAgg = aggregateDates(Array.from(recordMap.keys()))

    // Fallback: If today has 0 recorded views yet in device-analytics, check live active-sessions
    const totalToday = todayAgg.desktop + todayAgg.mobile + todayAgg.tablet + todayAgg.other
    if (totalToday === 0) {
      try {
        const { docs: activeSessions } = await payload.find({
          collection: 'active-sessions' as any,
          limit: 500,
          overrideAccess: true,
        })
        for (const s of activeSessions) {
          const dt = (s.deviceType || 'desktop').toLowerCase()
          if (dt === 'mobile') todayAgg.mobile++
          else if (dt === 'tablet') todayAgg.tablet++
          else if (dt === 'other') todayAgg.other++
          else todayAgg.desktop++
        }
      } catch {
        // ignore
      }
    }

    const formatBreakdown = (counts: {
      desktop: number
      mobile: number
      tablet: number
      other: number
    }): DeviceBreakdownItem[] => {
      const items: DeviceBreakdownItem[] = [
        { device: 'desktop', label: labels.desktop, views: counts.desktop },
        { device: 'mobile', label: labels.mobile, views: counts.mobile },
        { device: 'tablet', label: labels.tablet, views: counts.tablet },
      ]
      if (counts.other > 0) {
        items.push({ device: 'other', label: labels.other, views: counts.other })
      }
      items.sort((a, b) => b.views - a.views)
      return items
    }

    const byPeriod: Record<PeriodKey, DeviceBreakdownItem[]> = {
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

    const devices = byPeriod[requestedPeriod as keyof typeof byPeriod] || byPeriod.last7Days

    const out: HomePageViewsByDeviceResponse = {
      devices,
      period: requestedPeriod,
      byPeriod,
    }

    return new Response(JSON.stringify(out), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
