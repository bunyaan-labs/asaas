import type { Payload } from 'payload'
import type {
  BrandIdentity,
  NotificationChannel,
  NotificationSettingsData,
  NotifyRecipient,
} from '../types'
import { DEFAULT_SAAS_GATEWAY_URL, MANAGED_CLOUD_CONFIG } from '../constants/managedCloud'
import {
  authenticateAndMeterManagedUsage,
  hasExplicitTenantEntitlement,
  recordManagedChannelOutcome,
  signManagedRequest,
  type MeteredChannel,
} from '../services/managedQuota'
import { resolveBrandIdentity } from '../templates/compiler'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { getNotificationsConfig } from '../utils/config'

export interface SaaSGatewayDispatchArgs {
  payload: Payload
  settings: NotificationSettingsData
  event: string
  channels: NotificationChannel[]
  recipients?: NotifyRecipient
  data?: Record<string, unknown>
  subject?: string
  content?: string
  locale?: string
  brand?: BrandIdentity
}

export interface SaaSGatewayDispatchResult {
  success: boolean
  handled: boolean
  quotaExceeded?: boolean
  status?: number
  results?: Record<string, { success: boolean; error?: string }>
  error?: string
}

function mapToMeteredChannel(ch: NotificationChannel): MeteredChannel | null {
  if (ch === 'realtime' || ch === 'socket') return 'websocket'
  if (ch === 'push') return 'push'
  if (ch === 'telegram' || ch === 'apprise') return 'telegram'
  if (ch === 'whatsapp') return 'whatsapp'
  if (ch === 'email') return 'email'
  if (ch === 'sms') return 'sms'
  return null
}

/**
 * Dispatches multi-channel notifications through the Managed Bunyaan SaaS Gateway (`POST /notify`).
 * Used when `NotificationSettings.mode === 'saas'` and a `saasApiKey` is present.
 * Authenticates keys, enforces Redis burst rate limits & monthly quotas, and returns `handled: false`
 * cleanly if SaaS mode is inactive or unconfigured.
 */
export async function dispatchViaSaasGateway(
  args: SaaSGatewayDispatchArgs,
): Promise<SaaSGatewayDispatchResult> {
  const { payload, settings, event, channels, recipients, data, subject, content, locale } = args

  if (settings.mode !== 'saas') {
    return { success: false, handled: false }
  }

  if (!settings.saasApiKey) {
    logChannelWarning(
      payload,
      'saas-gateway',
      'SaaS mode is active, but no saasApiKey is connected in NotificationSettings. Falling back/skipping managed gateway dispatch.',
      { event },
    )
    return { success: false, handled: false, error: 'Missing SaaS API key' }
  }

  if (settings.saasStatus === 'canceled') {
    logChannelWarning(
      payload,
      'saas-gateway',
      'Managed subscription is canceled. Skipping SaaS gateway dispatch.',
      { event },
    )
    return {
      success: false,
      handled: true,
      quotaExceeded: true,
      status: 403,
      error: 'Managed subscription canceled',
    }
  }

  const pluginConfig = getNotificationsConfig(payload)
  const baseUrl = (
    pluginConfig.saasGatewayUrl ||
    MANAGED_CLOUD_CONFIG.gatewayUrl ||
    DEFAULT_SAAS_GATEWAY_URL
  ).replace(/\/+$/, '')

  const hasExplicitEntitlement = await hasExplicitTenantEntitlement(settings)
  const uniqueMetered = Array.from(
    new Set(channels.map(mapToMeteredChannel).filter((c): c is MeteredChannel => c !== null)),
  )

  if (hasExplicitEntitlement && uniqueMetered.length > 0) {
    for (const meteredChannel of uniqueMetered) {
      const check = await authenticateAndMeterManagedUsage({
        payload,
        settings,
        channel: meteredChannel,
        count: 1,
        gatewayUrl: baseUrl,
      })
      if (!check.allowed) {
        return {
          success: false,
          handled: true,
          quotaExceeded: check.status === 429,
          status: check.status,
          error:
            check.reason === 'rate_limit_exceeded'
              ? 'Managed rate limit exceeded'
              : `Managed ${meteredChannel} quota exceeded`,
        }
      }
    }
  }

  try {
    const brand =
      args.brand ??
      (await resolveBrandIdentity(payload, { settings, locale }).catch(() => ({}) as BrandIdentity))

    const hasBrand = Boolean(
      brand?.name || brand?.domain || brand?.serverUrl || brand?.logoUrl || brand?.iconUrl,
    )

    const bodyString = JSON.stringify({
      event,
      channels,
      recipients,
      data,
      subject,
      content,
      locale: locale || 'en',
      ...(hasBrand ? { brand } : {}),
      timestamp: Date.now(),
    })

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.saasApiKey}`,
      'X-SaaS-Key': settings.saasApiKey,
    }
    if (settings.tenantId) {
      headers['X-Tenant-ID'] = settings.tenantId
    }
    if (settings.saasSecretKey) {
      const signed = signManagedRequest(bodyString, settings.saasSecretKey)
      headers['X-Bunyaan-Signature'] = signed.signature
      headers['X-Bunyaan-Timestamp'] = signed.timestamp
    }
    if (brand?.name) {
      headers['X-Brand-Name'] = encodeURIComponent(brand.name)
    }
    if (brand?.domain) {
      headers['X-Brand-Domain'] = brand.domain
    }

    const res = await fetch(`${baseUrl}/notify`, {
      method: 'POST',
      headers,
      body: bodyString,
      signal: AbortSignal.timeout(8000),
    })

    if (res.status === 429) {
      await Promise.all(
        uniqueMetered.map((ch) =>
          recordManagedChannelOutcome({
            settings,
            channel: ch,
            delivered: hasExplicitEntitlement ? -1 : 0,
            throttled: 1,
          }),
        ),
      )
      const detail = await res.text().catch(() => 'Monthly plan quota exceeded')
      logChannelWarning(
        payload,
        'saas-gateway',
        `SaaS notification quota exceeded (HTTP 429). Upgrade plan in Notification Dashboard. Detail: ${detail}`,
        { event, channels },
      )
      return {
        success: false,
        handled: true,
        quotaExceeded: true,
        status: 429,
        error: 'SaaS plan quota exceeded',
      }
    }

    if (!res.ok) {
      await Promise.all(
        uniqueMetered.map((ch) =>
          recordManagedChannelOutcome({
            settings,
            channel: ch,
            sent: hasExplicitEntitlement ? 0 : 1,
            delivered: hasExplicitEntitlement ? -1 : 0,
            failed: 1,
            alsoUpdateHistory: !hasExplicitEntitlement,
          }),
        ),
      )
      const detail = await res.text().catch(() => res.statusText)
      logChannelWarning(payload, 'saas-gateway', `SaaS gateway returned HTTP ${res.status}`, {
        status: res.status,
        detail,
        event,
      })
      return {
        success: false,
        handled: true,
        status: res.status,
        error: `SaaS gateway HTTP ${res.status}`,
      }
    }

    const json = (await res.json().catch(() => ({}))) as {
      results?: Record<string, { success: boolean; error?: string }>
    }

    await Promise.all(
      uniqueMetered.map((ch) => {
        const chResult = json?.results?.[ch]
        const explicitlyFailed = chResult && chResult.success === false
        if (hasExplicitEntitlement) {
          if (!explicitlyFailed) return Promise.resolve()
          return recordManagedChannelOutcome({
            settings,
            channel: ch,
            delivered: -1,
            failed: 1,
          })
        }
        return recordManagedChannelOutcome({
          settings,
          channel: ch,
          sent: 1,
          delivered: explicitlyFailed ? 0 : 1,
          failed: explicitlyFailed ? 1 : 0,
          alsoUpdateHistory: true,
        })
      }),
    )

    return {
      success: true,
      handled: true,
      status: res.status,
      results: json?.results,
    }
  } catch (err: unknown) {
    await Promise.all(
      uniqueMetered.map((ch) =>
        recordManagedChannelOutcome({
          settings,
          channel: ch,
          sent: hasExplicitEntitlement ? 0 : 1,
          delivered: hasExplicitEntitlement ? -1 : 0,
          failed: 1,
          alsoUpdateHistory: !hasExplicitEntitlement,
        }),
      ),
    )
    const error = logChannelError(payload, 'saas-gateway', 'SaaS gateway request failed', err, {
      event,
    })
    return {
      success: false,
      handled: true,
      error,
    }
  }
}
