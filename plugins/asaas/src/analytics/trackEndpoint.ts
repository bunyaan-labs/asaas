import type { Endpoint, PayloadRequest } from 'payload'

import {
  ensureDayBuckets,
  ensureWeekBuckets,
  ensureMonthBuckets,
  ensureYearBuckets,
  incCountry,
} from '@/core'
import {
  getCountryCodeFromHeadersAsync,
  normalizeCountries,
  normalizeCountryCode,
} from '@/core'
import { clampArray } from '@/core'
import { toYmdUTC, toMonthUTC, startOfUTCDay, startOfUTCWeek } from '@/core'

type TrackBody = {
  type: 'page' | 'track'
  url?: string
  path?: string
  sessionId?: string
  deviceType?: string
  browser?: string
  event?: string
  properties?: Record<string, unknown>
}

export const analyticsTrackEndpoint: Endpoint = {
  path: '/analytics/track',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const { payload } = req

    let body: TrackBody
    try {
      body = (req.json ? await req.json() : ({} as TrackBody)) as TrackBody
    } catch {
      body = {} as TrackBody
    }

    const now = new Date()
    const rawPath =
      body.path ||
      (() => {
        try {
          if (!body.url) return undefined
          return new URL(body.url).pathname
        } catch {
          return undefined
        }
      })() ||
      '/'

    const cleanPath = rawPath.replace(/\/+$/, '') || '/'
    const isHomePage =
      cleanPath === '/' || cleanPath === '/en' || cleanPath === '/ar' || cleanPath === '/index'

    // Only count home page views for now
    if (body.type !== 'page' || !isHomePage) {
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const ymdUTC = toYmdUTC(now)
    const monthUTC = toMonthUTC(now)
    const yearUTC = now.getUTCFullYear()
    const weekStartYmdUTC = toYmdUTC(startOfUTCWeek(now))

    let countryCode = await getCountryCodeFromHeadersAsync(req.headers)

    // Fallback: If country code is unresolved (ZZ/Unknown), attempt to resolve via active live session
    if ((!countryCode || countryCode === 'ZZ' || countryCode === 'Unknown') && body.sessionId) {
      try {
        const sessionDoc = await payload.find({
          collection: 'active-sessions' as any,
          where: { sessionId: { equals: body.sessionId } },
          limit: 1,
          overrideAccess: true,
        })
        if (sessionDoc.docs.length > 0 && sessionDoc.docs[0].countryCode) {
          const fromSession = normalizeCountryCode(sessionDoc.docs[0].countryCode)
          if (fromSession !== 'ZZ') {
            countryCode = fromSession
          }
        }
      } catch {
        // ignore
      }
    }

    const global = await payload.findGlobal({ slug: 'analytics' as any, overrideAccess: true })
    const settings = await payload.findGlobal({ slug: 'settings' as any, overrideAccess: true })
    if (
      (global && (global as any).enabled === false) ||
      (settings && (settings as any).enableAnalyticsDashboard === false)
    ) {
      return new Response(JSON.stringify({ ok: true, ignored: true, reason: 'disabled' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    const hpv = (global as any)?.homePageViews ?? {}

    const storedTodayYmd = typeof hpv?.today?.ymdUTC === 'string' ? hpv.today.ymdUTC : undefined
    const today = {
      ymdUTC: storedTodayYmd ?? ymdUTC,
      views: Number(hpv?.today?.views ?? 0) || 0,
      countries: normalizeCountries(hpv?.today?.countries),
    }

    const yesterday = {
      ymdUTC: typeof hpv?.yesterday?.ymdUTC === 'string' ? hpv.yesterday.ymdUTC : undefined,
      views: Number(hpv?.yesterday?.views ?? 0) || 0,
      countries: normalizeCountries(hpv?.yesterday?.countries),
    }

    // If day changed and no rollover ran yet, keep yesterday as-is and reset today.
    // This avoids counters getting stuck on an old date.
    if (today.ymdUTC !== ymdUTC) {
      today.ymdUTC = ymdUTC
      today.views = 0
      today.countries = []
    }

    let last7Days = ensureDayBuckets(Array.isArray(hpv?.last7Days) ? hpv.last7Days : [], now)
    let last4Weeks = ensureWeekBuckets(Array.isArray(hpv?.last4Weeks) ? hpv.last4Weeks : [], now)
    let last12Months = ensureMonthBuckets(
      Array.isArray(hpv?.last12Months) ? hpv.last12Months : [],
      now,
    )
    let last10Years = ensureYearBuckets(Array.isArray(hpv?.last10Years) ? hpv.last10Years : [], now)

    // Increment today
    today.views += 1
    today.countries = incCountry(today.countries, countryCode, 1)

    // Increment last7Days bucket for today
    const dayIdx = last7Days.findIndex((d) => d.ymdUTC === ymdUTC)
    if (dayIdx >= 0) {
      const existing = last7Days[dayIdx]
      last7Days[dayIdx] = {
        ...existing,
        views: (Number(existing.views ?? 0) || 0) + 1,
        countries: incCountry(normalizeCountries(existing.countries), countryCode, 1),
      }
    }

    // Increment last4Weeks bucket
    const wkIdx = last4Weeks.findIndex((w) => w.weekStartYmdUTC === weekStartYmdUTC)
    if (wkIdx >= 0) {
      const existing = last4Weeks[wkIdx]
      last4Weeks[wkIdx] = {
        ...existing,
        views: (Number(existing.views ?? 0) || 0) + 1,
        countries: incCountry(normalizeCountries(existing.countries), countryCode, 1),
      }
    }

    // Increment last12Months bucket
    const moIdx = last12Months.findIndex((m) => m.monthUTC === monthUTC)
    if (moIdx >= 0) {
      const existing = last12Months[moIdx]
      last12Months[moIdx] = {
        ...existing,
        views: (Number(existing.views ?? 0) || 0) + 1,
        countries: incCountry(normalizeCountries(existing.countries), countryCode, 1),
      }
    }

    // Increment last10Years bucket
    const yrIdx = last10Years.findIndex((y) => y.yearUTC === yearUTC)
    if (yrIdx >= 0) {
      const existing = last10Years[yrIdx]
      last10Years[yrIdx] = {
        ...existing,
        views: (Number(existing.views ?? 0) || 0) + 1,
        countries: incCountry(normalizeCountries(existing.countries), countryCode, 1),
      }
    }

    // Ensure yesterday mirrors last7Days[5] if possible (today is [6])
    const ymdYesterday = toYmdUTC(new Date(startOfUTCDay(now).getTime() - 24 * 60 * 60 * 1000))
    const from7 = last7Days.find((d) => d.ymdUTC === ymdYesterday)
    const nextYesterday = from7
      ? { ymdUTC: from7.ymdUTC, views: from7.views, countries: normalizeCountries(from7.countries) }
      : yesterday

    await payload.updateGlobal({
      slug: 'analytics' as any,
      data: {
        homePageViews: {
          today: {
            ymdUTC: today.ymdUTC,
            views: today.views,
            countries: clampArray(today.countries, 250),
          },
          yesterday: {
            ymdUTC: nextYesterday.ymdUTC,
            views: nextYesterday.views,
            countries: clampArray(nextYesterday.countries ?? [], 250),
          },
          last7Days: clampArray(last7Days, 7),
          last4Weeks: clampArray(last4Weeks, 4),
          last12Months: clampArray(last12Months, 12),
          last10Years: clampArray(last10Years, 10),
        },
      },
      overrideAccess: true,
    })

    // Record / increment device-analytics record for today
    try {
      const userAgent = req.headers.get('user-agent') || ''
      const rawDevice = (body.deviceType || '').toLowerCase()
      let deviceType: 'desktop' | 'mobile' | 'tablet' | 'other' = 'desktop'
      if (
        rawDevice === 'mobile' ||
        rawDevice === 'tablet' ||
        rawDevice === 'desktop' ||
        rawDevice === 'other'
      ) {
        deviceType = rawDevice as any
      } else if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(userAgent)) {
        deviceType = 'tablet'
      } else if (
        /mobile|iphone|ipod|android|blackberry|iemobile|kindle|silk-accelerated|(hpw|web)os|opera m(obi|ini)/i.test(
          userAgent,
        )
      ) {
        deviceType = 'mobile'
      } else {
        deviceType = 'desktop'
      }

      const existingDeviceDoc = await payload.find({
        collection: 'device-analytics' as any,
        where: { date: { equals: ymdUTC } },
        limit: 1,
        overrideAccess: true,
      })

      if (existingDeviceDoc.docs.length > 0) {
        const doc = existingDeviceDoc.docs[0] as any
        const currentCount = Number(doc[deviceType] ?? 0) || 0
        const currentTotal = Number(doc.total ?? 0) || 0
        await payload.update({
          collection: 'device-analytics' as any,
          id: doc.id,
          data: {
            [deviceType]: currentCount + 1,
            total: currentTotal + 1,
          },
          overrideAccess: true,
        })
      } else {
        await payload.create({
          collection: 'device-analytics' as any,
          data: {
            date: ymdUTC,
            desktop: deviceType === 'desktop' ? 1 : 0,
            mobile: deviceType === 'mobile' ? 1 : 0,
            tablet: deviceType === 'tablet' ? 1 : 0,
            other: deviceType === 'other' ? 1 : 0,
            total: 1,
          },
          overrideAccess: true,
        })
      }
    } catch (deviceErr) {
      payload.logger.warn(`[DeviceAnalytics] Record update error: ${deviceErr}`)
    }

    // Record / increment browser-analytics record for today
    try {
      const userAgent = req.headers.get('user-agent') || ''
      const rawBrowser = (body.browser || '').toLowerCase()
      let browserType: 'chrome' | 'safari' | 'edge' | 'firefox' | 'opera' | 'other' = 'chrome'

      if (
        rawBrowser === 'chrome' ||
        rawBrowser === 'safari' ||
        rawBrowser === 'edge' ||
        rawBrowser === 'firefox' ||
        rawBrowser === 'opera' ||
        rawBrowser === 'other'
      ) {
        browserType = rawBrowser as any
      } else if (userAgent.includes('Edg')) {
        browserType = 'edge'
      } else if (userAgent.includes('OPR') || userAgent.includes('Opera')) {
        browserType = 'opera'
      } else if (
        userAgent.includes('Chrome') &&
        !userAgent.includes('Edg') &&
        !userAgent.includes('OPR')
      ) {
        browserType = 'chrome'
      } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
        browserType = 'safari'
      } else if (userAgent.includes('Firefox')) {
        browserType = 'firefox'
      } else {
        browserType = 'other'
      }

      const existingBrowserDoc = await payload.find({
        collection: 'browser-analytics' as any,
        where: { date: { equals: ymdUTC } },
        limit: 1,
        overrideAccess: true,
      })

      if (existingBrowserDoc.docs.length > 0) {
        const doc = existingBrowserDoc.docs[0] as any
        const currentCount = Number(doc[browserType] ?? 0) || 0
        const currentTotal = Number(doc.total ?? 0) || 0
        await payload.update({
          collection: 'browser-analytics' as any,
          id: doc.id,
          data: {
            [browserType]: currentCount + 1,
            total: currentTotal + 1,
          },
          overrideAccess: true,
        })
      } else {
        await payload.create({
          collection: 'browser-analytics' as any,
          data: {
            date: ymdUTC,
            chrome: browserType === 'chrome' ? 1 : 0,
            safari: browserType === 'safari' ? 1 : 0,
            edge: browserType === 'edge' ? 1 : 0,
            firefox: browserType === 'firefox' ? 1 : 0,
            opera: browserType === 'opera' ? 1 : 0,
            other: browserType === 'other' ? 1 : 0,
            total: 1,
          },
          overrideAccess: true,
        })
      }
    } catch (browserErr) {
      payload.logger.warn(`[BrowserAnalytics] Record update error: ${browserErr}`)
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
