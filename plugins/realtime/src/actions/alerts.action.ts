'use server'

import { headers as getHeaders } from 'next/headers'
import {
  dismissAlert as dismissAlertService,
  markAlertsAsSeen as markAlertsAsSeenService,
  getUserAlerts as getUserAlertsService,
  getUserAlertsPaginated as getUserAlertsPaginatedService,
  getUnseenAlertsCount as getUnseenAlertsCountService,
} from '../channels/alerts'
import {
  getIsAdminFromPayload,
  getNotificationsConfig,
  getSettingsGlobalFromPayload,
} from '../utils/config'
import { MANAGED_CLOUD_CONFIG } from '../constants/managedCloud'
import type { AlertStatus } from '../types'

async function resolvePayload() {
  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  return getPayload({ config })
}

/**
 * Server Action: Retrieves alerts for the current authenticated user.
 */
export async function getUserAlertsAction(
  options: {
    limit?: number
    status?: AlertStatus | 'all'
    unseenOnly?: boolean
    sort?: string | string[]
  } = {},
): Promise<any[]> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) {
      return []
    }

    const docs = await getUserAlertsService(payload, user.id, options)
    // Return plain serialized objects to avoid any non-serializable Next.js boundary issues
    return JSON.parse(JSON.stringify(docs))
  } catch (err) {
    console.error('[Alerts:Action] getUserAlertsAction error:', err)
    return []
  }
}

/**
 * Server Action: Dismisses a single alert for the current authenticated user.
 */
export async function dismissAlertAction(alertId: string | number): Promise<boolean> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) {
      return false
    }

    return await dismissAlertService(payload, alertId, user.id)
  } catch (err) {
    console.error('[Alerts:Action] dismissAlertAction error:', err)
    return false
  }
}

/**
 * Server Action: Marks unseen alert(s) for the current user as seen.
 * If alertIds is provided, only those specific alerts are marked as seen.
 * Otherwise, all unseen alerts are marked as seen.
 */
export async function markAlertsAsSeenAction(
  alertIds?: (string | number)[] | string | number,
): Promise<boolean> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) {
      return false
    }

    return await markAlertsAsSeenService(payload, user.id, alertIds)
  } catch (err) {
    console.error('[Alerts:Action] markAlertsAsSeenAction error:', err)
    return false
  }
}

/**
 * Server Action: Marks a single alert as seen for the current authenticated user.
 */
export async function markAlertAsSeenAction(alertId: string | number): Promise<boolean> {
  return markAlertsAsSeenAction([alertId])
}

/**
 * Server Action: Retrieves paginated alerts along with unseen count for the current user.
 * Perfect for infinite-scrolling dropdowns and lazy-loaded notification panels.
 */
export async function getDropdownAlertsAction(
  options: {
    page?: number
    limit?: number
    status?: AlertStatus | 'all'
    unseenOnly?: boolean
    sort?: string | string[]
  } = {},
): Promise<{
  docs: any[]
  totalDocs: number
  totalPages: number
  page: number
  hasNextPage: boolean
  nextPage: number | null
  unseenCount: number
}> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) {
      return {
        docs: [],
        totalDocs: 0,
        totalPages: 0,
        page: 1,
        hasNextPage: false,
        nextPage: null,
        unseenCount: 0,
      }
    }

    const result = await getUserAlertsPaginatedService(payload, user.id, options)
    return JSON.parse(JSON.stringify(result))
  } catch (err) {
    console.error('[Alerts:Action] getDropdownAlertsAction error:', err)
    return {
      docs: [],
      totalDocs: 0,
      totalPages: 0,
      page: 1,
      hasNextPage: false,
      nextPage: null,
      unseenCount: 0,
    }
  }
}

/**
 * Server Action: Quick lookup for current user's unseen active alerts count.
 */
export async function getUnseenAlertsCountAction(): Promise<number> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) return 0

    return await getUnseenAlertsCountService(payload, user.id)
  } catch (err) {
    console.error('[Alerts:Action] getUnseenAlertsCountAction error:', err)
    return 0
  }
}

/**
 * Server Action: Fetches active alerts created after a given ISO timestamp.
 * Used for live toast reconciliation when WebSockets disconnect, tab is in background, or between navigations.
 */
export async function getLatestAlertsSinceAction(sinceTimestamp?: string): Promise<{
  docs: any[]
  unseenCount: number
}> {
  try {
    if (!sinceTimestamp) {
      return { docs: [], unseenCount: 0 }
    }

    const sinceDate = new Date(sinceTimestamp)
    if (isNaN(sinceDate.getTime())) {
      return { docs: [], unseenCount: 0 }
    }

    // Enforce maximum 2-minute lookback window so historical alerts never fire as live toasts
    const maxLookback = new Date(Date.now() - 2 * 60 * 1000)
    const effectiveSinceDate = sinceDate.getTime() < maxLookback.getTime() ? maxLookback : sinceDate

    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) return { docs: [], unseenCount: 0 }

    const conditions: any[] = [
      { recipient: { equals: user.id } },
      { status: { equals: 'active' } },
      { seen: { equals: false } },
      { createdAt: { greater_than: effectiveSinceDate } },
    ]

    const [alertsRes, unseenCount] = await Promise.all([
      payload.find({
        collection: 'alerts' as any,
        where: { and: conditions },
        sort: '-createdAt',
        limit: 10,
        overrideAccess: true,
      }),
      getUnseenAlertsCountService(payload, user.id),
    ])

    return {
      docs: JSON.parse(JSON.stringify(alertsRes.docs)),
      unseenCount,
    }
  } catch (err) {
    console.error('[Alerts:Action] getLatestAlertsSinceAction error:', err)
    return { docs: [], unseenCount: 0 }
  }
}

export interface NotificationClientConfig {
  wsHost: string
  wsPort: number
  wsAppKey: string
  forceTLS: boolean
  cluster: string
  authEndpoint: string
  channels: string[]
}

/**
 * Server Action: Exposes safe public WebSocket configuration to client components.
 */
export async function getNotificationClientConfigAction(): Promise<NotificationClientConfig | null> {
  try {
    const payload = await resolvePayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) return null

    const settingsSlug = getSettingsGlobalFromPayload(payload)
    const settings = (await payload.findGlobal({
      slug: settingsSlug as any,
      overrideAccess: true,
    })) as any

    if (
      !settings?.enabled ||
      (settings.mode !== 'self-hosted' && settings.mode !== 'saas') ||
      settings.wsEnabled === false ||
      (settings.mode === 'saas' && settings.saasStatus === 'canceled')
    ) {
      return null
    }

    const wsHost =
      settings.wsHost ||
      (settings.mode === 'saas'
        ? process.env.NEXT_PUBLIC_WS_HOST ||
          process.env.SAAS_WS_HOST ||
          (settings.saasApiKey ? MANAGED_CLOUD_CONFIG.soketi.host : undefined)
        : undefined)
    const wsAppKey =
      settings.wsAppKey ||
      (settings.mode === 'saas'
        ? process.env.NEXT_PUBLIC_WS_APP_KEY ||
          process.env.SAAS_WS_APP_KEY ||
          (settings.saasApiKey ? MANAGED_CLOUD_CONFIG.soketi.appKey : undefined)
        : undefined)

    if (!wsHost || !wsAppKey) {
      return null
    }

    const rawHost = String(wsHost)
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '')
    const port = Number(settings.wsPort || (settings.mode === 'saas' ? 443 : 6001))
    const isHttps =
      Boolean(settings.wsForceTLS) || String(wsHost).startsWith('https') || port === 443
    const cluster = String(settings.wsCluster || 'mt1')

    const apiRoute = String((payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
    const wsPrefix = getNotificationsConfig(payload).endpoints.prefix || '/ws'
    const normalizedWsPrefix = wsPrefix.startsWith('/') ? wsPrefix : `/${wsPrefix}`
    const authEndpoint = `${apiRoute}${normalizedWsPrefix}/auth`

    const userChannel = `private-user-${String(user.id)}`
    const checkAdmin = getIsAdminFromPayload(payload)
    const channels = checkAdmin(user)
      ? [userChannel, 'private-admin-notifications', 'notifications']
      : [userChannel]

    return {
      wsHost: rawHost,
      wsPort: port,
      wsAppKey: String(wsAppKey),
      forceTLS: isHttps,
      cluster,
      authEndpoint,
      channels,
    }
  } catch (err) {
    console.error('[Alerts:Action] getNotificationClientConfigAction error:', err)
    return null
  }
}
