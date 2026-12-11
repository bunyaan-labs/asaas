import type { Payload } from 'payload'
import { signMultisitesRequest } from '../../security/hmac'
import { assertSafeOutboundUrl } from '../../security/ssrf'
import { NetworkEventInputSchema, type NetworkEventInput } from '../../types'
import { resolveAgentCredentials } from '../../utils/agentCredentials'
import { getMultisitesOptions } from '../../utils/config'

export interface HubPushResult {
  ok: boolean
  status?: number
  data?: Record<string, unknown>
  error?: string
}

// ---------------------------------------------------------------------------
// On-demand 30s Live Active-Visitor Pulse State (per process)
// ---------------------------------------------------------------------------

let pulseExpiresAtMs = 0
let pulseTimer: ReturnType<typeof setTimeout> | null = null
let lastPulsePayload: Payload | null = null

export function stopLiveVisitorPulse(): void {
  pulseExpiresAtMs = 0
  if (pulseTimer) {
    clearTimeout(pulseTimer)
    pulseTimer = null
  }
}

export function startOrRefreshLiveVisitorPulse(
  payload: Payload,
  liveViewerActive: boolean,
  durationMs = 90_000,
): void {
  const opts = getMultisitesOptions(payload)
  if (opts?.agent.enableLiveVisitorPulse === false) {
    stopLiveVisitorPulse()
    return
  }

  if (!liveViewerActive) {
    return
  }

  lastPulsePayload = payload
  pulseExpiresAtMs = Math.max(pulseExpiresAtMs, Date.now() + durationMs)

  if (pulseTimer) {
    return
  }

  const scheduleNext = () => {
    if (Date.now() >= pulseExpiresAtMs || !lastPulsePayload) {
      stopLiveVisitorPulse()
      return
    }

    pulseTimer = setTimeout(async () => {
      pulseTimer = null
      const activePayload = lastPulsePayload
      if (!activePayload || Date.now() >= pulseExpiresAtMs) {
        stopLiveVisitorPulse()
        return
      }

      try {
        const activeOpts = getMultisitesOptions(activePayload)
        if (typeof activeOpts?.agent.getActiveVisitors === 'function') {
          const activeVisitors = await activeOpts.agent.getActiveVisitors(activePayload)
          const creds = await resolveAgentCredentials(activePayload)
          if (creds.siteId) {
            const res = await pushToHub(activePayload, '/api/multisites/hub/heartbeat', {
              siteId: creds.siteId,
              sentAt: new Date().toISOString(),
              isPulseOnly: true,
              activeVisitors,
              health: {
                siteId: creds.siteId,
                status: 'online',
                checkedAt: new Date().toISOString(),
                dbOk: true,
                maintenanceMode: false,
                uptimeSeconds: Math.floor(process.uptime()),
                memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
                activeVisitors,
                failedJobsCount: 0,
                ssoEnabled: activeOpts.agent.sso.enabled !== false,
              },
            })
            if (res.ok && res.data?.liveViewerActive === false) {
              stopLiveVisitorPulse()
              return
            }
          }
        }
      } catch {
        // Non-blocking: ignore transient pulse errors
      }

      if (Date.now() < pulseExpiresAtMs) {
        scheduleNext()
      } else {
        stopLiveVisitorPulse()
      }
    }, 30_000)

    if (typeof pulseTimer.unref === 'function') {
      pulseTimer.unref()
    }
  }

  scheduleNext()
}

export async function pushToHub(
  payload: Payload,
  apiPath: string,
  body: unknown,
): Promise<HubPushResult> {
  try {
    const creds = await resolveAgentCredentials(payload)
    if (!creds.hubUrl || !creds.siteId || !creds.signingSecret) {
      return { ok: false, error: 'Multisites agent credentials are not configured.' }
    }

    const opts = getMultisitesOptions(payload)
    const allowPrivate = Boolean(opts?.agent.allowPrivateNetworks)
    const base = await assertSafeOutboundUrl(creds.hubUrl, {
      allowPrivateNetworks: allowPrivate,
    })

    const apiPrefix = String((payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
    const normalizedPath = apiPath.startsWith('/api/')
      ? apiPath.replace(/^\/api/, apiPrefix)
      : apiPath.startsWith('/')
        ? apiPath
        : `/${apiPath}`

    const targetUrl = new URL(normalizedPath, `${base.origin}/`).toString()
    const pathname = new URL(targetUrl).pathname
    const rawBody = JSON.stringify(body ?? {})

    const signed = signMultisitesRequest({
      siteId: creds.siteId,
      secret: creds.signingSecret,
      method: 'POST',
      pathname,
      rawBody,
    })

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...signed.headers,
      },
      body: rawBody,
      signal: AbortSignal.timeout(4500),
    })

    const parsedData = (await response.json().catch(() => null)) as Record<string, unknown> | null

    if (response.ok && parsedData?.liveViewerActive === true) {
      startOrRefreshLiveVisitorPulse(payload, true)
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: parsedData ?? undefined,
        error:
          (typeof parsedData?.error === 'string' ? parsedData.error : null) ??
          `Hub responded with status ${response.status}`,
      }
    }

    return {
      ok: true,
      status: response.status,
      data: parsedData ?? {},
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/**
 * Non-blocking fire-and-forget helper to emit a significant operational event
 * (plus optional real-time `metricsDelta`) from a spoke site to the Hub.
 */
export function emitNetworkEvent(payload: Payload, input: NetworkEventInput): void {
  const parsed = NetworkEventInputSchema.safeParse(input)
  if (!parsed.success) {
    payload?.logger?.warn?.(
      `[@bunyaan/payload-multisites] Invalid emitNetworkEvent payload: ${parsed.error.message}`,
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

      await pushToHub(payload, '/api/multisites/hub/events', {
        ...parsed.data,
        siteId: parsed.data.siteId ?? creds.siteId,
        occurredAt: parsed.data.occurredAt ?? new Date().toISOString(),
      })
    } catch {
      // Never block or reject host application workflows
    }
  })()
}
