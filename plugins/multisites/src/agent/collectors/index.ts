import type { Payload } from 'payload'
import { getRegisteredMetricCollectors } from '../../registry/collectors'
import type { SiteSummaryPayload } from '../../types'
import { getMultisitesOptions } from '../../utils/config'
import { collectGenericPayloadMetrics } from './genericPayloadCollector'
import { collectSiteHealth } from './systemCollector'
import { collectInstalledVersions } from './versionsCollector'

function mergePlainObjects(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...target }
  for (const [k, v] of Object.entries(source)) {
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      result[k] &&
      typeof result[k] === 'object' &&
      !Array.isArray(result[k])
    ) {
      result[k] = mergePlainObjects(
        result[k] as Record<string, unknown>,
        v as Record<string, unknown>,
      )
    } else {
      result[k] = v
    }
  }
  return result
}

export async function collectFullSiteSummary(
  payload: Payload,
  siteId: string,
): Promise<SiteSummaryPayload> {
  const opts = getMultisitesOptions(payload)
  const [health, genericMetrics] = await Promise.all([
    collectSiteHealth(payload, siteId),
    collectGenericPayloadMetrics(payload),
  ])
  const versions = collectInstalledVersions()

  let metrics: Record<string, unknown> = {
    ...genericMetrics,
    uptimeSeconds: health.uptimeSeconds,
    memoryRssMb: health.memoryRssMb,
    failedJobsCount: health.failedJobsCount,
    ...(typeof health.activeVisitors === 'number'
      ? { activeVisitors: health.activeVisitors }
      : {}),
  }

  for (const collector of getRegisteredMetricCollectors()) {
    try {
      const extra = await collector.collect({ payload, siteId })
      if (extra && typeof extra === 'object') {
        metrics = mergePlainObjects(metrics, extra)
      }
    } catch (err) {
      payload.logger?.warn?.(
        `[@bunyaan/payload-multisites] Collector '${collector.id}' failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      )
    }
  }

  if (typeof opts?.agent.collectMetrics === 'function') {
    try {
      const appMetrics = await opts.agent.collectMetrics({ payload, siteId })
      if (appMetrics && typeof appMetrics === 'object') {
        metrics = mergePlainObjects(metrics, appMetrics)
      }
    } catch (err) {
      payload.logger?.warn?.(
        `[@bunyaan/payload-multisites] Custom collectMetrics failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      )
    }
  }

  return {
    siteId,
    collectedAt: new Date().toISOString(),
    health,
    versions,
    metrics,
  }
}
