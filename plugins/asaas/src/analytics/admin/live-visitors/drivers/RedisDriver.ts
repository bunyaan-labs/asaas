import Redis, { type RedisOptions } from 'ioredis'
import { codeToFlagEmoji, getCountryNameFromCode } from '@/core'
import type {
  CountryLiveStats,
  LivePresenceDriver,
  LiveSession,
  LiveVisitorsStats,
  PageLiveStats,
} from './types'

let cachedRedisClient: Redis | null = null
let cachedRedisUrl: string | null = null

export class RedisDriver implements LivePresenceDriver {
  name: 'redis' = 'redis'
  private client: Redis | null = null
  private connectionError = false

  constructor(redisConfigOrUrl: string | RedisOptions) {
    try {
      const urlStr =
        typeof redisConfigOrUrl === 'string' ? redisConfigOrUrl : JSON.stringify(redisConfigOrUrl)

      if (cachedRedisClient && cachedRedisUrl === urlStr) {
        this.client = cachedRedisClient
      } else {
        if (cachedRedisClient) {
          cachedRedisClient.disconnect()
        }

        const options: RedisOptions =
          typeof redisConfigOrUrl === 'string'
            ? {
                maxRetriesPerRequest: 2,
                connectTimeout: 5000,
                retryStrategy: (times) => {
                  if (times > 3) return null // Stop retrying after 3 attempts to allow database fallback
                  return Math.min(times * 100, 1000)
                },
              }
            : {
                ...redisConfigOrUrl,
                maxRetriesPerRequest: 2,
                connectTimeout: 5000,
                retryStrategy: (times) => {
                  if (times > 3) return null
                  return Math.min(times * 100, 1000)
                },
              }

        this.client =
          typeof redisConfigOrUrl === 'string'
            ? new Redis(redisConfigOrUrl, options)
            : new Redis(options)

        this.client.on('error', (err) => {
          this.connectionError = true
          console.warn(`[LivePresence] Redis connection warning: ${err.message}`)
        })

        this.client.on('connect', () => {
          this.connectionError = false
        })

        cachedRedisClient = this.client
        cachedRedisUrl = urlStr
      }
    } catch (e) {
      this.connectionError = true
      this.client = null
    }
  }

  async ping(): Promise<boolean> {
    if (!this.client || this.connectionError) return false
    try {
      const res = await this.client.ping()
      return res === 'PONG'
    } catch {
      this.connectionError = true
      return false
    }
  }

  async recordHeartbeat(session: LiveSession): Promise<void> {
    if (!this.client || this.connectionError) return
    try {
      const nowMs = Date.now()
      const sessionKey = `live:session:${session.sessionId}`
      const zsetKey = 'live:active_sessions'

      const pipeline = this.client.pipeline()
      pipeline.set(sessionKey, JSON.stringify(session), 'EX', 180) // Auto-expire in 3 mins
      pipeline.zadd(zsetKey, nowMs, session.sessionId)
      await pipeline.exec()
    } catch (e) {
      this.connectionError = true
      console.warn(`[LivePresence] Redis recordHeartbeat error: ${e}`)
    }
  }

  async removeSession(sessionId: string): Promise<void> {
    if (!this.client || this.connectionError) return
    try {
      const sessionKey = `live:session:${sessionId}`
      const zsetKey = 'live:active_sessions'

      const pipeline = this.client.pipeline()
      pipeline.del(sessionKey)
      pipeline.zrem(zsetKey, sessionId)
      await pipeline.exec()
    } catch {
      // ignore
    }
  }

  async getLiveStats(windowSeconds = 180): Promise<LiveVisitorsStats> {
    if (!this.client || this.connectionError) {
      throw new Error('Redis client unavailable')
    }

    const nowMs = Date.now()
    const cutoffMs = nowMs - windowSeconds * 1000
    const zsetKey = 'live:active_sessions'

    try {
      // 1. Prune expired entries from sorted set
      await this.client.zremrangebyscore(zsetKey, 0, cutoffMs)

      // 2. Get all active session IDs in window (most recent first via revrangebyscore)
      const activeIds = await this.client.zrevrangebyscore(zsetKey, '+inf', cutoffMs)

      if (!activeIds || activeIds.length === 0) {
        return {
          totalActive: 0,
          driver: 'redis',
          byCountry: {},
          topCountries: [],
          topPages: [],
          recentVisitors: [],
          timestamp: new Date().toISOString(),
        }
      }

      // 3. Batch fetch session metadata
      const keys = activeIds.map((id) => `live:session:${id}`)
      const rawSessions = await this.client.mget(keys)

      const countryMap: Record<string, number> = {}
      const pageMap: Record<string, number> = {}
      const recentVisitors: LiveSession[] = []
      let totalActive = 0

      for (const raw of rawSessions) {
        if (!raw) continue
        try {
          const session = JSON.parse(raw) as LiveSession
          totalActive++

          const code = String(session.countryCode || '')
            .trim()
            .toUpperCase()
          if (code && code !== 'ZZ' && code !== 'UNKNOWN') {
            countryMap[code] = (countryMap[code] || 0) + 1
          }

          const path = String(session.currentPath || '/')
          pageMap[path] = (pageMap[path] || 0) + 1

          if (recentVisitors.length < 20) {
            const isKnown = Boolean(code && code !== 'ZZ' && code !== 'UNKNOWN')
            recentVisitors.push({
              ...session,
              countryCode: isKnown ? code : 'ZZ',
              countryName: isKnown
                ? session.countryName || getCountryNameFromCode(code)
                : 'Unknown Location',
            })
          }
        } catch {
          // ignore corrupted JSON
        }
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

      return {
        totalActive,
        driver: 'redis',
        byCountry: countryMap,
        topCountries,
        topPages,
        recentVisitors,
        timestamp: new Date().toISOString(),
      }
    } catch (e) {
      this.connectionError = true
      throw e
    }
  }
}
