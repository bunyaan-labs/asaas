import type { Config } from 'payload'

import { createNotificationSettingsGlobal } from './globals/NotificationSettings'
import { createRealtimeLogsCollection } from './collections/RealtimeLogs'
import { createNotificationPreferencesCollection } from './collections/NotificationPreferences'
import { createAlertsCollection } from './collections/Alerts'
import { createPushSubscriptionsCollection } from './collections/PushSubscriptions'
import { createAfterChangeHook } from './hooks/createAfterChangeHook'
import { createAfterDeleteHook } from './hooks/createAfterDeleteHook'
import { eventRegistry as moduleEventRegistry, EventRegistry } from './registry/eventRegistry'
import { registerAdminNotificationEvents } from './registry/adminEvents'
import {
  registerNotificationContent,
  registerNotificationTemplates,
} from './templates/defaultContent'
import { buildNotificationsConfig } from './utils/config'
import { isRequestAdmin } from './utils/roles'
import {
  ADMIN_CHANNEL_RE,
  USER_CHANNEL_RE,
  isPresencePusherChannel,
  isProtectedPusherChannel,
  isValidPusherChannelName,
  isValidPusherSocketId,
  timingSafeEqualString,
} from './utils/wsSecurity'
import { generateVapidKeys } from './channels/push'
import { DEFAULT_SAAS_GATEWAY_URL, MANAGED_CLOUD_CONFIG } from './constants/managedCloud'
import { ALERTS_MARK_READ_BATCH_SIZE } from './constants/limits'
import { createBillingEndpoints } from './endpoints/billingEndpoints'
import { createNotificationAnalyticsGlobal } from './globals/NotificationAnalytics'
import {
  authenticateAndMeterManagedUsage,
  cacheTenantEntitlement,
  deriveTenantId,
  getManagedBillingStatus,
  getManagedUsageAnalytics,
  MANAGED_ANALYTICS_GATE_MESSAGE,
  recordManagedChannelOutcome,
  resetManagedQuotaMemoryStore,
  signManagedRequest,
  verifyManagedWebhookSignature,
  verifyTenantSubscription,
} from './services/managedQuota'
import {
  createTelegramConnectLink,
  findOrUpsertTelegramPreference,
  getTelegramLinkStatus,
  handleTelegramInboundWebhook,
} from './utils/telegramOnboarding'
import { notify } from './dispatcher/notify'
import type { CollectionHookConfig, PluginOptions } from './types'

// ---------------------------------------------------------------------------
// Re-exports — public API surface
// ---------------------------------------------------------------------------

// Core dispatchers & payload utilities
export { dispatchEvent, dispatchEventAsync, resolveTargets } from './dispatcher/dispatchEvent'
export { notify }
export { sanitizeNotificationData, buildSafeRealtimeEventData } from './utils/sanitizeData'
export {
  dispatchViaSaasGateway,
  type SaaSGatewayDispatchArgs,
  type SaaSGatewayDispatchResult,
} from './dispatcher/saasGateway'
export {
  MANAGED_BILLING_PORTAL_URL,
  MANAGED_EARLY_ACCESS_URL,
  DEFAULT_SAAS_GATEWAY_URL,
  DEFAULT_SAAS_CONNECT_URL,
  MANAGED_CLOUD_CONFIG,
  MANAGED_TIER_CATALOG,
  MANAGED_PRICING_TIERS,
  resolveManagedTierEntitlement,
  type ManagedTierEntitlement,
} from './constants/managedCloud'
export {
  signManagedRequest,
  verifyManagedWebhookSignature,
  verifyTenantSubscription,
  authenticateAndMeterManagedUsage,
  getManagedBillingStatus,
  cacheTenantEntitlement,
  resetManagedQuotaMemoryStore,
  type MeteredChannel,
  type QuotaCheckResult,
} from './services/managedQuota'

// Omnichannel channel dispatchers
export { dispatchEmail } from './channels/email'
export { dispatchSMS } from './channels/sms'
export { dispatchRealtime } from './channels/realtime'
export { dispatchDatabase } from './channels/database'
export {
  dispatchPush,
  generateVapidKeys,
  buildVapidAuthHeader,
  encryptWebPushPayload,
  type VapidKeyPair,
  type WebPushPayload,
  type DispatchPushArgs,
  type DispatchPushResult,
} from './channels/push'
export {
  dispatchApprise,
  dispatchWhatsApp,
  dispatchTelegram,
  type DispatchAppriseArgs,
  type DispatchWhatsAppArgs,
  type DispatchTelegramArgs,
  type DispatchChatResult,
} from './channels/apprise'
export {
  resolveAllowedChannels,
  isWithinQuietHours,
  type QuietHoursConfig,
  type CategoryPreferenceEntry,
  type ChannelResolutionArgs,
} from './services/channelRouter'
export { dispatchOutboundWebhook, type OutboundWebhookPayload } from './webhooks/outboundWebhook'
export { getPushServiceWorkerScript } from './realtime/getPushServiceWorkerScript'

// In-App Alerts Channel & Actions
export {
  dispatchAlert,
  createAlert,
  addAlert,
  dispatchAdminAlert,
  createAdminAlerts,
  resolveAlerts,
  dismissAlert,
  markAlertsAsSeen,
  markAlertAsSeen,
  getUserAlerts,
  getUserAlertsPaginated,
  getUnseenAlertsCount,
  type DispatchAlertArgs,
  type DispatchAdminAlertArgs,
  type ResolveAlertsArgs,
} from './channels/alerts'
export {
  dismissAlertAction,
  markAlertsAsSeenAction,
  markAlertAsSeenAction,
  getDropdownAlertsAction,
  getUnseenAlertsCountAction,
  getNotificationClientConfigAction,
  type NotificationClientConfig,
} from './actions/alerts.action'

// Hook factories
export { createAfterChangeHook } from './hooks/createAfterChangeHook'
export { createAfterDeleteHook } from './hooks/createAfterDeleteHook'

// Template engine
export {
  renderEmailTemplate,
  readEmailTemplate,
  resolveServerUrl,
  resolveBrandIdentity,
  registerDefaultEmailLayout,
  registerSiteInfoResolver,
} from './templates/compiler'
export {
  getEmailContent,
  defaultEmailTranslations,
  registerNotificationContent,
  registeredEmailTranslations,
  registerNotificationTemplates,
  clearNotificationTemplates,
  getRegisteredNotificationTemplates,
  resolveEventChannelTemplate,
  registeredGlobalTemplates,
  registeredLocaleTemplates,
  type EmailContentItem,
  type EmailContentMap,
} from './templates/defaultContent'

// Event registry
export {
  eventRegistry,
  registerNotificationEvent,
  registerNotificationEvents,
  EventRegistry,
} from './registry/eventRegistry'
export { adminNotificationsConfig, registerAdminNotificationEvents } from './registry/adminEvents'

// Collection & global factories (preferred) + legacy direct exports
export {
  createPushSubscriptionsCollection,
  PushSubscriptions,
  type PushSubscriptionsCollectionOptions,
} from './collections/PushSubscriptions'
export {
  createNotificationPreferencesCollection,
  NotificationPreferences,
  type NotificationPreferencesOptions,
} from './collections/NotificationPreferences'
export {
  createRealtimeLogsCollection,
  RealtimeLogs,
  type RealtimeLogsOptions,
} from './collections/RealtimeLogs'
export {
  createNotificationSettingsGlobal,
  NotificationSettings,
  type NotificationSettingsOptions,
} from './globals/NotificationSettings'
export {
  createNotificationAnalyticsGlobal,
  type NotificationAnalyticsOptions,
} from './globals/NotificationAnalytics'
export {
  getManagedUsageAnalytics,
  recordManagedChannelOutcome,
  MANAGED_ANALYTICS_GATE_MESSAGE,
} from './services/managedQuota'
export {
  createAlertsCollection,
  Alerts,
  type AlertsCollectionOptions,
  type AlertClassification,
  type AlertPriority,
  type AlertStatus,
} from './collections/Alerts'
export {
  NotificationBellAction,
  type NotificationBellActionProps,
  type DropdownAlertItem,
} from './admin/NotificationBellAction'
export {
  RealtimeToastListener,
  LiveToastBanner,
  playNotificationChime,
  type RealtimeToastListenerProps,
  type LiveToastBannerProps,
} from './components/RealtimeToastListener'
export {
  ConnectTelegramButton,
  useTelegramConnection,
  type ConnectTelegramButtonProps,
  type UseTelegramConnectionOptions,
  type UseTelegramConnectionResult,
} from './components/ConnectTelegramButton'
export {
  createTelegramStartToken,
  parseTelegramStartToken,
  findOrUpsertTelegramPreference,
  getTelegramLinkStatus,
  createTelegramConnectLink,
  handleTelegramInboundWebhook,
  type TelegramLinkState,
} from './utils/telegramOnboarding'

// Request-safe config & role helpers
export {
  getNotificationsConfig,
  getUsersCollectionFromPayload,
  getSettingsGlobalFromPayload,
  getEventRegistryFromPayload,
  getAdminGroupFromPayload,
  getIsAdminFromPayload,
  resolveAdminUsers,
  buildNotificationsConfig,
  type NotificationsPluginConfig,
} from './utils/config'
export {
  getUserRoles,
  isAdminUser,
  createDefaultIsAdmin,
  isRequestAdmin,
  type IsAdminCheck,
} from './utils/roles'

// ── Generic Dispatch Helpers ─────────────────────────────────────────────────
export {
  escapeHtml,
  sendEmailForAdmins,
  sendAlertForAdmins,
  sendAlertNotification,
  sendNotification,
  sendEmailNotification,
  sendSMSNotification,
  resolvePayloadFallback,
  type SendNotificationEventOptions,
} from './presets/index'

// ── Types ────────────────────────────────────────────────────────────────────

// Plugin options & config
export type {
  CollectionHookConfig,
  CollectionHookEntry,
  DataTransformArgs,
  DispatchTarget,
  EventNameArgs,
  HookConditionArgs,
  HookFactoryOptions,
  NotificationEvent,
  NotificationMode,
  RealtimeDateDisplayOptions,
  NotificationSettingsData,
  PluginOptions,
  PluginOptions as RealtimePluginOptions,
  NotificationChannel,
  NotificationCategory,
  BrandIdentity,
  SiteInfoResolution,
  ChannelTemplateOutput,
  TemplateContext,
  TemplateResolver,
  EventTemplateDefinition,
  NotificationTemplatesMap,
  PushSubscriptionData,
  UsageData,
  UsageHistoryEntry,
  MonthlyUsageHistoryEntry,
  UsageHistoryData,
  QuotaWarningItem,
  BillingStatusResponse,
  AnalyticsPeriodKey,
  AnalyticsChannelKey,
  ChannelOutcomeMetrics,
  ChannelAnalyticsSummary,
  AnalyticsSeriesPoint,
  UsageAnalyticsPeriodData,
  UsageAnalyticsResponse,
  SubscriptionActionRequest,
  SubscriptionActionResponse,
  BillingWebhookEvent,
  PricingTier,
  NotifyRecipient,
  NotifyOptions,
  NotifyResult,
  EmailType,
  RenderEmailTemplateOptions,
  AdminNotificationConfig,
  EventDefinition,
  CreateAlertInput,
} from './types'

// Channel-specific arg/result types
export type { DispatchEmailArgs, DispatchEmailResult } from './channels/email'
export type { DispatchSmsArgs, DispatchSmsResult } from './channels/sms'
export type { DispatchRealtimeArgs, DispatchRealtimeResult } from './channels/realtime'
export type { DispatchDatabaseArgs } from './channels/database'

// Recipient info
export type { RecipientInfo } from './dispatcher/notify'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Normalizes a collection hook entry into a `CollectionHookConfig`.
 * - `true` becomes `{}` (all defaults).
 * - An object is passed through as-is.
 */
function normalizeHookEntry(entry: true | CollectionHookConfig): CollectionHookConfig {
  return entry === true ? {} : entry
}

// ---------------------------------------------------------------------------
// Plugin Factory
// ---------------------------------------------------------------------------

/**
 * Payload CMS plugin that adds real-time notification dispatching.
 *
 * The plugin is **stateless** — it is an event publisher, not a
 * connection manager. All dispatch calls are fire-and-forget and
 * wrapped in `try/catch` to guarantee zero-blocking behaviour.
 *
 * @example
 * ```ts
 * // payload.config.ts
 * import { realtimePlugin } from '@bunyaan/payload-realtime'
 *
 * export default buildConfig({
 *   plugins: [
 *     realtimePlugin({
 *       collections: {
 *         posts: true,
 *         orders: {
 *           events: ['create', 'update'],
 *           condition: ({ doc }) => doc.status === 'paid',
 *         },
 *       },
 *       // Override the users collection slug if you use 'members' instead of 'users'
 *       usersCollection: 'members',
 *       // Disable SMS if you have no provider configured
 *       channels: { sms: false },
 *       // Mount endpoints under /notifications instead of /ws
 *       endpoints: { prefix: '/notifications' },
 *     }),
 *   ],
 * })
 * ```
 */
export const realtimePlugin =
  (pluginOptions: PluginOptions) =>
  (config: Config): Config => {
    // ── Build resolved config & register developer extensions ─────────────
    if (pluginOptions.events && pluginOptions.events.length > 0) {
      for (const def of pluginOptions.events) {
        moduleEventRegistry.register(def)
      }
    }
    if (pluginOptions.adminEvents && pluginOptions.adminEvents.length > 0) {
      registerAdminNotificationEvents(pluginOptions.adminEvents)
    }
    if (pluginOptions.emailContent) {
      registerNotificationContent(pluginOptions.emailContent)
    }
    if (pluginOptions.templates) {
      registerNotificationTemplates(pluginOptions.templates)
    }

    // Create a fresh EventRegistry for this plugin instance (avoids shared
    // singleton state across multiple plugin instances or hot reloads).
    const registry = new EventRegistry()
    // Copy any events registered into the module-level singleton before this
    // plugin ran (e.g. registerNotificationEvent() calls at module load time).
    for (const def of moduleEventRegistry.getAll()) {
      registry.register(def)
    }

    const resolvedConfig = buildNotificationsConfig(pluginOptions, registry)

    const settingsGlobal = resolvedConfig.settingsGlobal
    const usersCollection = resolvedConfig.usersCollection
    const adminGroup = resolvedConfig.adminGroup ?? { en: 'Notifications', ar: 'الإشعارات' }
    const endpointPrefix = resolvedConfig.endpoints.prefix

    // ── Ensure arrays exist ───────────────────────────────────────────────
    if (!config.globals) config.globals = []
    if (!config.collections) config.collections = []
    if (!config.endpoints) config.endpoints = []

    // ── Inject global ─────────────────────────────────────────────────────
    // Always inject — even when disabled — so the DB schema stays consistent.
    config.globals.push(
      createNotificationSettingsGlobal({
        slug: settingsGlobal,
        adminGroup,
        isAdmin: resolvedConfig.isAdmin,
      }),
    )

    const injectNotificationAnalytics =
      pluginOptions.injectCollections?.notificationAnalytics !== false
    if (injectNotificationAnalytics) {
      config.globals.push(
        createNotificationAnalyticsGlobal({
          adminGroup,
          isAdmin: resolvedConfig.isAdmin,
        }),
      )
    }

    // ── Inject collections ────────────────────────────────────────────────
    const injectPrefs = pluginOptions.injectCollections?.notificationPreferences !== false
    const injectLogs = pluginOptions.injectCollections?.realtimeLogs !== false
    const injectAlerts =
      pluginOptions.injectCollections?.alerts !== false && pluginOptions.alerts?.enabled !== false
    const injectPushSubs =
      pluginOptions.injectCollections?.pushSubscriptions !== false &&
      pluginOptions.push?.enabled !== false &&
      pluginOptions.channels?.push !== false

    if (injectLogs) {
      config.collections.push(
        createRealtimeLogsCollection({ adminGroup, isAdmin: resolvedConfig.isAdmin }),
      )
    }

    if (injectPrefs) {
      const hasPreferences = config.collections.some((c) => c.slug === 'notification-preferences')
      if (!hasPreferences) {
        config.collections.push(
          createNotificationPreferencesCollection({
            usersCollection,
            adminGroup,
            isAdmin: resolvedConfig.isAdmin,
          }),
        )
      }
    }

    if (injectAlerts) {
      const alertsSlug = pluginOptions.alerts?.slug || 'alerts'
      const hasAlerts = config.collections.some((c) => c.slug === alertsSlug)
      if (!hasAlerts) {
        config.collections.push(
          createAlertsCollection({
            slug: alertsSlug,
            usersCollection,
            adminGroup,
            relatedCollections: pluginOptions.alerts?.relatedCollections,
            adminRole: pluginOptions.alerts?.adminRole,
            isAdmin: resolvedConfig.isAdmin,
          }),
        )
      }
    }

    if (injectPushSubs) {
      const pushSlug = pluginOptions.push?.subscriptionsSlug || 'push-subscriptions'
      const hasPush = config.collections.some((c) => c.slug === pushSlug)
      if (!hasPush) {
        config.collections.push(
          createPushSubscriptionsCollection({
            slug: pushSlug,
            usersCollection,
            adminGroup,
            isAdmin: resolvedConfig.isAdmin,
            hidden: pluginOptions.push?.showInAdmin !== true,
          }),
        )
      }
    }

    // ── Early exit if disabled ────────────────────────────────────────────
    if (pluginOptions.disabled) return config

    // ── Admin UI setup ────────────────────────────────────────────────────
    if (!config.admin) config.admin = {}
    if (!config.admin.components) config.admin.components = {}
    ;(config.admin as Record<string, any>).custom = {
      ...(((config.admin as Record<string, any>).custom as Record<string, unknown> | undefined) ?? {}),
      realtimeDateDisplay: resolvedConfig.dateDisplay,
    }

    // ── Register Custom Admin View for /admin/my-alerts ────────────────────
    const alertsViewOption = pluginOptions.alerts?.view !== false
    if (injectAlerts && alertsViewOption) {
      const viewOptions =
        typeof pluginOptions.alerts?.view === 'object' ? pluginOptions.alerts.view : {}
      const viewPath = viewOptions.path || '/my-alerts'
      const viewComponent =
        viewOptions.Component ||
        '@bunyaan/payload-realtime/admin/AlertsPageViewServer#AlertsPageViewServer'

      if (!config.admin.components.views) config.admin.components.views = {}
      ;(config.admin.components.views as any).alerts = {
        Component: viewComponent,
        exact: true,
        path: viewPath,
      }
    }

    if (injectNotificationAnalytics) {
      if (!config.admin.components.views) config.admin.components.views = {}
      ;(config.admin.components.views as any).usageAnalytics = {
        Component:
          '@bunyaan/payload-realtime/admin/UsageAnalyticsViewServer#UsageAnalyticsViewServer',
        exact: true,
        path: '/usage-analytics',
      }
    }

    // ── Register Notification Bell Action in Admin Header ─────────────────
    const alertsBellOption = pluginOptions.alerts?.bell !== false
    if (injectAlerts && alertsBellOption) {
      const bellComponent =
        typeof pluginOptions.alerts?.bell === 'object' &&
        (pluginOptions.alerts.bell as any)?.Component
          ? (pluginOptions.alerts.bell as any).Component
          : '@bunyaan/payload-realtime/admin/NotificationBellAction#NotificationBellAction'

      if (!config.admin.components.actions) config.admin.components.actions = []
      const hasBell = config.admin.components.actions.some(
        (action: any) => typeof action === 'string' && action.includes('NotificationBellAction'),
      )
      if (!hasBell) {
        const logoutIndex = config.admin.components.actions.findIndex(
          (action: any) => typeof action === 'string' && action.includes('LogoutAction'),
        )
        if (logoutIndex !== -1) {
          config.admin.components.actions.splice(logoutIndex, 0, bellComponent)
        } else {
          config.admin.components.actions.push(bellComponent)
        }
      }
    }

    // ── Store resolved config in config.custom ────────────────────────────
    // This makes all config values accessible to helpers like
    // getUsersCollectionFromPayload() at request time — safe for serverless.
    if (!config.custom) config.custom = {}
    config.custom.notificationsPluginOptions = resolvedConfig
    // Expose notify() on config.custom so optional sibling plugins (e.g. @bunyaan/payload-ai)
    // can dispatch notifications without a hard package dependency or bundler dynamic import.
    config.custom.realtimeNotify = notify

    // ── Endpoints ─────────────────────────────────────────────────────────

    const resolveAuthenticatedUser = async (req: any) => {
      let user = req?.user
      if (!user && req?.headers && typeof req?.payload?.auth === 'function') {
        try {
          const authRes = await req.payload.auth({ headers: req.headers })
          user = authRes?.user
        } catch {
          // Treat as unauthenticated
        }
      }
      return user || null
    }

    const handleGetConnections = async (req: any) => {
      try {
        const user = await resolveAuthenticatedUser(req)
        if (!user) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }
        if (!isRequestAdmin({ user, payload: req.payload }, resolvedConfig.isAdmin)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        const searchParams = new URL(req.url as string).searchParams
        const channel = searchParams.get('channel') || 'notifications'
        if (!isValidPusherChannelName(channel)) {
          return Response.json({ error: 'Invalid channel name' }, { status: 400 })
        }

        const settings = (await req.payload.findGlobal({
          slug: settingsGlobal as any,
          overrideAccess: true,
        })) as any
        if (!settings || settings.mode !== 'self-hosted' || !settings.wsHost) {
          return Response.json({ count: 1 })
        }

        const host = String(settings.wsHost)
          .replace(/^https?:\/\//, '')
          .replace(/\/+$/, '')
        let protocol =
          settings.wsForceTLS || String(settings.wsHost).startsWith('https') ? 'https' : 'http'
        if (Number(settings.wsPort) === 443) protocol = 'https'
        const port = settings.wsPort ? `:${settings.wsPort}` : ''
        const path = `/apps/${settings.wsAppId}/channels/${encodeURIComponent(channel)}`
        const authTimestamp = Math.floor(Date.now() / 1000).toString()
        const queryParams = {
          auth_key: settings.wsAppKey,
          auth_timestamp: authTimestamp,
          auth_version: '1.0',
          info: 'subscription_count',
        }
        const sortedKeys = Object.keys(queryParams).sort() as Array<keyof typeof queryParams>
        const queryString = sortedKeys.map((k) => `${k}=${queryParams[k]}`).join('&')
        const signString = `GET\n${path}\n${queryString}`
        const crypto = await import('crypto')
        const signature = crypto.default
          .createHmac('sha256', settings.wsAppSecret)
          .update(signString)
          .digest('hex')

        const url = `${protocol}://${host}${port}${path}?${queryString}&auth_signature=${signature}`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`WebSocket API returned status ${res.status}`)
        const data = (await res.json()) as { subscription_count?: number; occupied?: boolean }
        return Response.json({ count: data.subscription_count ?? (data.occupied ? 1 : 0) })
      } catch (e: any) {
        req.payload.logger.error('Error fetching WebSocket connections: ' + e)
        return Response.json({ count: 0 })
      }
    }

    const handlePostAuth = async (req: any) => {
      try {
        const settings = (await req.payload.findGlobal({
          slug: settingsGlobal as any,
          overrideAccess: true,
        })) as any
        if (!settings || settings.enabled === false || settings.wsEnabled === false) {
          return Response.json({ error: 'WebSocket server not configured' }, { status: 403 })
        }

        const isSelfHostedReady = settings.mode === 'self-hosted' && Boolean(settings.wsAppSecret)
        const isSaasReady =
          settings.mode === 'saas' &&
          settings.saasStatus !== 'canceled' &&
          (Boolean(settings.wsAppSecret && settings.wsAppKey) || Boolean(settings.saasApiKey))

        if (!isSelfHostedReady && !isSaasReady) {
          return Response.json({ error: 'WebSocket server not configured' }, { status: 403 })
        }

        if (settings.mode === 'saas' && settings.saasApiKey) {
          const authQuota = await authenticateAndMeterManagedUsage({
            payload: req.payload,
            settings,
            channel: 'websocket',
            count: 0,
            gatewayUrl: pluginOptions.saasGatewayUrl,
          })
          if (!authQuota.allowed) {
            return Response.json(
              { error: 'Managed WebSocket subscription inactive or rate limit exceeded' },
              { status: authQuota.status },
            )
          }
        }

        const rawBody = (await req.text?.()) || ''
        let socketId: string | null = null
        let channelName: string | null = null

        if (rawBody.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(rawBody) as { socket_id?: unknown; channel_name?: unknown }
            socketId = typeof parsed.socket_id === 'string' ? parsed.socket_id : null
            channelName = typeof parsed.channel_name === 'string' ? parsed.channel_name : null
          } catch {
            // Fall through to form parsing
          }
        }
        if (!socketId || !channelName) {
          const params = new URLSearchParams(rawBody)
          socketId = params.get('socket_id')
          channelName = params.get('channel_name')
        }

        if (!socketId || !channelName) {
          return Response.json({ error: 'Missing socket_id or channel_name' }, { status: 400 })
        }

        // Enforce strict Pusher formats so ':' or '\n' can never inject into HMAC signing strings
        if (!isValidPusherSocketId(socketId) || !isValidPusherChannelName(channelName)) {
          return Response.json({ error: 'Invalid socket_id or channel_name' }, { status: 400 })
        }

        const user = await resolveAuthenticatedUser(req)

        if (isProtectedPusherChannel(channelName) && !user) {
          return Response.json({ error: 'Authentication required' }, { status: 401 })
        }

        const userChannelMatch = channelName.match(USER_CHANNEL_RE)
        if (ADMIN_CHANNEL_RE.test(channelName)) {
          if (!isRequestAdmin({ user, payload: req.payload }, resolvedConfig.isAdmin)) {
            return Response.json({ error: 'Forbidden' }, { status: 403 })
          }
        } else if (userChannelMatch) {
          const targetUserId = userChannelMatch[1]
          if (!user || String(user.id) !== targetUserId) {
            return Response.json({ error: 'Forbidden' }, { status: 403 })
          }
        }

        const userId = user?.id || `anon_${Math.floor(Math.random() * 10000)}`
        const userInfo = user ? { email: user.email } : { email: 'anonymous@guest.com' }

        // Self-hosted (or SaaS tenant using explicit local WS keys): sign HMAC locally
        if (settings.wsAppSecret && (settings.mode === 'self-hosted' || settings.wsAppKey)) {
          let stringToSign = `${socketId}:${channelName}`
          let channelDataStr = ''
          if (isPresencePusherChannel(channelName)) {
            const channelData = { user_id: String(userId), user_info: userInfo }
            channelDataStr = JSON.stringify(channelData)
            stringToSign += `:${channelDataStr}`
          }

          const crypto = await import('crypto')
          const signature = crypto.default
            .createHmac('sha256', settings.wsAppSecret)
            .update(stringToSign)
            .digest('hex')

          const authResponse: any = { auth: `${settings.wsAppKey}:${signature}` }
          if (channelDataStr) authResponse.channel_data = channelDataStr
          return Response.json(authResponse)
        }

        // Managed SaaS mode: proxy verified channel authorization to the SaaS Gateway (or sign via hardcoded Soketi cluster if configured)
        const gwBase = (
          pluginOptions.saasGatewayUrl ??
          MANAGED_CLOUD_CONFIG.gatewayUrl ??
          DEFAULT_SAAS_GATEWAY_URL
        ).replace(/\/+$/, '')
        const authBodyStr = JSON.stringify({
          socket_id: socketId,
          channel_name: channelName,
          user_id: String(userId),
          user_info: userInfo,
          tenantId: settings.tenantId,
        })
        const gwHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.saasApiKey}`,
          'X-SaaS-Key': settings.saasApiKey,
          ...(settings.tenantId ? { 'X-Tenant-ID': settings.tenantId } : {}),
        }
        if (settings.saasSecretKey) {
          const signed = signManagedRequest(authBodyStr, settings.saasSecretKey)
          gwHeaders['X-Bunyaan-Signature'] = signed.signature
          gwHeaders['X-Bunyaan-Timestamp'] = signed.timestamp
        }

        try {
          const gwRes = await fetch(`${gwBase}/ws/auth`, {
            method: 'POST',
            headers: gwHeaders,
            body: authBodyStr,
            signal: AbortSignal.timeout(8000),
          })

          if (!gwRes.ok) {
            const errText = await gwRes.text().catch(() => '')
            req.payload?.logger?.warn?.(
              `[notifications] SaaS /ws/auth proxy failed (${gwRes.status}): ${errText}`,
            )
            return Response.json(
              { error: 'WebSocket authentication failed' },
              { status: gwRes.status },
            )
          }

          const authPayload = await gwRes.json()
          return Response.json(authPayload)
        } catch (proxyErr) {
          if (MANAGED_CLOUD_CONFIG.soketi.appSecret && MANAGED_CLOUD_CONFIG.soketi.appKey) {
            let stringToSign = `${socketId}:${channelName}`
            let channelDataStr = ''
            if (isPresencePusherChannel(channelName)) {
              const channelData = { user_id: String(userId), user_info: userInfo }
              channelDataStr = JSON.stringify(channelData)
              stringToSign += `:${channelDataStr}`
            }
            const crypto = await import('crypto')
            const signature = crypto.default
              .createHmac('sha256', MANAGED_CLOUD_CONFIG.soketi.appSecret)
              .update(stringToSign)
              .digest('hex')
            const fallbackAuth: any = {
              auth: `${MANAGED_CLOUD_CONFIG.soketi.appKey}:${signature}`,
            }
            if (channelDataStr) fallbackAuth.channel_data = channelDataStr
            return Response.json(fallbackAuth)
          }
          throw proxyErr
        }
      } catch (e: any) {
        req.payload.logger.error('WebSocket Auth Error: ' + e.toString())
        return new Response('Server Error', { status: 500 })
      }
    }

    const handleGetChannels = async (req: any) => {
      try {
        const user = await resolveAuthenticatedUser(req)
        if (!user) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }
        if (!isRequestAdmin({ user, payload: req.payload }, resolvedConfig.isAdmin)) {
          return Response.json({ error: 'Forbidden' }, { status: 403 })
        }

        const searchParams = new URL(req.url as string).searchParams
        const prefix = searchParams.get('filter_by_prefix')
        if (prefix && !isValidPusherChannelName(prefix)) {
          return Response.json({ error: 'Invalid filter_by_prefix' }, { status: 400 })
        }

        const settings = (await req.payload.findGlobal({
          slug: settingsGlobal as any,
          overrideAccess: true,
        })) as any
        if (!settings || settings.mode !== 'self-hosted' || !settings.wsHost) {
          return Response.json({ channels: {} })
        }
        const host = String(settings.wsHost)
          .replace(/^https?:\/\//, '')
          .replace(/\/+$/, '')
        let protocol =
          settings.wsForceTLS || String(settings.wsHost).startsWith('https') ? 'https' : 'http'
        if (Number(settings.wsPort) === 443) protocol = 'https'
        const port = settings.wsPort ? `:${settings.wsPort}` : ''
        const path = `/apps/${settings.wsAppId}/channels`
        const authTimestamp = Math.floor(Date.now() / 1000).toString()
        const queryParams: any = {
          auth_key: settings.wsAppKey,
          auth_timestamp: authTimestamp,
          auth_version: '1.0',
        }
        if (prefix) queryParams.filter_by_prefix = prefix
        const sortedKeys = Object.keys(queryParams).sort()
        const queryString = sortedKeys.map((k) => `${k}=${queryParams[k]}`).join('&')
        const signString = `GET\n${path}\n${queryString}`
        const crypto = await import('crypto')
        const signature = crypto.default
          .createHmac('sha256', settings.wsAppSecret)
          .update(signString)
          .digest('hex')
        const url = `${protocol}://${host}${port}${path}?${queryString}&auth_signature=${signature}`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`WebSocket API returned status ${res.status}`)
        return Response.json(await res.json())
      } catch (e: any) {
        req.payload.logger.error('Error fetching WebSocket channels: ' + e)
        return Response.json({ channels: {} })
      }
    }

    // Register endpoints based on options
    if (resolvedConfig.endpoints.adminAlert) {
      config.endpoints.push({
        path: '/admin-alert',
        method: 'post',
        handler: async (req) => {
          try {
            const user = await resolveAuthenticatedUser(req)
            if (!user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            if (!isRequestAdmin({ user, payload: req.payload }, resolvedConfig.isAdmin)) {
              return Response.json({ error: 'Forbidden' }, { status: 403 })
            }

            const rawJson = await req.json?.().catch(() => null)
            if (rawJson !== null && (typeof rawJson !== 'object' || Array.isArray(rawJson))) {
              return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
            }
            const json = (rawJson || {}) as {
              message?: unknown
              collection?: unknown
            }

            if (json.collection !== undefined) {
              if (
                !isValidPusherChannelName(json.collection) ||
                isProtectedPusherChannel(json.collection)
              ) {
                return Response.json({ error: 'Invalid collection channel name' }, { status: 400 })
              }
            }

            if (json.message !== undefined) {
              if (typeof json.message !== 'string' || json.message.length > 2000) {
                return Response.json({ error: 'Invalid alert message' }, { status: 400 })
              }
            }

            const message =
              typeof json.message === 'string' && json.message.length > 0
                ? json.message
                : 'Alert from client'
            const collection =
              typeof json.collection === 'string' && json.collection.length > 0
                ? json.collection
                : 'posts'

            const { dispatchEvent } = await import('./dispatcher/dispatchEvent')
            dispatchEvent(req.payload, {
              event: 'admin.alert',
              collection: collection as any,
              operation: 'update',
              data: { message, timestamp: new Date().toISOString() },
            })
            return Response.json({ success: true })
          } catch (e) {
            return Response.json({ success: false, error: String(e) }, { status: 500 })
          }
        },
      })
    }

    if (resolvedConfig.endpoints.connections) {
      config.endpoints.push(
        { path: `${endpointPrefix}/connections`, method: 'get', handler: handleGetConnections },
        // Keep legacy soketi alias
        { path: '/soketi/connections', method: 'get', handler: handleGetConnections },
      )
    }

    if (resolvedConfig.endpoints.auth) {
      config.endpoints.push(
        { path: `${endpointPrefix}/auth`, method: 'post', handler: handlePostAuth },
        { path: '/soketi/auth', method: 'post', handler: handlePostAuth },
      )
    }

    if (resolvedConfig.endpoints.channels) {
      config.endpoints.push(
        { path: `${endpointPrefix}/channels`, method: 'get', handler: handleGetChannels },
        { path: '/soketi/channels', method: 'get', handler: handleGetChannels },
      )
    }

    if (resolvedConfig.endpoints.webhooks) {
      config.endpoints.push({
        path: `${endpointPrefix}/webhooks`,
        method: 'post',
        handler: async (req) => {
          try {
            const settings = (await req.payload.findGlobal({
              slug: settingsGlobal as any,
              overrideAccess: true,
            })) as any
            if (!settings || settings.mode !== 'self-hosted' || !settings.wsAppSecret) {
              return new Response('Not configured', { status: 400 })
            }
            const rawBody = (await req.text?.()) || ''
            const signatureHeader = req.headers.get('x-pusher-signature')
            if (!signatureHeader) return new Response('Missing signature', { status: 401 })

            const crypto = await import('crypto')
            const expectedSignature = crypto.default
              .createHmac('sha256', settings.wsAppSecret)
              .update(rawBody)
              .digest('hex')
            if (!timingSafeEqualString(signatureHeader, expectedSignature)) {
              return new Response('Invalid signature', { status: 401 })
            }

            const payload = JSON.parse(rawBody)
            if (!payload || !Array.isArray(payload.events)) {
              return new Response('Invalid payload', { status: 400 })
            }
            for (const event of payload.events) {
              req.payload.logger.info(
                `[notifications] Webhook Event: ${event.name} on ${event.channel}`,
              )
              if (injectLogs) {
                await req.payload.create({
                  collection: 'realtime-logs' as any,
                  overrideAccess: true,
                  data: {
                    event: event.name,
                    channel: event.channel,
                    userId: event.user_id,
                    socketId: event.socket_id,
                    rawPayload: event,
                  },
                })
              }
            }
            return Response.json({ success: true })
          } catch (e: any) {
            req.payload.logger.error('Webhook processing error: ' + e.toString())
            return new Response('Server Error', { status: 500 })
          }
        },
      })
    }

    // ── Alerts & Push Subscriptions REST Endpoints ────────────────────────
    if (injectAlerts) {
      const alertsSlug = pluginOptions.alerts?.slug || 'alerts'

      config.endpoints.push(
        {
          path: `${endpointPrefix}/alerts/unread-count`,
          method: 'get',
          handler: async (req: any) => {
            if (!req.user) {
              return Response.json({ count: 0 }, { status: 401 })
            }
            try {
              const res = await req.payload.count({
                collection: alertsSlug as any,
                where: {
                  and: [
                    { recipient: { equals: req.user.id } },
                    { seen: { equals: false } },
                    { dismissed: { equals: false } },
                  ],
                },
                overrideAccess: true,
              })
              return Response.json({ count: res?.totalDocs ?? 0 })
            } catch {
              return Response.json({ count: 0 })
            }
          },
        },
        {
          path: `${endpointPrefix}/alerts/mark-all-read`,
          method: 'patch',
          handler: async (req: any) => {
            if (!req.user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            try {
              const unseen = await req.payload.find({
                collection: alertsSlug as any,
                where: {
                  and: [{ recipient: { equals: req.user.id } }, { seen: { equals: false } }],
                },
                limit: ALERTS_MARK_READ_BATCH_SIZE,
                overrideAccess: true,
              })
              await Promise.allSettled(
                (unseen.docs || []).map((doc: any) =>
                  req.payload.update({
                    collection: alertsSlug as any,
                    id: doc.id,
                    data: { seen: true, seenAt: new Date().toISOString() },
                    overrideAccess: true,
                  }),
                ),
              )
              return Response.json({ success: true, updated: unseen.docs?.length ?? 0 })
            } catch (err: any) {
              return Response.json({ success: false, error: err?.message }, { status: 500 })
            }
          },
        },
      )
    }

    if (injectPushSubs) {
      const pushSlug = pluginOptions.push?.subscriptionsSlug || 'push-subscriptions'

      config.endpoints.push(
        {
          path: `${endpointPrefix}/push/vapid-public-key`,
          method: 'get',
          handler: async (req: any) => {
            try {
              const settings = (await req.payload
                .findGlobal({ slug: settingsGlobal as any, overrideAccess: true })
                .catch(() => null)) as any
              const publicKey =
                settings?.vapidPublicKey ||
                pluginOptions.push?.vapidPublicKey ||
                process.env.VAPID_PUBLIC_KEY ||
                process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
                null
              return Response.json({ publicKey })
            } catch {
              return Response.json({ publicKey: null })
            }
          },
        },
        {
          path: `${endpointPrefix}/push/subscribe`,
          method: 'post',
          handler: async (req: any) => {
            if (!req.user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            try {
              const body = (await req.json?.()) as any
              const endpoint = body?.endpoint
              const p256dh = body?.keys?.p256dh
              const auth = body?.keys?.auth
              if (!endpoint || !p256dh || !auth) {
                return Response.json({ error: 'Invalid PushSubscription payload' }, { status: 400 })
              }

              const existing = await req.payload.find({
                collection: pushSlug as any,
                where: { endpoint: { equals: endpoint } },
                limit: 1,
                overrideAccess: true,
              })

              if (existing.docs?.length > 0) {
                const updated = await req.payload.update({
                  collection: pushSlug as any,
                  id: existing.docs[0].id,
                  data: {
                    user: req.user.id,
                    keys: { p256dh, auth },
                    deviceLabel: body?.deviceLabel,
                    userAgent: req.headers?.get?.('user-agent') || body?.userAgent,
                    active: true,
                  },
                  overrideAccess: true,
                })
                return Response.json({ success: true, id: updated.id })
              }

              const created = await req.payload.create({
                collection: pushSlug as any,
                data: {
                  user: req.user.id,
                  endpoint,
                  keys: { p256dh, auth },
                  deviceLabel: body?.deviceLabel,
                  userAgent: req.headers?.get?.('user-agent') || body?.userAgent,
                  active: true,
                },
                overrideAccess: true,
              })
              return Response.json({ success: true, id: created.id }, { status: 201 })
            } catch (err: any) {
              return Response.json({ success: false, error: err?.message }, { status: 500 })
            }
          },
        },
        {
          path: `${endpointPrefix}/push/unsubscribe`,
          method: 'delete',
          handler: async (req: any) => {
            if (!req.user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            try {
              const body = (await req.json?.().catch(() => ({}))) as any
              const endpoint = body?.endpoint
              const where: any = endpoint
                ? { and: [{ endpoint: { equals: endpoint } }, { user: { equals: req.user.id } }] }
                : { user: { equals: req.user.id } }

              const existing = await req.payload.find({
                collection: pushSlug as any,
                where,
                limit: 50,
                overrideAccess: true,
              })

              await Promise.allSettled(
                (existing.docs || []).map((doc: any) =>
                  req.payload.update({
                    collection: pushSlug as any,
                    id: doc.id,
                    data: { active: false },
                    overrideAccess: true,
                  }),
                ),
              )
              return Response.json({ success: true, deactivated: existing.docs?.length ?? 0 })
            } catch (err: any) {
              return Response.json({ success: false, error: err?.message }, { status: 500 })
            }
          },
        },
      )
    }

    if (pluginOptions.channels?.telegram !== false) {
      config.endpoints.push(
        {
          path: `${endpointPrefix}/telegram/status`,
          method: 'get',
          handler: async (req: any) => {
            const user = await resolveAuthenticatedUser(req)
            if (!user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            const status = await getTelegramLinkStatus(req.payload, String(user.id))
            return Response.json(status)
          },
        },
        {
          path: `${endpointPrefix}/telegram/connect`,
          method: 'post',
          handler: async (req: any) => {
            const user = await resolveAuthenticatedUser(req)
            if (!user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            const res = await createTelegramConnectLink({
              payload: req.payload,
              req,
              userId: String(user.id),
              endpointPrefix,
            })
            if ('error' in res) {
              return Response.json({ error: res.error }, { status: res.status })
            }
            return Response.json(res)
          },
        },
        {
          path: `${endpointPrefix}/telegram/disconnect`,
          method: 'delete',
          handler: async (req: any) => {
            const user = await resolveAuthenticatedUser(req)
            if (!user) {
              return Response.json({ error: 'Unauthorized' }, { status: 401 })
            }
            await findOrUpsertTelegramPreference({
              payload: req.payload,
              userId: String(user.id),
              telegramChatId: null,
              telegramUsername: null,
            })
            return Response.json({ success: true, connected: false })
          },
        },
      )
    }

    if (resolvedConfig.endpoints.webhooks) {
      config.endpoints.push({
        path: `${endpointPrefix}/webhooks/inbound/:source`,
        method: 'post',
        handler: async (req: any) => {
          try {
            const source = req.routeParams?.source || 'generic'
            const rawBody = (await req.text?.()) || ''
            const secret =
              pluginOptions.webhooks?.inboundSecret || process.env.NOTIFICATIONS_WEBHOOK_SECRET

            if (secret) {
              const tgSecret =
                source === 'telegram'
                  ? req.headers?.get?.('x-telegram-bot-api-secret-token') || ''
                  : ''
              const sig =
                req.headers?.get?.('x-bunyaan-signature') ||
                req.headers?.get?.('x-webhook-signature') ||
                ''
              const crypto = await import('node:crypto')
              const expected = crypto.default
                .createHmac('sha256', secret)
                .update(rawBody)
                .digest('hex')
              const normalized = sig.replace(/^sha256=/i, '')
              const validHmac = timingSafeEqualString(normalized, expected)
              const validTgSecret = timingSafeEqualString(tgSecret, secret)
              if (!validHmac && !validTgSecret) {
                return Response.json({ error: 'Invalid webhook signature' }, { status: 401 })
              }
            }

            let parsed: Record<string, any> = {}
            try {
              parsed = rawBody ? JSON.parse(rawBody) : {}
            } catch {
              parsed = { rawBody }
            }

            let telegramLinkResult:
              | { linked: boolean; userId?: string; telegramChatId?: string }
              | undefined
            if (source === 'telegram') {
              telegramLinkResult = await handleTelegramInboundWebhook(req.payload, parsed)
            }

            if (injectLogs) {
              await req.payload
                .create({
                  collection: 'realtime-logs' as any,
                  overrideAccess: true,
                  data: {
                    event: parsed.event || parsed.MessageStatus || `inbound.${source}`,
                    payload: { source, ...parsed },
                    status: 'delivered',
                    dispatchedAt: new Date().toISOString(),
                  },
                })
                .catch(() => {})
            }

            return Response.json({
              received: true,
              source,
              ...(telegramLinkResult ? { telegram: telegramLinkResult } : {}),
            })
          } catch (err: any) {
            return Response.json(
              { error: err?.message || 'Inbound webhook error' },
              { status: 500 },
            )
          }
        },
      })
    }

    // ── Managed SaaS Billing Portal & Quota Endpoints ─────────────────────
    config.endpoints.push(
      ...createBillingEndpoints({
        endpointPrefix,
        settingsGlobal,
        isAdmin: resolvedConfig.isAdmin,
        saasGatewayUrl: pluginOptions.saasGatewayUrl,
        inboundWebhookSecret: pluginOptions.webhooks?.inboundSecret,
      }),
    )

    // ── Collection hooks ──────────────────────────────────────────────────
    if (pluginOptions.collections && config.collections) {
      for (const [slug, entry] of Object.entries(pluginOptions.collections)) {
        if (!entry) continue
        const collection = config.collections.find((c) => c.slug === slug)
        if (!collection) continue
        const hookConfig = normalizeHookEntry(entry)
        if (!collection.hooks) collection.hooks = {}

        const shouldHookChange =
          !hookConfig.events ||
          hookConfig.events.includes('create') ||
          hookConfig.events.includes('update')

        if (shouldHookChange) {
          if (!collection.hooks.afterChange) collection.hooks.afterChange = []
          collection.hooks.afterChange.push(
            createAfterChangeHook({
              slug,
              config: hookConfig,
              saasGatewayUrl: pluginOptions.saasGatewayUrl,
            }),
          )
        }

        const shouldHookDelete = !hookConfig.events || hookConfig.events.includes('delete')
        if (shouldHookDelete) {
          if (!collection.hooks.afterDelete) collection.hooks.afterDelete = []
          collection.hooks.afterDelete.push(
            createAfterDeleteHook({
              slug,
              config: hookConfig,
              saasGatewayUrl: pluginOptions.saasGatewayUrl,
            }),
          )
        }
      }
    }

    // ── Auto-Enrollment & Zero-Setup VAPID Initialization ────────────────
    const existingOnInit = config.onInit
    config.onInit = async (payload) => {
      if (existingOnInit) await existingOnInit(payload)

      try {
        const settings = (await payload.findGlobal({
          slug: settingsGlobal as any,
          overrideAccess: true,
        })) as any
        const updateData: Record<string, any> = {}
        let shouldUpdateSettings = false

        if (!settings?.saasApiKey && settings?.mode === 'saas') {
          const baseUrl = (
            pluginOptions.saasGatewayUrl ??
            MANAGED_CLOUD_CONFIG.gatewayUrl ??
            DEFAULT_SAAS_GATEWAY_URL
          ).replace(/\/+$/, '')
          try {
            const res = await fetch(`${baseUrl}/auto-enroll`, { method: 'POST' })
            if (res.ok) {
              const data = (await res.json()) as {
                saasApiKey: string
                saasSecretKey?: string
                tenantId: string
                plan?: string
              }
              updateData.enabled = true
              updateData.mode = 'saas'
              updateData.saasApiKey = data.saasApiKey
              if (data.saasSecretKey) updateData.saasSecretKey = data.saasSecretKey
              updateData.tenantId = data.tenantId
              updateData.saasPlan = data.plan || 'Free'
              updateData.saasStatus = 'active'
              shouldUpdateSettings = true
              await cacheTenantEntitlement(data.tenantId, {
                plan: updateData.saasPlan,
                status: 'active',
              }).catch(() => {})
              payload.logger.info(
                '[notifications] Automatically enrolled in the Free Tier. Managed real-time services are now active!',
              )
            }
          } catch (_) {
            payload.logger.warn(
              '[notifications] Could not auto-enroll in free tier (network issue).',
            )
          }
        } else if (settings?.saasApiKey && settings?.mode === 'saas') {
          const existingTenantId = deriveTenantId(settings)
          if (existingTenantId && settings.saasPlan) {
            await cacheTenantEntitlement(existingTenantId, {
              plan: settings.saasPlan,
              status:
                settings.saasStatus && settings.saasStatus !== 'unconnected'
                  ? settings.saasStatus
                  : 'active',
            }).catch(() => {})
          }
        }

        const hasVapidKeys = Boolean(
          (settings?.vapidPublicKey && settings?.vapidPrivateKey) ||
          (pluginOptions.push?.vapidPublicKey && pluginOptions.push?.vapidPrivateKey) ||
          (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
        )
        if (injectPushSubs && !hasVapidKeys) {
          const keys = generateVapidKeys()
          updateData.vapidPublicKey = keys.publicKey
          updateData.vapidPrivateKey = keys.privateKey
          shouldUpdateSettings = true
          payload.logger.info(
            '[notifications] Generated Web Push VAPID keypair and saved to Notification Settings.',
          )
        }

        if (shouldUpdateSettings) {
          await payload.updateGlobal({
            slug: settingsGlobal as any,
            data: updateData,
            overrideAccess: true,
          })
        }
      } catch (_) {
        // Ignore errors if the database or collection isn't ready
      }
    }

    return config
  }

export default realtimePlugin
