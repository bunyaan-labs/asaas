import type { Payload } from 'payload'
import { codeToFlagEmoji, getCountryNameFromCode } from '@/core'
import type {
  CountryLiveStats,
  LivePresenceDriver,
  LiveSession,
  LiveVisitorsStats,
  PageLiveStats,
} from './types'

export class DatabaseDriver implements LivePresenceDriver {
  name: 'database' = 'database'
  private payload: Payload

  constructor(payload: Payload) {
    this.payload = payload
  }

  async ping(): Promise<boolean> {
    try {
      await this.payload.count({ collection: 'active-sessions' as any })
      return true
    } catch {
      return false
    }
  }

  async recordHeartbeat(session: LiveSession): Promise<void> {
    try {
      const rawModel =
        (this.payload.db as any)?.collections?.['active-sessions'] ||
        (this.payload.db as any)?.models?.['active-sessions']

      // High-speed MongoDB upsert optimization if available
      if (rawModel && typeof rawModel.updateOne === 'function') {
        await rawModel.updateOne(
          { sessionId: session.sessionId },
          {
            $set: {
              sessionId: session.sessionId,
              countryCode: session.countryCode,
              countryName: session.countryName,
              city: session.city || '',
              region: session.region || '',
              currentPath: session.currentPath,
              lastSeenAt: new Date(session.lastSeenAt),
              deviceType: session.deviceType || 'desktop',
              browser: session.browser || '',
            },
          },
          { upsert: true },
        )
        return
      }

      // Universal database-agnostic fallback (PostgreSQL, SQLite, etc.)
      const existing = await this.payload.find({
        collection: 'active-sessions' as any,
        where: { sessionId: { equals: session.sessionId } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        await this.payload.update({
          collection: 'active-sessions' as any,
          id: existing.docs[0].id,
          data: {
            countryCode: session.countryCode,
            countryName: session.countryName,
            city: session.city || '',
            region: session.region || '',
            currentPath: session.currentPath,
            lastSeenAt: session.lastSeenAt,
            deviceType: session.deviceType || 'desktop',
            browser: session.browser || '',
          },
          overrideAccess: true,
        })
      } else {
        await this.payload.create({
          collection: 'active-sessions' as any,
          data: {
            sessionId: session.sessionId,
            countryCode: session.countryCode,
            countryName: session.countryName,
            city: session.city || '',
            region: session.region || '',
            currentPath: session.currentPath,
            lastSeenAt: session.lastSeenAt,
            deviceType: session.deviceType || 'desktop',
            browser: session.browser || '',
          },
          overrideAccess: true,
        })
      }
    } catch (err) {
      this.payload.logger.warn(`[LivePresence] DB recordHeartbeat error: ${err}`)
    }
  }

  async removeSession(sessionId: string): Promise<void> {
    try {
      const rawModel =
        (this.payload.db as any)?.collections?.['active-sessions'] ||
        (this.payload.db as any)?.models?.['active-sessions']

      if (rawModel && typeof rawModel.deleteOne === 'function') {
        await rawModel.deleteOne({ sessionId })
        return
      }

      await this.payload.delete({
        collection: 'active-sessions' as any,
        where: { sessionId: { equals: sessionId } },
        overrideAccess: true,
      })
    } catch {
      // ignore
    }
  }

  async getLiveStats(windowSeconds = 180): Promise<LiveVisitorsStats> {
    const cutoff = new Date(Date.now() - windowSeconds * 1000)
    const cleanupCutoff = new Date(Date.now() - 10 * 60 * 1000) // 10 mins ago

    // Asynchronous background cleanup of stale sessions
    this.cleanupStale(cleanupCutoff).catch(() => {})

    try {
      const rawModel =
        (this.payload.db as any)?.collections?.['active-sessions'] ||
        (this.payload.db as any)?.models?.['active-sessions']

      // MongoDB aggregation for instant response
      if (rawModel && typeof rawModel.aggregate === 'function') {
        const [res] = await rawModel.aggregate([
          {
            $match: {
              lastSeenAt: { $gte: cutoff },
            },
          },
          {
            $facet: {
              total: [{ $count: 'count' }],
              byCountry: [
                { $group: { _id: '$countryCode', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
              ],
              byPage: [
                { $group: { _id: '$currentPath', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 },
              ],
              recent: [{ $sort: { lastSeenAt: -1 } }, { $limit: 20 }],
            },
          },
        ])

        const totalActive = Number(res?.total?.[0]?.count) || 0
        const countryMap: Record<string, number> = {}
        const topCountries: CountryLiveStats[] = []

        for (const item of res?.byCountry || []) {
          const code = String(item._id || '')
            .trim()
            .toUpperCase()
          if (!code || code === 'ZZ' || code === 'UNKNOWN') continue
          const count = Number(item.count) || 0
          countryMap[code] = count

          const pct = totalActive > 0 ? Math.round((count / totalActive) * 100) : 0
          topCountries.push({
            code,
            country: getCountryNameFromCode(code),
            flag: codeToFlagEmoji(code),
            active: count,
            percentage: pct,
          })
        }

        const topPages: PageLiveStats[] = (res?.byPage || []).map((p: any) => ({
          path: String(p._id || '/'),
          active: Number(p.count) || 0,
        }))

        const recentVisitors: LiveSession[] = (res?.recent || []).map((doc: any) => {
          const code = String(doc.countryCode || 'ZZ').toUpperCase()
          const isKnown = Boolean(code && code !== 'ZZ' && code !== 'UNKNOWN')
          return {
            sessionId: String(doc.sessionId || ''),
            countryCode: isKnown ? code : 'ZZ',
            countryName: isKnown
              ? doc.countryName || getCountryNameFromCode(code)
              : 'Unknown Location',
            city: doc.city || undefined,
            region: doc.region || undefined,
            currentPath: String(doc.currentPath || '/'),
            lastSeenAt:
              doc.lastSeenAt instanceof Date
                ? doc.lastSeenAt.toISOString()
                : String(doc.lastSeenAt || ''),
            deviceType: doc.deviceType || 'desktop',
            browser: doc.browser || '',
          }
        })

        return {
          totalActive,
          driver: 'database',
          byCountry: countryMap,
          topCountries,
          topPages,
          recentVisitors,
          timestamp: new Date().toISOString(),
        }
      }
    } catch {
      // Fall through to standard Payload query
    }

    // Universal query fallback (PostgreSQL / SQLite)
    try {
      const activeSessions = await this.payload.find({
        collection: 'active-sessions' as any,
        where: {
          lastSeenAt: { greater_than_equal: cutoff.toISOString() },
        },
        sort: '-lastSeenAt',
        limit: 10000,
        overrideAccess: true,
      })

      const totalActive = activeSessions.totalDocs || activeSessions.docs.length
      const countryMap: Record<string, number> = {}
      const pageMap: Record<string, number> = {}

      for (const doc of activeSessions.docs as any[]) {
        const code = String(doc.countryCode || '')
          .trim()
          .toUpperCase()
        if (code && code !== 'ZZ' && code !== 'UNKNOWN') {
          countryMap[code] = (countryMap[code] || 0) + 1
        }

        const path = String(doc.currentPath || '/')
        pageMap[path] = (pageMap[path] || 0) + 1
      }

      const topCountries: CountryLiveStats[] = Object.entries(countryMap)
        .map(([code, count]) => ({
          code,
          country: getCountryNameFromCode(code),
          flag: codeToFlagEmoji(code),
          active: count,
          percentage: totalActive > 0 ? Math.round((count / totalActive) * 100) : 0,
        }))
        .sort((a, b) => b.active - a.active)

      const topPages: PageLiveStats[] = Object.entries(pageMap)
        .map(([path, count]) => ({
          path,
          active: count,
        }))
        .sort((a, b) => b.active - a.active)
        .slice(0, 10)

      const recentVisitors: LiveSession[] = (activeSessions.docs as any[])
        .slice(0, 20)
        .map((doc) => {
          const code = String(doc.countryCode || 'ZZ').toUpperCase()
          const isKnown = Boolean(code && code !== 'ZZ' && code !== 'UNKNOWN')
          return {
            sessionId: String(doc.sessionId || ''),
            countryCode: isKnown ? code : 'ZZ',
            countryName: isKnown
              ? doc.countryName || getCountryNameFromCode(code)
              : 'Unknown Location',
            city: doc.city || undefined,
            region: doc.region || undefined,
            currentPath: String(doc.currentPath || '/'),
            lastSeenAt: String(doc.lastSeenAt || ''),
            deviceType: doc.deviceType || 'desktop',
            browser: doc.browser || '',
          }
        })

      return {
        totalActive,
        driver: 'database',
        byCountry: countryMap,
        topCountries,
        topPages,
        recentVisitors,
        timestamp: new Date().toISOString(),
      }
    } catch (e) {
      this.payload.logger.error(`[LivePresence] DB getLiveStats error: ${e}`)
      return {
        totalActive: 0,
        driver: 'database',
        byCountry: {},
        topCountries: [],
        topPages: [],
        recentVisitors: [],
        timestamp: new Date().toISOString(),
      }
    }
  }

  private async cleanupStale(cutoff: Date): Promise<void> {
    try {
      const rawModel =
        (this.payload.db as any)?.collections?.['active-sessions'] ||
        (this.payload.db as any)?.models?.['active-sessions']

      if (rawModel && typeof rawModel.deleteMany === 'function') {
        await rawModel.deleteMany({ lastSeenAt: { $lt: cutoff } })
        return
      }

      await this.payload.delete({
        collection: 'active-sessions' as any,
        where: { lastSeenAt: { less_than: cutoff.toISOString() } },
        overrideAccess: true,
      })
    } catch {
      // ignore
    }
  }
}
