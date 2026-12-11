import type { Endpoint, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import type { HomePageViewsResponse } from './types'

import { i18n } from '../../i18n'
import { normalizeArray, normalizePoint } from '@/core'
import { toYmdUTC } from '@/core'

const getEmptyHomePageViews = (now: Date): HomePageViewsResponse => {
  const todayKey = toYmdUTC(now)
  const ymdYesterday = toYmdUTC(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)),
  )

  return {
    today: { key: todayKey, views: 0 },
    yesterday: { key: ymdYesterday, views: 0 },
    last7Days: [],
    last4Weeks: [],
    last12Months: [],
    last10Years: [],
    chartData: [],
  }
}

const getFromCounters = (global: any, now: Date): HomePageViewsResponse | null => {
  const hpv = global?.homePageViews
  if (!hpv) return null

  const today = hpv?.today
  const yesterday = hpv?.yesterday
  const last7Days = hpv?.last7Days
  const last4Weeks = hpv?.last4Weeks
  const last12Months = hpv?.last12Months
  const last10Years = hpv?.last10Years
  const todayYmd = typeof today?.ymdUTC === 'string' ? today.ymdUTC : toYmdUTC(now)
  const yesterdayYmd = typeof yesterday?.ymdUTC === 'string' ? yesterday.ymdUTC : ''

  const out: HomePageViewsResponse = {
    today: normalizePoint(todayYmd, today?.views),
    yesterday: normalizePoint(yesterdayYmd, yesterday?.views),
    last7Days: normalizeArray(last7Days, 'ymdUTC'),
    last4Weeks: normalizeArray(last4Weeks, 'weekStartYmdUTC'),
    last12Months: normalizeArray(last12Months, 'monthUTC'),
    last10Years: normalizeArray(last10Years, 'yearUTC').map((p) => ({ ...p, key: String(p.key) })),
    chartData: [],
  }

  const chartSource = out.last7Days.slice(-7)
  out.chartData = chartSource.map((p) => ({ label: p.key.slice(5), views: p.views }))

  const anyViews =
    out.today.views +
    out.yesterday.views +
    out.last7Days.reduce((a, b) => a + b.views, 0) +
    out.last4Weeks.reduce((a, b) => a + b.views, 0) +
    out.last12Months.reduce((a, b) => a + b.views, 0)
  if (anyViews <= 0) return null

  return out
}

export const homePageViewsAnalyticsEndpoint: Endpoint = {
  path: '/analytics/home-page-views',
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

    const fromCounters = getFromCounters(global as any, new Date())
    const now = new Date()
    const out = fromCounters ?? getEmptyHomePageViews(now)

    return new Response(JSON.stringify(out), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
