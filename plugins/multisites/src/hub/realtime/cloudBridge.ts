import type { Payload } from 'payload'

export type MultisitesNotificationMode = 'bunyaan-realtime-cloud' | 'smtp-email-only'

export interface BunyaanRealtimeCloudStatus {
  active: boolean
  notificationMode: MultisitesNotificationMode
  subscriptionStatus?: string
  reason?: string
  settings?: Record<string, unknown>
  clientWsConfig?: {
    wsHost: string
    wsPort: number
    wsAppKey: string
    forceTLS: boolean
    cluster: string
    authEndpoint: string
  }
}

const ACTIVE_SAAS_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing'])

async function loadRealtimePackage(): Promise<any | null> {
  try {
    return await import('@bunyaan/payload-realtime')
  } catch {
    return null
  }
}

function resolveSettingsGlobalSlug(payload: Payload, rt: any): string {
  try {
    if (rt && typeof rt.getSettingsGlobalFromPayload === 'function') {
      return String(rt.getSettingsGlobalFromPayload(payload) || 'notification-settings')
    }
    if (rt && typeof rt.getNotificationsConfig === 'function') {
      const cfg = rt.getNotificationsConfig(payload)
      if (cfg?.settingsGlobal) return String(cfg.settingsGlobal)
    }
  } catch {
    // fallback to default global slug
  }
  return 'notification-settings'
}

/**
 * Mirrors `@bunyaan/payload-realtime`'s `getNotificationClientConfigAction` so
 * activating Bunyaan Realtime Cloud in `NotificationSettings` connects the Multisites Hub
 * identically to website notifications (with `/api/ws/auth` and `MANAGED_CLOUD_CONFIG.soketi`).
 */
function resolveSaasClientWsConfig(
  payload: Payload,
  settings: Record<string, unknown>,
  rt: any,
): BunyaanRealtimeCloudStatus['clientWsConfig'] | undefined {
  const managedSoketi = rt?.MANAGED_CLOUD_CONFIG?.soketi
  const explicitWsHost =
    typeof settings.wsHost === 'string' && settings.wsHost.trim() ? settings.wsHost.trim() : ''

  const wsHost =
    explicitWsHost ||
    process.env.NEXT_PUBLIC_WS_HOST ||
    process.env.SAAS_WS_HOST ||
    (managedSoketi?.host ? String(managedSoketi.host) : undefined) ||
    'ws.bunyaan.io'

  const wsAppKey =
    (typeof settings.wsAppKey === 'string' && settings.wsAppKey.trim()) ||
    process.env.NEXT_PUBLIC_WS_APP_KEY ||
    process.env.SAAS_WS_APP_KEY ||
    (managedSoketi?.appKey ? String(managedSoketi.appKey) : undefined)

  if (!wsHost || !wsAppKey) {
    return undefined
  }

  const rawHost = String(wsHost)
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')
  const defaultPort = Number(managedSoketi?.port || 443)
  const wsPort = explicitWsHost ? Number(settings.wsPort || defaultPort) : defaultPort
  const forceTLS =
    settings.wsForceTLS !== undefined && explicitWsHost
      ? Boolean(settings.wsForceTLS)
      : String(wsHost).startsWith('https') || wsPort === 443 || managedSoketi?.forceTLS !== false
  const cluster = String(settings.wsCluster || managedSoketi?.cluster || 'mt1')

  const apiRoute = String((payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
  let wsPrefix = '/ws'
  try {
    if (rt && typeof rt.getNotificationsConfig === 'function') {
      const rtCfg = rt.getNotificationsConfig(payload)
      if (rtCfg?.endpoints?.prefix) {
        wsPrefix = String(rtCfg.endpoints.prefix)
      }
    }
  } catch {
    // keep default /ws prefix
  }
  const normalizedWsPrefix = wsPrefix.startsWith('/') ? wsPrefix : `/${wsPrefix}`
  const authEndpoint = `${apiRoute}${normalizedWsPrefix}/auth`

  return {
    wsHost: rawHost,
    wsPort,
    wsAppKey: String(wsAppKey),
    forceTLS,
    cluster,
    authEndpoint,
  }
}

/**
 * STRICT Realtime Subscription Enforcement for Hubs:
 * - Self-Hosted Hubs ONLY unlock live Realtime notifications & WebSocket streaming
 *   when `@bunyaan/payload-realtime` is configured in Managed SaaS mode (`mode === 'saas'`)
 *   with an ACTIVE Bunyaan Realtime Cloud subscription (`saasStatus` = `'active' | 'trialing'`)
 *   and a valid `saasApiKey`.
 * - Without an active subscription, the Hub runs in `smtp-email-only` mode: no live WebSockets,
 *   no Push/Telegram/WhatsApp/SMS, only SMTP email delivery via `payload.sendEmail`.
 */
export async function getBunyaanRealtimeCloudStatus(
  payload: Payload,
): Promise<BunyaanRealtimeCloudStatus> {
  try {
    const rt = await loadRealtimePackage()
    const globals = (payload.config?.globals ?? []) as Array<{ slug: string }>
    const slug = resolveSettingsGlobalSlug(payload, rt)
    if (!globals.some((g) => g.slug === slug)) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        reason:
          'Bunyaan Realtime (`@bunyaan/payload-realtime`) is not mounted on this Hub. Notifications are limited to SMTP email only.',
      }
    }

    const settings = (await (payload.findGlobal as any)({
      slug,
      overrideAccess: true,
    })) as Record<string, unknown> | null

    if (!settings) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        reason:
          'NotificationSettings global is empty. Notifications are limited to SMTP email only.',
      }
    }

    const subscriptionStatus =
      typeof settings.saasStatus === 'string' && settings.saasStatus.trim()
        ? settings.saasStatus.trim().toLowerCase()
        : 'unconnected'

    if (settings.enabled !== true) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        subscriptionStatus,
        reason:
          'Notifications are disabled in NotificationSettings. Hub notifications are limited to SMTP email only.',
        settings,
      }
    }

    if (settings.wsEnabled === false) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        subscriptionStatus,
        reason:
          'WebSocket channel is disabled in NotificationSettings. Hub notifications are limited to SMTP email only.',
        settings,
      }
    }

    if (settings.mode !== 'saas') {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        subscriptionStatus,
        reason:
          'Self-Hosted Hubs require an active Bunyaan Realtime Cloud subscription (`mode: saas`) to enable Realtime notifications. Using SMTP email only.',
        settings,
      }
    }

    if (!ACTIVE_SAAS_SUBSCRIPTION_STATUSES.has(subscriptionStatus)) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        subscriptionStatus,
        reason: `Bunyaan Realtime Cloud subscription is "${subscriptionStatus}". An active subscription ("active" or "trialing") is required for Realtime notifications; using SMTP email only.`,
        settings,
      }
    }

    const saasApiKey = typeof settings.saasApiKey === 'string' ? settings.saasApiKey.trim() : ''
    if (!saasApiKey) {
      return {
        active: false,
        notificationMode: 'smtp-email-only',
        subscriptionStatus,
        reason: 'Bunyaan Realtime Cloud SaaS API key is not configured. Using SMTP email only.',
        settings,
      }
    }

    const clientWsConfig = resolveSaasClientWsConfig(payload, settings, rt)

    return {
      active: true,
      notificationMode: 'bunyaan-realtime-cloud',
      subscriptionStatus,
      settings,
      clientWsConfig,
    }
  } catch (err) {
    return {
      active: false,
      notificationMode: 'smtp-email-only',
      reason: err instanceof Error ? err.message : String(err),
    }
  }
}

export async function isBunyaanRealtimeCloudActive(payload: Payload): Promise<boolean> {
  const status = await getBunyaanRealtimeCloudStatus(payload)
  return status.active
}
