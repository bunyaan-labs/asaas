import type { Endpoint, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { i18n } from '../../i18n'
import { aggregateCountries } from '@/core'
import { codeToFlagEmoji, getCountryNameFromCode } from '@/core'
import type { HomePageViewsByCountryResponse } from './types'

export const homePageViewsByCountryEndpoint: Endpoint = {
  path: '/analytics/home-page-views/by-country',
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
    const hpv = (global as any)?.homePageViews

    const cookieHeader = req.headers.get('cookie') || ''
    const isArabic = cookieHeader.includes('language=ar') || cookieHeader.includes('payload-lng=ar')
    const locale = isArabic ? 'ar' : 'en'

    const formatCountryList = (raw: unknown) => {
      const aggregated = aggregateCountries(raw)
      return aggregated.map((c) => ({
        code: c.code,
        flag: codeToFlagEmoji(c.code) || '🌐',
        country: getCountryNameFromCode(c.code, locale),
        views: c.views,
      }))
    }

    const byPeriod = {
      today: formatCountryList(hpv?.today ? [hpv.today] : []),
      yesterday: formatCountryList(hpv?.yesterday ? [hpv.yesterday] : []),
      last7Days: formatCountryList(hpv?.last7Days || []),
      last4Weeks: formatCountryList(hpv?.last4Weeks || []),
      last12Months: formatCountryList(hpv?.last12Months || []),
      last10Years: formatCountryList(hpv?.last10Years || []),
    }

    let requestedPeriod: any = 'last7Days'
    try {
      if (req.url) {
        const url = new URL(req.url)
        const p = url.searchParams.get('period')
        if (p && p in byPeriod) requestedPeriod = p
      }
    } catch {
      // fallback to last7Days
    }

    const countries = byPeriod[requestedPeriod as keyof typeof byPeriod] || byPeriod.last7Days

    const out: HomePageViewsByCountryResponse = {
      countries,
      period: requestedPeriod,
      byPeriod,
    }

    return new Response(JSON.stringify(out), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
