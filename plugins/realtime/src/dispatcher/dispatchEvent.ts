import crypto from 'node:crypto'
import type { Payload } from 'payload'

import type {
  BrandIdentity,
  DispatchTarget,
  NotificationEvent,
  NotificationSettingsData,
} from '../types'
import { DEFAULT_SAAS_GATEWAY_URL, MANAGED_CLOUD_CONFIG } from '../constants/managedCloud'
import {
  authenticateAndMeterManagedUsage,
  recordManagedChannelOutcome,
  signManagedRequest,
} from '../services/managedQuota'
import { resolveBrandIdentity } from '../templates/compiler'
import { getNotificationsConfig } from '../utils/config'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { buildSafeRealtimeEventData, sanitizeNotificationData } from '../utils/sanitizeData'

// ---------------------------------------------------------------------------
// Signature Helper for Self-Hosted Pusher-Compatible WebSockets (Sockudo, Soketi, etc.)
// ---------------------------------------------------------------------------

function signPusherRequest({
  appKey,
  appSecret,
  host,
  protocol,
  path,
  body,
}: {
  appKey: string
  appSecret: string
  host: string
  protocol: string
  path: string
  body: string
}): string {
  const bodyMd5 = crypto.createHash('md5').update(body).digest('hex')
  const authTimestamp = Math.floor(Date.now() / 1000).toString()

  const queryParams = {
    auth_key: appKey,
    auth_timestamp: authTimestamp,
    auth_version: '1.0',
    body_md5: bodyMd5,
  }

  // Sort query parameters alphabetically by key
  const sortedKeys = Object.keys(queryParams).sort() as Array<keyof typeof queryParams>
  const queryString = sortedKeys.map((key) => `${key}=${queryParams[key]}`).join('&')

  const signString = `POST\n${path}\n${queryString}`
  const signature = crypto.createHmac('sha256', appSecret).update(signString).digest('hex')

  return `${protocol}://${host}${path}?${queryString}&auth_signature=${signature}`
}

// ---------------------------------------------------------------------------
// Target Resolution
// ---------------------------------------------------------------------------

/**
 * Resolves the concrete HTTP endpoint and auth headers from the
 * persisted `NotificationSettings` Global document.
 *
 * Returns `null` when the configuration is incomplete (e.g. self-hosted
 * mode but no `sockudoUrl`), which causes the dispatcher to silently
 * skip the event — graceful degradation.
 *
 * @internal
 */
export function resolveTargets(
  settings: NotificationSettingsData,
  event: NotificationEvent,
  gatewayOverride?: string,
  brand?: BrandIdentity,
): DispatchTarget[] {
  const targets: DispatchTarget[] = []

  if (settings.mode === 'saas') {
    if (settings.saasApiKey && settings.saasStatus !== 'canceled') {
      const baseUrl = gatewayOverride ?? MANAGED_CLOUD_CONFIG.gatewayUrl ?? DEFAULT_SAAS_GATEWAY_URL
      const fallbackBrand: BrandIdentity = brand ?? {
        ...(settings.senderName || settings.emailFromName || process.env.NEXT_PUBLIC_SITE_NAME
          ? {
              name:
                settings.senderName || settings.emailFromName || process.env.NEXT_PUBLIC_SITE_NAME,
            }
          : {}),
        ...(settings.brandDomain || process.env.NEXT_PUBLIC_SERVER_URL
          ? {
              serverUrl: (settings.brandDomain || process.env.NEXT_PUBLIC_SERVER_URL || '').replace(
                /\/+$/,
                '',
              ),
            }
          : {}),
        ...(settings.brandLogoUrl ? { logoUrl: settings.brandLogoUrl } : {}),
        ...(settings.brandIconUrl ? { iconUrl: settings.brandIconUrl } : {}),
      }
      const hasBrand = Boolean(
        fallbackBrand.name ||
        fallbackBrand.domain ||
        fallbackBrand.serverUrl ||
        fallbackBrand.logoUrl ||
        fallbackBrand.iconUrl,
      )
      const bodyStr = JSON.stringify({
        ...event,
        ...(settings.tenantId ? { tenantId: settings.tenantId } : {}),
        ...(hasBrand ? { brand: fallbackBrand } : {}),
        data: sanitizeNotificationData(event.data),
      })
      const headers: Record<string, string> = {
        Authorization: `Bearer ${settings.saasApiKey}`,
        'X-SaaS-Key': settings.saasApiKey,
        'Content-Type': 'application/json',
        ...(settings.tenantId ? { 'X-Tenant-ID': settings.tenantId } : {}),
      }
      if (settings.saasSecretKey) {
        const signed = signManagedRequest(bodyStr, settings.saasSecretKey)
        headers['X-Bunyaan-Signature'] = signed.signature
        headers['X-Bunyaan-Timestamp'] = signed.timestamp
      }
      targets.push({
        url: `${baseUrl.replace(/\/+$/, '')}/dispatch`,
        headers,
        // SaaS Gateway expects the raw event payload enriched with tenant/brand metadata
        body: bodyStr,
      })
    }
    return targets
  }

  // ---- Self-Hosted: Pusher-Compatible WebSockets (Sockudo, Soketi, etc.) ----
  if (settings.wsEnabled !== false) {
    if (settings.wsHost) {
      if (settings.wsAppId && settings.wsAppKey && settings.wsAppSecret) {
        const rawHost = settings.wsHost.replace(/^https?:\/\//, '').replace(/\/+$/, '')
        const protocol =
          settings.wsForceTLS || settings.wsHost.startsWith('https') || settings.wsPort === 443
            ? 'https'
            : 'http'
        const port = settings.wsPort ? `:${settings.wsPort}` : ''

        const path = `/apps/${settings.wsAppId}/events`

        // Pusher HTTP API requires stringified data. Honor explicit scoped channels or fallback to collection + 'notifications'
        const explicitChannels = Array.isArray(event.channels)
          ? Array.from(new Set(event.channels.filter(Boolean)))
          : []
        const targetChannels =
          explicitChannels.length > 0
            ? explicitChannels
            : Array.from(new Set([event.collection, 'notifications'].filter(Boolean)))

        const pusherBody = JSON.stringify({
          name: event.event,
          channels: targetChannels,
          data: buildSafeRealtimeEventData(event.data, event.timestamp),
        })

        const finalUrl = signPusherRequest({
          appKey: settings.wsAppKey,
          appSecret: settings.wsAppSecret,
          host: `${rawHost}${port}`,
          protocol,
          path,
          body: pusherBody,
        })

        targets.push({
          url: finalUrl,
          headers: {
            'Content-Type': 'application/json',
          },
          body: pusherBody,
        })
      } else {
        logChannelWarning(
          undefined,
          'realtime',
          'WebSocket host is configured, but wsAppId, wsAppKey, or wsAppSecret is missing. Skipping WebSocket dispatch.',
        )
      }
    }
  }

  // ---- Self-Hosted: Apprise ----
  if (settings.appriseUrl) {
    const baseUrl = settings.appriseUrl.replace(/\/+$/, '')
    const configKey = settings.appriseConfigKey || 'apprise'
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }

    if (settings.appriseBearerToken) {
      headers['Authorization'] = `Bearer ${settings.appriseBearerToken}`
    }

    // Apprise expects a specific JSON shape for push notifications
    const appriseBody: Record<string, any> = {
      title: event.event,
      body: JSON.stringify(sanitizeNotificationData(event.data)),
    }

    if (settings.appriseTags) {
      appriseBody.tags = settings.appriseTags
    }

    targets.push({
      url: `${baseUrl}/notify/${configKey}`,
      headers,
      body: JSON.stringify(appriseBody),
    })
  }

  return targets
}

// ---------------------------------------------------------------------------
// Central Dispatcher
// ---------------------------------------------------------------------------

/**
 * Asynchronously dispatches a notification event to the configured targets,
 * awaiting global settings retrieval and network transport with timeout.
 */
export async function dispatchEventAsync(
  payload: Payload,
  event: NotificationEvent,
  options?: { saasGatewayUrl?: string },
): Promise<void> {
  try {
    const eventWithTimestamp: NotificationEvent = {
      ...event,
      timestamp: event.timestamp ?? Date.now(),
    }

    const pluginConfig = getNotificationsConfig(payload)
    const rawSettings = await payload
      .findGlobal({ slug: pluginConfig.settingsGlobal as any, overrideAccess: true })
      .catch((settingsError: unknown) => {
        logChannelError(
          payload,
          'realtime',
          'Could not read NotificationSettings global',
          settingsError,
        )
        return null
      })

    if (!rawSettings) {
      logChannelWarning(
        payload,
        'realtime',
        'NotificationSettings global unavailable; skipping realtime dispatch.',
      )
      return
    }
    const settings = rawSettings as unknown as NotificationSettingsData
    if (!settings.enabled) {
      logChannelWarning(
        payload,
        'realtime',
        'Notifications are globally disabled in NotificationSettings.',
      )
      return
    }

    const effectiveGatewayUrl = options?.saasGatewayUrl ?? pluginConfig.saasGatewayUrl
    if (settings.mode === 'saas' && settings.saasApiKey) {
      const quotaRes = await authenticateAndMeterManagedUsage({
        payload,
        settings,
        channel: 'websocket',
        count: 1,
        gatewayUrl: effectiveGatewayUrl,
      })
      if (!quotaRes.allowed) {
        return
      }
    }

    const brand =
      settings.mode === 'saas'
        ? await resolveBrandIdentity(payload, { settings }).catch(() => undefined)
        : undefined

    const targets = resolveTargets(settings, eventWithTimestamp, effectiveGatewayUrl, brand)
    if (targets.length === 0) {
      logChannelWarning(
        payload,
        'realtime',
        `No active WebSocket/Apprise targets configured (mode: ${settings.mode || 'self-hosted'}). Skipping realtime dispatch.`,
        { event: event.event },
      )
      return
    }

    let succeededTargets = 0
    await Promise.allSettled(
      targets.map(async (target) => {
        try {
          const res = await fetch(target.url, {
            method: 'POST',
            headers: target.headers,
            body: target.body,
            signal: AbortSignal.timeout(5000),
          })
          if (res.ok) {
            succeededTargets += 1
          } else {
            const errorBody = await res.text().catch(() => 'No response body')
            logChannelWarning(
              payload,
              'realtime',
              `Dispatch returned status ${res.status} for target ${target.url.split('?')[0]}`,
              { status: res.status, response: errorBody, event: event.event },
            )
          }
        } catch (fetchError: unknown) {
          logChannelError(
            payload,
            'realtime',
            `Network failure dispatching to ${target.url.split('?')[0]}`,
            fetchError,
            { event: event.event },
          )
        }
      }),
    )

    if (succeededTargets === 0 && settings.mode === 'saas' && settings.saasApiKey) {
      await recordManagedChannelOutcome({
        settings,
        channel: 'websocket',
        delivered: -1,
        failed: 1,
      })
    }
  } catch (outerError: unknown) {
    logChannelError(payload, 'realtime', 'Unexpected realtime dispatcher error', outerError)
  }
}

/**
 * Dispatches a notification event to the configured target.
 *
 * **Design guarantees:**
 * 1. The entire function body is wrapped in `try/catch` — it never throws.
 * 2. If notifications are disabled or misconfigured, it returns immediately.
 *
 * @param payload  - The Payload instance (used to read the Global).
 * @param event    - The notification event to dispatch.
 * @param options  - Optional overrides (e.g. custom gateway URL).
 */
export function dispatchEvent(
  payload: Payload,
  event: NotificationEvent,
  options?: { saasGatewayUrl?: string },
): void {
  void dispatchEventAsync(payload, event, options)
}
