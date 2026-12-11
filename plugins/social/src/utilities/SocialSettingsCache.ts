import type { Payload, PayloadRequest } from 'payload'

import { SettingsSlug } from '../globals/SocialSettings'

let cachedSettings: any = null
let cacheTimestamp = 0

// 30-second TTL strikes a balance between freshness and DB load.
// Admin-panel changes to SocialSettings take effect within one TTL window.
//
// NOTE: This is a process-local cache. In multi-instance deployments (e.g.
// Kubernetes, PM2 clusters) each process caches independently — an admin
// change may take up to 30 s to propagate across all instances. For instant
// cross-instance invalidation, replace this module with a Redis-backed cache
// and call `invalidateSocialSettingsCache()` from a Redis pub/sub subscriber.
const CACHE_TTL = 1000 * 30 // 30 seconds

export async function getCachedSocialSettings(payload: Payload, req?: PayloadRequest) {
  const now = Date.now()

  // Return cached settings if still valid
  if (cachedSettings && now - cacheTimestamp < CACHE_TTL) {
    return cachedSettings
  }

  try {
    const settings = await payload.findGlobal({
      slug: SettingsSlug,
      req,
    })
    cachedSettings = settings
    cacheTimestamp = now
    return settings
  } catch (e) {
    // Global might not be created yet
    return null
  }
}

export function invalidateSocialSettingsCache() {
  cachedSettings = null
  cacheTimestamp = 0
}
