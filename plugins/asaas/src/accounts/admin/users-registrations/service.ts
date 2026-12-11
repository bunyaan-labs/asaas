import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { startOfUTCDay, startOfUTCHour, subtractDays } from '@/core'

import type { RegistrationsResponse } from './types'

type Args = {
  payload: Payload
  now?: Date
}

export const getUsersRegistrationsAnalytics = async ({ payload, now = new Date() }: Args) => {
  const startOfTodayUTC = startOfUTCDay(now)

  const last24Hours = subtractDays(now, 1)
  const prev24HoursStart = subtractDays(now, 2)
  const lastWeek = subtractDays(now, 7)
  const prevWeekStart = subtractDays(now, 14)
  const lastMonth = subtractDays(now, 30)
  const prevMonthStart = subtractDays(now, 60)

  const [today, past24h, prev24h, week, prevWeek, month, prevMonth, monthDocs] = await Promise.all([
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: startOfTodayUTC.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: last24Hours.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: prev24HoursStart.toISOString(),
          less_than: last24Hours.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: lastWeek.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: prevWeekStart.toISOString(),
          less_than: lastWeek.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: lastMonth.toISOString(),
        },
      },
    }),
    payload.count({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: prevMonthStart.toISOString(),
          less_than: lastMonth.toISOString(),
        },
      },
    }),
    payload.find({
      collection: 'users',
      where: {
        createdAt: {
          greater_than_equal: lastMonth.toISOString(),
        },
      },
      limit: 10000,
      select: {
        createdAt: true,
      },
    }),
  ])

  const chartData: Array<{ date: string; dateStr: string; users: number }> = []
  for (let i = 29; i >= 0; i--) {
    const d = subtractDays(now, i)
    chartData.push({
      date: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dateStr: d.toISOString().split('T')[0],
      users: 0,
    })
  }

  const recentUsers = (monthDocs as { docs?: Array<{ createdAt?: string | Date }> })?.docs ?? []

  const sparkTodayHourly = Array.from({ length: 24 }, () => 0)
  const sparkLast24Hourly = Array.from({ length: 24 }, () => 0)

  const todayStartHourUTC = startOfUTCHour(startOfTodayUTC)
  const last24StartHourUTC = startOfUTCHour(last24Hours)

  recentUsers.forEach((user) => {
    if (user?.createdAt) {
      const createdAt = new Date(user.createdAt)
      const userDate = createdAt.toISOString().split('T')[0]
      const dayData = chartData.find((d) => d.dateStr === userDate)
      if (dayData) {
        dayData.users++
      }

      // Hourly today sparkline (UTC day)
      if (createdAt >= startOfTodayUTC) {
        const diffHours = Math.floor(
          (startOfUTCHour(createdAt).getTime() - todayStartHourUTC.getTime()) / (60 * 60 * 1000),
        )
        if (diffHours >= 0 && diffHours < 24) {
          sparkTodayHourly[diffHours] += 1
        }
      }

      // Rolling last-24-hours sparkline (UTC hour buckets)
      if (createdAt >= last24Hours && createdAt <= now) {
        const diffHours = Math.floor(
          (startOfUTCHour(createdAt).getTime() - last24StartHourUTC.getTime()) / (60 * 60 * 1000),
        )
        if (diffHours >= 0 && diffHours < 24) {
          sparkLast24Hourly[diffHours] += 1
        }
      }
    }
  })

  const response: RegistrationsResponse = {
    today: today.totalDocs,
    last24Hours: past24h.totalDocs,
    prev24Hours: prev24h.totalDocs,
    lastWeek: week.totalDocs,
    prevWeek: prevWeek.totalDocs,
    lastMonth: month.totalDocs,
    prevMonth: prevMonth.totalDocs,
    sparkTodayHourly,
    sparkLast24Hourly,
    chartData,
  }

  return response
}

export const usersRegistrationsEndpoint: Endpoint = {
  path: '/analytics/users-registrations',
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
      return new Response(
        JSON.stringify({
          error: 'Forbidden',
          debug: {
            role: (req as any)?.user?.role,
            id: (req as any)?.user?.id,
            email: (req as any)?.user?.email,
          },
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const analytics = await getUsersRegistrationsAnalytics({ payload })
    return new Response(JSON.stringify(analytics), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
