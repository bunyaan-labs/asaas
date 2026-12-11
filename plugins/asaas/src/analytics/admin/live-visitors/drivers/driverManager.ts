import type { Payload } from 'payload'
import { DatabaseDriver } from './DatabaseDriver'
import { RedisDriver } from './RedisDriver'
import type { LivePresenceDriver } from './types'

let dbDriverInstance: DatabaseDriver | null = null
let redisDriverInstance: RedisDriver | null = null
let lastConfiguredRedisUrl: string | null = null

export const getLivePresenceDriver = async (payload: Payload): Promise<LivePresenceDriver> => {
  let driverType = process.env.LIVE_PRESENCE_DRIVER || 'database'
  let redisUrl = process.env.REDIS_URL || ''

  try {
    const settings = await payload.findGlobal({
      slug: 'settings' as any,
      overrideAccess: true,
    })

    if (settings) {
      if ((settings as any).livePresenceDriver) {
        driverType = (settings as any).livePresenceDriver
      }
      if ((settings as any).redisUrl) {
        redisUrl = String((settings as any).redisUrl).trim()
      }
    }
  } catch {
    // ignore
  }

  // Check if Redis is enabled and configured
  if ((driverType === 'redis' || redisUrl) && redisUrl) {
    try {
      if (!redisDriverInstance || lastConfiguredRedisUrl !== redisUrl) {
        redisDriverInstance = new RedisDriver(redisUrl)
        lastConfiguredRedisUrl = redisUrl
      }

      const isAlive = await redisDriverInstance.ping()
      if (isAlive) {
        return redisDriverInstance
      } else {
        payload.logger.warn(
          '[LivePresence] Redis driver configured but ping failed. Falling back to Database driver.',
        )
      }
    } catch (err) {
      payload.logger.warn(`[LivePresence] Error connecting to Redis: ${err}. Falling back to Database.`)
    }
  }

  // Default to Database driver (PostgreSQL / MongoDB)
  if (!dbDriverInstance) {
    dbDriverInstance = new DatabaseDriver(payload)
  }
  return dbDriverInstance
}
