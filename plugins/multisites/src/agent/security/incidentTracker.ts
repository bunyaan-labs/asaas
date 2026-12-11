import type { Payload } from 'payload'
import { SecurityFindingSchema, type SecurityFinding } from '../../types'
import { resolveAgentCredentials } from '../../utils/agentCredentials'
import { getMultisitesOptions } from '../../utils/config'
import { pushToHub } from '../services/hubPushClient'

interface SlidingBucket {
  timestamps: number[]
  lastReportedAt?: number
}

const DEFAULT_REPORT_COOLDOWN_MS = 60_000
const slidingBuckets = new Map<string, SlidingBucket>()

/**
 * Records a timestamped security signal in a sliding window and returns true
 * if the count within `windowMs` has reached `threshold` and the per-key
 * cooldown has elapsed (preventing Hub self-DoS amplification during bursts).
 */
export function recordSlidingSignal(
  key: string,
  windowMs: number,
  threshold: number,
  nowMs = Date.now(),
  cooldownMs = DEFAULT_REPORT_COOLDOWN_MS,
): { triggered: boolean; count: number } {
  const cutoff = nowMs - windowMs
  const existing = slidingBuckets.get(key)
  const kept = existing ? existing.timestamps.filter((t) => t > cutoff) : []
  kept.push(nowMs)

  const reachedThreshold = kept.length >= threshold
  const cooldownExpired =
    existing?.lastReportedAt === undefined || nowMs - existing.lastReportedAt >= cooldownMs
  const triggered = reachedThreshold && cooldownExpired

  slidingBuckets.set(key, {
    timestamps: kept,
    lastReportedAt: triggered ? nowMs : existing?.lastReportedAt,
  })

  // Prune map opportunistically if large
  if (slidingBuckets.size > 5000) {
    for (const [k, v] of slidingBuckets) {
      if (v.timestamps.length === 0 || v.timestamps[v.timestamps.length - 1]! < nowMs - 3_600_000) {
        slidingBuckets.delete(k)
      }
    }
  }

  return {
    triggered,
    count: kept.length,
  }
}

export function resetSlidingSignals(): void {
  slidingBuckets.clear()
}

export function maskIpAddress(ip?: string | null): string {
  if (!ip || typeof ip !== 'string') return 'unknown'
  const trimmed = ip.trim()
  if (trimmed.includes('.')) {
    const parts = trimmed.split('.')
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`
    }
  }
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').filter(Boolean)
    return `${parts.slice(0, 3).join(':')}::/48`
  }
  return 'masked'
}

export function maskEmailAddress(email?: string | null): string {
  if (!email || typeof email !== 'string' || !email.includes('@')) return 'unknown'
  const [local, domain] = email.trim().toLowerCase().split('@')
  if (!local || !domain) return 'unknown'
  const visible = local.length <= 2 ? local[0] ?? '*' : local.slice(0, 2)
  return `${visible}***@${domain}`
}

/**
 * Non-blocking push of a security incident or posture finding to the Hub.
 */
export function reportSecurityIncident(payload: Payload, finding: SecurityFinding): void {
  const parsed = SecurityFindingSchema.safeParse(finding)
  if (!parsed.success) {
    payload?.logger?.warn?.(
      `[@bunyaan/payload-multisites] Invalid security finding skipped: ${parsed.error.message}`,
    )
    return
  }

  const opts = getMultisitesOptions(payload)
  if (!opts || (opts.role !== 'agent' && opts.role !== 'both')) {
    return
  }

  void (async () => {
    try {
      const creds = await resolveAgentCredentials(payload)
      if (!creds.siteId || !creds.hubUrl || !creds.signingSecret) return

      await pushToHub(payload, '/api/multisites/hub/incidents', {
        siteId: creds.siteId,
        finding: {
          ...parsed.data,
          occurredAt: parsed.data.occurredAt ?? new Date().toISOString(),
        },
      })
    } catch {
      // Never block host requests
    }
  })()
}
