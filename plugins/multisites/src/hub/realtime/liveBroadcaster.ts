import type { Payload } from 'payload'
import type {
  FleetSummaryTotals,
  MetricsDelta,
  MultisitesLiveEventName,
  MultisitesMetricsDeltaBroadcast,
} from '../../types'
import { mergeMetricDeltas } from '../services/summaryAggregator'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from './channels'
import { getBunyaanRealtimeCloudStatus } from './cloudBridge'

interface PendingDeltaBucket {
  payload: Payload
  siteId: string
  siteName?: string
  delta: MetricsDelta
  latestSummary?: Record<string, unknown>
  fleetTotals?: FleetSummaryTotals
  timer: ReturnType<typeof setTimeout>
}

export class LiveMetricsBroadcaster {
  private readonly pending = new Map<string, PendingDeltaBucket>()

  async broadcastEvent(
    payload: Payload,
    args: {
      event: MultisitesLiveEventName
      channels: string[]
      data: Record<string, unknown>
    },
  ): Promise<boolean> {
    try {
      const cloudStatus = await getBunyaanRealtimeCloudStatus(payload)
      if (!cloudStatus.active) {
        return false
      }

      const rt: any = await import('@bunyaan/payload-realtime')
      const dispatcher = rt.dispatchRealtime ?? rt.dispatchEventAsync
      if (typeof dispatcher !== 'function') {
        return false
      }

      const eventPayload = {
        event: args.event,
        collection: 'multisites-sites',
        operation: 'update' as const,
        channels: Array.from(new Set(args.channels.filter(Boolean))),
        data: args.data,
        timestamp: Date.now(),
      }

      if (rt.dispatchRealtime) {
        await rt.dispatchRealtime({ payload, event: eventPayload })
      } else {
        await rt.dispatchEventAsync(payload, eventPayload)
      }

      return true
    } catch {
      return false
    }
  }

  /**
   * Queues a KPI delta for a given spoke site and coalesces bursts within
   * `coalesceWindowMs` (default 1000ms) into a single atomic WebSocket message
   * over Bunyaan Realtime Cloud.
   */
  queueMetricsDelta(
    payload: Payload,
    args: {
      siteId: string
      siteName?: string
      delta: MetricsDelta
      latestSummary?: Record<string, unknown>
      fleetTotals?: FleetSummaryTotals
      coalesceWindowMs?: number
    },
  ): void {
    const windowMs = Math.max(50, args.coalesceWindowMs ?? 1000)
    const existing = this.pending.get(args.siteId)

    if (existing) {
      existing.delta = mergeMetricDeltas(existing.delta, args.delta)
      if (args.latestSummary) existing.latestSummary = args.latestSummary
      if (args.fleetTotals) existing.fleetTotals = args.fleetTotals
      return
    }

    const timer = setTimeout(() => {
      void this.flushSite(args.siteId)
    }, windowMs)
    if (typeof timer.unref === 'function') {
      timer.unref()
    }

    this.pending.set(args.siteId, {
      payload,
      siteId: args.siteId,
      siteName: args.siteName,
      delta: args.delta,
      latestSummary: args.latestSummary,
      fleetTotals: args.fleetTotals,
      timer,
    })
  }

  async flushSite(siteId: string): Promise<boolean> {
    const bucket = this.pending.get(siteId)
    if (!bucket) return false
    clearTimeout(bucket.timer)
    this.pending.delete(siteId)

    const broadcastPayload: MultisitesMetricsDeltaBroadcast = {
      siteId: bucket.siteId,
      siteName: bucket.siteName,
      deltas: bucket.delta,
      latestSummary: bucket.latestSummary,
      fleetTotals: bucket.fleetTotals,
      updatedAt: new Date().toISOString(),
    }

    return this.broadcastEvent(bucket.payload, {
      event: 'multisites.metrics.delta',
      channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(bucket.siteId)],
      data: broadcastPayload as unknown as Record<string, unknown>,
    })
  }

  async flushAll(): Promise<void> {
    const siteIds = Array.from(this.pending.keys())
    await Promise.all(siteIds.map((id) => this.flushSite(id)))
  }

  reset(): void {
    for (const bucket of this.pending.values()) {
      clearTimeout(bucket.timer)
    }
    this.pending.clear()
  }
}

export const liveBroadcaster = new LiveMetricsBroadcaster()
