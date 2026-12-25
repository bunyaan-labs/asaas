import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { adminOrEditor } from '@/core'
import { getGeoDetailsFromHeadersAsync } from '@/core'
import { getLivePresenceDriver } from './drivers/driverManager'
import type { LiveSession, LiveVisitorsStats } from './drivers/types'
import { resolveDeviceType } from '../../deviceDetection'

export const getLiveVisitorsStats = async (payload: Payload): Promise<LiveVisitorsStats> => {
  const settings = await payload.findGlobal({ slug: 'settings', overrideAccess: true })
  if (settings && (settings as any).enableLiveVisitors === false) {
    return {
      enabled: false,
      totalActive: 0,
      driver: 'database',
      byCountry: {},
      topCountries: [],
      topPages: [],
      recentVisitors: [],
      timestamp: new Date().toISOString(),
    }
  }

  const driver = await getLivePresenceDriver(payload)
  try {
    const stats = await driver.getLiveStats(180) // 3-minute sliding window
    return { ...stats, enabled: true }
  } catch (err) {
    // If Redis driver failed mid-query, retry with database driver
    payload.logger.warn(`[LivePresence] Primary driver failed: ${err}. Falling back to DB driver.`)
    const { DatabaseDriver } = await import('./drivers/DatabaseDriver')
    const fallbackDb = new DatabaseDriver(payload)
    const stats = await fallbackDb.getLiveStats(180)
    return { ...stats, enabled: true }
  }
}

/**
 * Public endpoint for frontend heartbeats (sent every 25s by active browser tabs)
 */
export const liveHeartbeatEndpoint: Endpoint = {
  path: '/analytics/live-heartbeat',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    try {
      const settings = await req.payload.findGlobal({ slug: 'settings', overrideAccess: true })
      if (settings && (settings as any).enableLiveVisitors === false) {
        return new Response(JSON.stringify({ ok: true, ignored: true, reason: 'disabled' }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        })
      }

      let body: Partial<LiveSession> = {}
      try {
        body = (req.json ? await req.json() : {}) as Partial<LiveSession>
      } catch {
        body = {}
      }

      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
      if (!sessionId) {
        return new Response(JSON.stringify({ error: 'Missing sessionId' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      const geoDetails = await getGeoDetailsFromHeadersAsync(req.headers)
      const currentPath = typeof body.currentPath === 'string' ? body.currentPath : '/'
      const lastSeenAt = new Date().toISOString()
      const userAgent = req.headers.get('user-agent') || ''
      const deviceType = resolveDeviceType(body.deviceType, userAgent)
      const browser = body.browser || ''

      const session: LiveSession = {
        sessionId,
        countryCode: geoDetails.countryCode,
        countryName: geoDetails.countryName,
        city: geoDetails.city,
        region: geoDetails.region,
        currentPath,
        lastSeenAt,
        deviceType,
        browser,
      }

      const driver = await getLivePresenceDriver(req.payload)
      await driver.recordHeartbeat(session)

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      })
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, error: String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}

/**
 * Public endpoint for tab close/leave beacons (sent via navigator.sendBeacon)
 */
export const liveLeaveEndpoint: Endpoint = {
  path: '/analytics/live-leave',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    try {
      const settings = await req.payload.findGlobal({ slug: 'settings', overrideAccess: true })
      if (settings && (settings as any).enableLiveVisitors === false) {
        return new Response(JSON.stringify({ ok: true, ignored: true, reason: 'disabled' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      let body: { sessionId?: string } = {}
      try {
        body = (req.json ? await req.json() : {}) as { sessionId?: string }
      } catch {
        body = {}
      }

      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
      if (sessionId) {
        const driver = await getLivePresenceDriver(req.payload)
        await driver.removeSession(sessionId)
      }

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}

/**
 * Authenticated endpoint for Admin Dashboard Live Visitors Widget
 */
export const liveVisitorsStatsEndpoint: Endpoint = {
  path: '/analytics/live-visitors',
  method: 'get',
  handler: async (req: PayloadRequest) => {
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

    const stats = await getLiveVisitorsStats(req.payload)

    return new Response(JSON.stringify(stats), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    })
  },
}
