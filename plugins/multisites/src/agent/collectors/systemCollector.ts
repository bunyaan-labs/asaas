import type { Payload } from 'payload'
import type { SiteHealthReport } from '../../types'
import { getMultisitesOptions } from '../../utils/config'
import { collectInstalledVersions } from './versionsCollector'

function hasCollection(payload: Payload, slug: string): boolean {
  const cols = (payload.config?.collections ?? []) as Array<{ slug: string }>
  return cols.some((c) => c.slug === slug)
}

function hasGlobal(payload: Payload, slug: string): boolean {
  const globals = (payload.config?.globals ?? []) as Array<{ slug: string }>
  return globals.some((g) => g.slug === slug)
}

export async function collectSiteHealth(
  payload: Payload,
  siteId: string,
  options: { includeVersions?: boolean } = {},
): Promise<SiteHealthReport> {
  const opts = getMultisitesOptions(payload)
  const mem = process.memoryUsage()
  const memoryRssMb = Math.round((mem.rss / (1024 * 1024)) * 10) / 10
  const heapUsedMb = Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10

  // DB probe
  let dbOk = false
  try {
    const cols = (payload.config?.collections ?? []) as Array<{ slug: string }>
    const probeSlug = cols.find((c) => c.slug === 'users')?.slug ?? cols[0]?.slug
    if (probeSlug && typeof payload.count === 'function') {
      await payload.count({
        collection: probeSlug as any,
        overrideAccess: true,
      })
      dbOk = true
    } else if (typeof payload.find === 'function') {
      dbOk = true
    }
  } catch {
    dbOk = false
  }

  // Maintenance mode check (graceful when site doesn't have Asaas `settings` global)
  let maintenanceMode = false
  if (hasGlobal(payload, 'settings')) {
    try {
      const settings = (await (payload.findGlobal as any)({
        slug: 'settings',
        depth: 0,
        overrideAccess: true,
      })) as Record<string, unknown> | null
      maintenanceMode = settings?.maintenanceMode === true
    } catch {
      maintenanceMode = false
    }
  }

  // Failed jobs check
  let failedJobsCount = 0
  if (hasCollection(payload, 'payload-jobs')) {
    try {
      const failedRes = await payload.count({
        collection: 'payload-jobs' as any,
        where: { hasError: { equals: true } },
        overrideAccess: true,
      })
      failedJobsCount = failedRes?.totalDocs ?? 0
    } catch {
      failedJobsCount = 0
    }
  }

  // Active visitors (if registered by Asaas or host)
  let activeVisitors: number | undefined
  if (typeof opts?.agent.getActiveVisitors === 'function') {
    try {
      activeVisitors = await opts.agent.getActiveVisitors(payload)
    } catch {
      activeVisitors = undefined
    }
  }

  const status: SiteHealthReport['status'] = !dbOk
    ? 'degraded'
    : maintenanceMode
      ? 'maintenance'
      : 'online'

  return {
    siteId,
    status,
    checkedAt: new Date().toISOString(),
    dbOk,
    storageOk: true,
    maintenanceMode,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb,
    heapUsedMb,
    ...(typeof activeVisitors === 'number' ? { activeVisitors } : {}),
    failedJobsCount,
    ssoEnabled: opts?.agent.sso.enabled !== false,
    ...(options.includeVersions ? { versions: collectInstalledVersions() } : {}),
  }
}
