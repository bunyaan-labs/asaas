import type { CollectionSlug, Payload } from 'payload'

// ---------------------------------------------------------------------------
// Mode
// ---------------------------------------------------------------------------

/**
 * Determines how notifications are dispatched.
 * - `saas`         — Events are sent to the managed SaaS gateway.
 * - `self-hosted`  — Events are sent directly to a user-managed
 *                     Sockudo / Apprise instance.
 */
export type NotificationMode = 'saas' | 'self-hosted'

export interface RealtimeDateDisplayOptions {
  /** Default BCP 47 date locale or `'auto'` to match UI locale. @default 'auto' */
  defaultLocale?: string
  /** Default date-fns pattern or `'auto'` to derive from date locale. @default 'auto' */
  defaultFormat?: string
  /** Payload preferences key storing per-user date display preferences. @default 'admin-date-display' */
  preferenceKey?: string
}

// ---------------------------------------------------------------------------
// Plugin Options (consumer-facing)
// ---------------------------------------------------------------------------

/**
 * Options accepted by the `realtimePlugin()` factory function.
 * Passed by the consumer inside their `payload.config.ts`.
 */
export interface PluginOptions {
  /**
   * Collections that should have notification hooks attached.
   *
   * - Pass `true` for default behaviour (all operations, no filtering).
   * - Pass a `CollectionHookConfig` object for fine-grained control.
   *
   * @example
   * ```ts
   * collections: {
   *   posts: true,
   *   orders: {
   *     events: ['create', 'update'],
   *     condition: ({ doc }) => doc.status === 'paid',
   *     transform: ({ doc }) => ({ orderId: doc.id, total: doc.total }),
   *   },
   * }
   * ```
   */
  collections?: Partial<Record<CollectionSlug, CollectionHookEntry>>

  /**
   * Kill-switch. When `true` the plugin still injects its Global schema
   * (to keep the DB schema consistent for migrations) but skips all
   * runtime behaviour — hooks, endpoints, and admin components.
   *
   * @default false
   */
  disabled?: boolean

  /**
   * Override the default SaaS gateway URL.
   * Only relevant when `mode` is `'saas'`.
   *
   * @default 'https://bunyaan.io/api/v1'
   */
  saasGatewayUrl?: string

  /**
   * Bunyaan License Key (for Pro/Enterprise features)
   */
  licenseKey?: string

  // ─── New options added for standalone viability ─────────────────────────

  /**
   * Slug of the users collection used for notification preferences relationships.
   * Override when your project uses a non-standard users collection slug.
   * @default 'users'
   */
  usersCollection?: string

  /**
   * Predicate returning `true` when the given authenticated user holds admin
   * privileges for notifications (authorizes `private-admin-*` WebSocket channels,
   * `recipients: 'admins'` broadcasts, and admin access on injected notification
   * collections/globals).
   *
   * Host frameworks with their own role system (such as `@bunyaan/asaas`) pass
   * their role check function here instead of hardcoding role slugs in the plugin.
   *
   * @default Checks `user.role` / `user.roles` for `'admin'` (or `alerts.adminRole` if set).
   */
  isAdmin?: (user: unknown) => boolean

  /**
   * Slug of the notification settings global.
   * Override when you need a non-standard global slug.
   * @default 'notification-settings'
   */
  settingsGlobal?: string

  /**
   * Admin group label for all plugin-injected collections and globals.
   * Pass a string for a simple label, or an object for i18n labels.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string

  /**
   * Custom notification copy and translations per locale.
   * Enables consumer applications or companion plugins (like @bunyaan/asaas)
   * to register custom event titles, contents, and CTA buttons.
   */
  emailContent?: Record<string, import('./templates/defaultContent').EmailContentMap>

  /**
   * Rich multi-channel notification templates keyed by event name (or locale -> event name).
   * Standalone projects provide their own event/channel templates here or via `registerNotificationTemplates()`.
   */
  templates?: NotificationTemplatesMap | Record<string, NotificationTemplatesMap>

  /**
   * Custom email template. Pass a file path string to load a custom EJS template,
   * or a function that receives the template data and returns an HTML string.
   */
  emailTemplate?:
    | string
    | ((data: import('./templates/types').RenderEmailTemplateOptions) => string)

  /**
   * Optional custom event definitions to register in the EventRegistry on startup.
   */
  events?: import('./registry/eventRegistry').EventDefinition[]

  /**
   * Optional admin notification preference definitions.
   */
  adminEvents?: import('./registry/adminEvents').AdminNotificationConfig[]

  /**
   * Optional resolver for site metadata (`siteName`, `logoUrl`, `contactEmail`) used when compiling emails.
   * Keeps `@bunyaan/payload-realtime` decoupled from host-app global schemas.
   */
  siteInfoResolver?: (payload: Payload, locale?: string) => Promise<SiteInfoResolution>

  /**
   * Web Push configuration (VAPID keys & PushSubscriptions collection slug).
   */
  push?: {
    /** Enable/disable Web Push channel. @default true */
    enabled?: boolean
    /** Collection slug for storing push subscriptions. @default 'push-subscriptions' */
    subscriptionsSlug?: string
    /** VAPID public key (can also be configured in NotificationSettings Global or env). */
    vapidPublicKey?: string
    /** VAPID private key (can also be configured in NotificationSettings Global or env). */
    vapidPrivateKey?: string
    /** VAPID subject (e.g. 'mailto:admin@example.com'). */
    vapidSubject?: string
    /** Show the internal PushSubscriptions collection in the Payload Admin UI for debugging. @default false */
    showInAdmin?: boolean
  }

  /**
   * Inbound / Outbound webhook security configuration.
   */
  webhooks?: {
    /** Shared secret for validating HMAC-SHA256 signatures on inbound webhooks. */
    inboundSecret?: string
    /** Outbound webhook URL triggered on delivery events or failures. */
    outboundUrl?: string
    /** Secret used to sign outbound webhooks. */
    outboundSecret?: string
  }

  /**
   * Control which REST API endpoints the plugin registers.
   * All endpoints are enabled by default.
   *
   * @example
   * ```ts
   * endpoints: {
   *   prefix: '/notifications',  // Mounts at /api/notifications/auth etc.
   *   webhooks: false,           // Disable webhook receiver
   * }
   * ```
   */
  endpoints?: {
    /**
     * Path prefix for all plugin endpoints.
     * @default '/ws'  (mounts as /api/ws/auth, /api/ws/connections, etc.)
     */
    prefix?: string
    /** Enable/disable GET {prefix}/connections endpoint. @default true */
    connections?: boolean
    /** Enable/disable POST {prefix}/auth endpoint. @default true */
    auth?: boolean
    /** Enable/disable GET {prefix}/channels endpoint. @default true */
    channels?: boolean
    /** Enable/disable POST {prefix}/webhooks endpoint. @default true */
    webhooks?: boolean
    /** Enable/disable POST /admin-alert endpoint. @default true */
    adminAlert?: boolean
  }

  /**
   * Control which notification channels are active.
   * All channels are enabled by default.
   *
   * @example
   * ```ts
   * channels: {
   *   sms: false,       // No SMS provider configured
   *   database: false,  // Don't log to realtime-logs collection
   * }
   * ```
   */
  channels?: {
    /** Enable/disable email channel. @default true */
    email?: boolean
    /** Enable/disable SMS channel. @default true */
    sms?: boolean
    /** Enable/disable WebSocket/realtime channel. @default true */
    realtime?: boolean
    /** Enable/disable native Web Push channel. @default true */
    push?: boolean
    /** Enable/disable WhatsApp channel (via Apprise or SaaS Gateway). @default true */
    whatsapp?: boolean
    /** Enable/disable Telegram channel (via Bot API, Apprise, or SaaS Gateway). @default true */
    telegram?: boolean
    /** Enable/disable Apprise gateway channel. @default true */
    apprise?: boolean
    /** Enable/disable database logging channel. @default true */
    database?: boolean
    /** Enable/disable persistent in-app alert channel. @default true */
    alert?: boolean
  }

  /**
   * Control which collections/globals the plugin injects.
   * All are injected by default.
   */
  injectCollections?: {
    /** Inject the notification-preferences collection. @default true */
    notificationPreferences?: boolean
    /** Inject the realtime-logs collection. @default true */
    realtimeLogs?: boolean
    /** Inject the alerts collection. @default true */
    alerts?: boolean
    /** Inject the push-subscriptions collection. @default true */
    pushSubscriptions?: boolean
    /** Inject the notification-analytics global (Usage & Analytics view). @default true */
    notificationAnalytics?: boolean
  }

  /**
   * Configuration options for the in-app alerts collection and system.
   */
  alerts?: {
    /** Whether alerts are enabled. @default true */
    enabled?: boolean
    /** Slugs of collections that alerts can reference polymorphically. */
    relatedCollections?: string[]
    /** Custom slug for the alerts collection. @default 'alerts' */
    slug?: string
    /**
     * Fallback admin role slug used when top-level `isAdmin` is omitted.
     * @deprecated Pass top-level `isAdmin: (user) => boolean` instead.
     * @default 'admin'
     */
    adminRole?: string
    /**
     * Controls whether and how the alerts admin view is registered in the Payload Admin panel.
     * Pass `false` to disable registering the custom admin view.
     * @default true
     */
    view?:
      | boolean
      | {
          /** Route path relative to the admin panel. @default '/my-alerts' */
          path?: string
          /** Custom admin component string path. */
          Component?: string
        }
    /**
     * Controls whether and how the notification bell action is registered in the Payload Admin Header.
     * Pass `false` to disable registering the bell icon action.
     * @default true
     */
    bell?:
      | boolean
      | {
          /** Custom admin component string path. */
          Component?: string
        }
  }

  /**
   * Optional admin date display configuration passed by the host app or parent plugin.
   */
  dateDisplay?: RealtimeDateDisplayOptions
}

// ---------------------------------------------------------------------------
// NotificationSettings Global (database shape)
// ---------------------------------------------------------------------------

/**
 * Mirrors the fields stored in the `notification-settings` Global.
 * This is the shape returned by `payload.findGlobal({ slug: 'notification-settings' })`.
 */
export interface NotificationSettingsData {
  /** Master on/off toggle. When `false`, dispatches are silently skipped with warning logs. */
  enabled: boolean

  /** Delivery mode — SaaS gateway or self-hosted infrastructure. */
  mode: NotificationMode

  /** API key / Subscription Key issued by bunyaan.io after checkout or OAuth handshake. */
  saasApiKey?: string

  /** Subscription Secret Key issued by bunyaan.io used to HMAC-sign managed requests. */
  saasSecretKey?: string

  /** Tenant identifier issued alongside the API key. */
  tenantId?: string

  /** Active Managed Cloud subscription tier synced from bunyaan.io (e.g. 'Free', 'Starter', 'Growth', 'Pro'). */
  saasPlan?: string

  /** Active Managed Cloud subscription lifecycle status. */
  saasStatus?: 'active' | 'trialing' | 'past_due' | 'canceled' | 'unconnected'

  /** Managed Billing Portal URL (defaults to https://bunyaan.io). */
  billingPortalUrl?: string

  /** Custom sender / brand name used across Email, Push, Telegram, and WhatsApp notifications. */
  senderName?: string

  /** Optional brand website URL or domain override (auto-resolved from host site settings / NEXT_PUBLIC_SERVER_URL). */
  brandDomain?: string

  /** Optional brand logo URL override (auto-resolved from host site settings). */
  brandLogoUrl?: string

  /** Optional brand icon / favicon URL override for Web Push & badges (auto-resolved from host site settings). */
  brandIconUrl?: string

  /** Pre-approved WhatsApp template namespace/ID for SaaS WhatsApp delivery. */
  whatsappTemplateId?: string

  /** WebSocket server settings (Sockudo, Soketi, Pusher-compatible). */
  wsEnabled?: boolean
  wsHost?: string
  wsPort?: number
  wsAppId?: string
  wsAppKey?: string
  wsAppSecret?: string
  wsForceTLS?: boolean
  wsCluster?: string

  /** Transactional Email settings (bring your own Payload SMTP, Resend, Apprise, or Managed SaaS). */
  emailEnabled?: boolean
  emailProvider?: 'payload' | 'resend' | 'apprise' | 'saas'
  resendApiKey?: string
  emailFromAddress?: string
  emailFromName?: string
  emailReplyTo?: string

  /** SMS Gateway settings (bring your own Twilio, Telnyx, Payload sendSMS, Apprise, or Managed SaaS). */
  smsEnabled?: boolean
  smsProvider?: 'twilio' | 'telnyx' | 'apprise' | 'payload' | 'saas'
  twilioAccountSid?: string
  twilioAuthToken?: string
  twilioFromNumber?: string
  telnyxApiKey?: string
  telnyxFromNumber?: string

  /** Web Push VAPID configuration. */
  pushEnabled?: boolean
  vapidPublicKey?: string
  vapidPrivateKey?: string
  vapidSubject?: string

  /** Apprise notification server settings (supports 90+ services). */
  appriseEnabled?: boolean
  appriseUrl?: string
  appriseConfigKey?: string
  appriseBearerToken?: string
  appriseTags?: string

  /** WhatsApp channel settings (via Apprise URL or tag). */
  whatsappEnabled?: boolean
  whatsappTag?: string
  whatsappTargetUrl?: string

  /** Telegram channel settings (via Bot API or Apprise). */
  telegramEnabled?: boolean
  telegramTag?: string
  telegramBotToken?: string
  telegramBotUsername?: string
  telegramChatId?: string
}

// ---------------------------------------------------------------------------
// Notification Event (dispatcher contract)
// ---------------------------------------------------------------------------

/**
 * The payload passed to `dispatchEvent()`.
 * Intentionally uses a plain `string` for `event` rather than an enum
 * so consumers can define arbitrary event names per-collection.
 */
export interface NotificationEvent {
  /**
   * A dot-namespaced event name, e.g. `'posts.created'`, `'orders.updated'`.
   */
  event: string

  /**
   * The collection slug that triggered the event.
   */
  collection: CollectionSlug

  /**
   * The operation that occurred.
   */
  operation: 'create' | 'update' | 'delete'

  /**
   * The document data. Kept as `Record<string, unknown>` to avoid
   * coupling the plugin to any specific collection shape.
   */
  data: Record<string, unknown>

  /**
   * Optional timestamp. Defaults to `Date.now()` inside the dispatcher.
   */
  timestamp?: number

  /**
   * Optional explicit WebSocket channels to broadcast to.
   * When omitted, falls back to `[event.collection, 'notifications']`.
   */
  channels?: string[]
}

// ---------------------------------------------------------------------------
// Dispatch Target (internal — resolved by the dispatcher)
// ---------------------------------------------------------------------------

/**
 * Resolved endpoint configuration derived from `NotificationSettingsData`.
 * Used internally by `dispatchEvent` — not exposed to consumers.
 *
 * @internal
 */
export interface DispatchTarget {
  /** The fully-qualified HTTP endpoint. */
  url: string
  /** Necessary authentication headers. */
  headers: Record<string, string>
  /** The pre-formatted JSON payload for this specific target. */
  body: string
}

// ---------------------------------------------------------------------------
// Phase 2 — Dashboard Types
// ---------------------------------------------------------------------------

export interface UsageHistoryEntry {
  /** Calendar date in YYYY-MM-DD (UTC). */
  date: string
  websocket: number
  push: number
  telegram: number
  whatsapp: number
  total: number
}

export interface MonthlyUsageHistoryEntry {
  /** Billing month in YYYY-MM. */
  month: string
  websocket: number
  push: number
  telegram: number
  whatsapp: number
  total: number
}

export interface UsageHistoryData {
  daily: UsageHistoryEntry[]
  monthly: MonthlyUsageHistoryEntry[]
}

export interface QuotaWarningItem {
  id: string
  channel:
    | 'websocket'
    | 'push'
    | 'telegram'
    | 'whatsapp'
    | 'email'
    | 'sms'
    | 'rate_limit'
    | 'billing'
  severity: 'info' | 'warning' | 'critical'
  message: string
  percentage?: number
  current?: number
  limit?: number
  createdAt?: string
}

/**
 * Response shape from `GET {saasGatewayUrl}/tenant/usage`.
 * Represents the current billing period's usage counters, quota limits, and history.
 */
export interface UsageData {
  /** Plan name, e.g. "Free", "Starter", "Growth", "Pro". */
  plan: string

  /** Subscription status synced from bunyaan.io. */
  status?: 'active' | 'trialing' | 'past_due' | 'canceled' | 'unconnected'

  /** Number of WebSocket events dispatched this billing period. */
  websocketCount: number

  /** Maximum WebSocket events allowed by the current plan. */
  websocketLimit: number

  /** Number of push notifications sent this billing period. */
  pushCount: number

  /** Maximum push notifications allowed by the current plan. */
  pushLimit: number

  /** Number of Telegram messages sent via managed service this billing period. */
  telegramCount?: number

  /** Maximum Telegram messages allowed by the current plan. */
  telegramLimit?: number

  /** Number of emails sent via the managed SaaS gateway this billing period. */
  emailCount?: number

  /** Maximum emails allowed by the current plan. */
  emailLimit?: number

  /** Number of SMS messages sent via the managed SaaS gateway this billing period. */
  smsCount?: number

  /** Maximum SMS messages allowed by the current plan. */
  smsLimit?: number

  /** Number of WhatsApp messages sent via the managed SaaS gateway this billing period. */
  whatsappCount?: number

  /** Maximum WhatsApp messages allowed by the current plan. */
  whatsappLimit?: number

  /** Per-minute burst request allowance for this tier. */
  rateLimitPerMinute?: number

  /** Requests processed in the current UTC minute window. */
  currentMinuteCount?: number

  /** Requests rejected this billing period due to rate limit or monthly quota exhaustion. */
  throttledCount?: number

  /** Current billing period start ISO date. */
  billingPeriodStart?: string

  /** Current billing period end ISO date. */
  billingPeriodEnd?: string

  /** Whether the active subscription is set to cancel at period end. */
  cancelAtPeriodEnd?: boolean

  /** Whether managed chat apps (WhatsApp, Telegram, Apprise) are enabled on the current plan. */
  chatAppsEnabled?: boolean

  /** Daily & monthly historical breakdown. */
  history?: UsageHistoryData

  /** Active quota, rate-limit, or billing status warnings. */
  warnings?: QuotaWarningItem[]
}

/**
 * Display data for a pricing tier card in the DisconnectedView & Billing dashboard.
 */
export interface PricingTier {
  /** Tier slug id when available. */
  id?: 'free' | 'starter' | 'growth' | 'pro'

  /** Tier name, e.g. "Starter", "Growth". */
  name: string

  /** Monthly price string, e.g. "$15/mo". */
  price: string

  /** Feature bullet points. */
  features: string[]

  /** Whether this tier is visually highlighted as recommended. */
  recommended?: boolean
}

export interface BillingStatusResponse {
  connected: boolean
  mode: NotificationMode
  tenantId: string | null
  billingPortalUrl: string
  gatewayUrl: string
  plan: string
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'unconnected'
  cancelAtPeriodEnd?: boolean
  hasSecretKey: boolean
  redisBackend: 'redis-rest' | 'redis-tcp' | 'memory-fallback'
  usage: UsageData
  warnings: QuotaWarningItem[]
  history: UsageHistoryData
  tiers: PricingTier[]
}

export type AnalyticsPeriodKey =
  | 'live'
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisMonth'
  | 'thisYear'
  | 'overall'

export type AnalyticsChannelKey =
  | 'websocket'
  | 'push'
  | 'telegram'
  | 'whatsapp'
  | 'email'
  | 'sms'

export interface ChannelOutcomeMetrics {
  sent: number
  delivered: number
  failed: number
  throttled: number
  deliveryRate: number
}

export interface ChannelAnalyticsSummary extends ChannelOutcomeMetrics {
  channel: AnalyticsChannelKey
  label: string
  quotaLimit: number
  quotaUsed: number
  quotaRemaining: number
  quotaPercent: number
  activeConnections?: number
  registeredDevices?: number
  linkedUsers?: number
}

export interface AnalyticsSeriesPoint {
  key: string
  label: string
  websocket: number
  push: number
  telegram: number
  whatsapp: number
  email: number
  sms: number
  totalSent: number
  delivered: number
  failed: number
  throttled: number
}

export interface UsageAnalyticsPeriodData {
  totalSent: number
  totalDelivered: number
  totalFailed: number
  totalThrottled: number
  deliveryRate: number
  channels: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>
}

export interface UsageAnalyticsResponse {
  available: boolean
  gateMessage?: string
  mode: NotificationMode
  status: BillingStatusResponse['status']
  plan: string
  tenantId: string | null
  billingPortalUrl: string
  settingsUrl: string
  generatedAt: string
  redisBackend: BillingStatusResponse['redisBackend']
  live: {
    activeConnections: number
    socketChannelsCount: number
    currentMinuteRequests: number
    rateLimitPerMinute: number
    last5MinutesSent: number
    last5MinutesFailed: number
    last5MinutesThrottled: number
    soketiConnected: boolean
  }
  periods: Record<AnalyticsPeriodKey, UsageAnalyticsPeriodData>
  channelsSummary: ChannelAnalyticsSummary[]
  daily30d: AnalyticsSeriesPoint[]
  monthly12m: AnalyticsSeriesPoint[]
  warnings: QuotaWarningItem[]
  resources: {
    activePushDevices: number
    linkedTelegramUsers: number
    linkedWhatsAppUsers: number
    activeAlertsCount: number
    unreadAlertsCount: number
    recentFailedLogsCount: number
  }
}

export interface SubscriptionActionRequest {
  action: 'subscribe' | 'upgrade' | 'downgrade' | 'cancel' | 'resume' | 'portal-session'
  targetPlan?: 'free' | 'starter' | 'growth' | 'pro' | string
  returnUrl?: string
}

export interface SubscriptionActionResponse {
  success: boolean
  action: SubscriptionActionRequest['action']
  redirectUrl?: string
  message?: string
  status?: BillingStatusResponse
  error?: string
}

export interface BillingWebhookEvent {
  event:
    | 'subscription.activated'
    | 'subscription.upgraded'
    | 'subscription.downgraded'
    | 'subscription.canceled'
    | 'subscription.past_due'
    | 'quota.warning'
    | 'quota.exceeded'
    | 'keys.rotated'
  tenantId: string
  plan?: string
  status?: 'active' | 'trialing' | 'past_due' | 'canceled'
  saasApiKey?: string
  saasSecretKey?: string
  channel?: string
  currentUsage?: number
  limit?: number
  cancelAtPeriodEnd?: boolean
  timestamp?: string
}

/**
 * The query parameters appended to the callback URL after a
 * successful OAuth handshake with the SaaS gateway / billing portal.
 *
 * @internal
 */
export interface HandshakeParams {
  saas_api_key: string
  saas_secret_key?: string
  tenant_id: string
  plan?: string
}

// ---------------------------------------------------------------------------
// Phase 3 — Generic Hook Types
// ---------------------------------------------------------------------------

/**
 * Arguments passed to a hook condition predicate.
 */
export interface HookConditionArgs {
  /** The document being created, updated, or deleted. */
  doc: Record<string, unknown>
  /** The operation that triggered the hook. */
  operation: 'create' | 'update' | 'delete'
  /** The collection slug. */
  collection: string
}

/**
 * Arguments passed to a data transform function.
 */
export interface DataTransformArgs {
  /** The full document. */
  doc: Record<string, unknown>
  /** The operation that triggered the hook. */
  operation: 'create' | 'update' | 'delete'
  /** The collection slug. */
  collection: string
}

/**
 * Arguments passed to a custom event name function.
 */
export interface EventNameArgs {
  /** The collection slug. */
  collection: string
  /** The operation that triggered the hook. */
  operation: 'create' | 'update' | 'delete'
}

/**
 * Rich per-collection configuration for notification hooks.
 *
 * All fields are optional — omitting a field uses the default behaviour.
 */
export interface CollectionHookConfig {
  /**
   * Which operations should trigger notifications.
   * Defaults to all: `['create', 'update', 'delete']`.
   */
  events?: Array<'create' | 'update' | 'delete'>

  /**
   * Predicate function. Return `true` to dispatch, `false` to skip.
   * Evaluated *before* the dispatch call.
   *
   * If the predicate throws, the event is silently skipped.
   */
  condition?: (args: HookConditionArgs) => boolean

  /**
   * Transform the document data before it is included in the
   * notification event payload. Useful for stripping sensitive
   * fields or reshaping the data.
   *
   * If the transformer throws, the full document is sent as fallback.
   */
  transform?: (args: DataTransformArgs) => Record<string, unknown>

  /**
   * Custom event name function. Overrides the default
   * `{slug}.{created|updated|deleted}` pattern.
   */
  eventName?: (args: EventNameArgs) => string
}

/**
 * Union type for per-collection hook configuration.
 * - `true` — default behaviour (all operations, no filtering).
 * - `CollectionHookConfig` — fine-grained control.
 */
export type CollectionHookEntry = true | CollectionHookConfig

/**
 * Options accepted by the hook factory functions.
 * Used by `createAfterChangeHook` and `createAfterDeleteHook`.
 */
export interface HookFactoryOptions {
  /** The collection slug this hook is attached to. */
  slug: string

  /** Per-collection hook configuration. Defaults to `{}` (all defaults). */
  config?: CollectionHookConfig

  /** Override for the SaaS gateway URL. */
  saasGatewayUrl?: string
}

// ---------------------------------------------------------------------------
// Omnichannel Engine & Template Types
// ---------------------------------------------------------------------------

export type NotificationChannel =
  | 'realtime'
  | 'socket'
  | 'in-app'
  | 'email'
  | 'sms'
  | 'push'
  | 'whatsapp'
  | 'telegram'
  | 'apprise'
  | 'database'
  | 'alert'

export type NotificationCategory =
  | 'orders'
  | 'bookings'
  | 'security'
  | 'marketing'
  | 'social'
  | 'gamification'
  | 'system'
  | (string & {})

export interface SiteInfoResolution {
  siteName?: string
  brandName?: string
  logoUrl?: string
  iconUrl?: string
  contactEmail?: string
  serverUrl?: string
  domain?: string
}

export interface BrandIdentity {
  name?: string
  domain?: string
  serverUrl?: string
  logoUrl?: string
  iconUrl?: string
  contactEmail?: string
}

export interface TemplateContext {
  event: string
  locale: string
  data: Record<string, any>
  recipient?: NotifyRecipient
  serverUrl?: string
  siteName?: string
}

export interface ChannelTemplateOutput {
  /** Subject / notification title */
  title?: string
  subject?: string
  headline?: string
  /** Plain text / Markdown / HTML body */
  body?: string
  text?: string
  content?: string
  html?: string
  /** Optional call-to-action link */
  cta?: { label?: string; buttonLabel?: string; url: string }
  url?: string
  /** Web Push specific icon/badge */
  icon?: string
  badge?: string
  tag?: string
  /** Apprise / WhatsApp / Telegram overrides */
  appriseTags?: string | string[]
  whatsappTemplateId?: string
  telegramChatId?: string
  /** Extra channel payload */
  metadata?: Record<string, any>
}

export type TemplateResolver<T = ChannelTemplateOutput> =
  | T
  | ((ctx: TemplateContext) => T | Promise<T>)

export interface EventTemplateDefinition {
  category?: NotificationCategory
  email?: TemplateResolver<ChannelTemplateOutput>
  sms?: TemplateResolver<string | ChannelTemplateOutput>
  push?: TemplateResolver<ChannelTemplateOutput>
  whatsapp?: TemplateResolver<string | ChannelTemplateOutput>
  telegram?: TemplateResolver<string | ChannelTemplateOutput>
  apprise?: TemplateResolver<string | ChannelTemplateOutput>
  realtime?: TemplateResolver<ChannelTemplateOutput>
  alert?: TemplateResolver<ChannelTemplateOutput>
  /** Generic fallback used for any channel not explicitly defined */
  default?: TemplateResolver<ChannelTemplateOutput>
}

export type NotificationTemplatesMap = Record<string, EventTemplateDefinition>

export interface PushSubscriptionData {
  endpoint: string
  expirationTime?: number | null
  keys: {
    p256dh: string
    auth: string
  }
}

export interface RecipientInfo {
  email?: string
  phone?: string
  userId?: string
  telegramChatId?: string
  whatsappNumber?: string
  appriseUrls?: string[]
}

export type NotifyRecipient =
  | 'admins'
  | 'user'
  | string
  | RecipientInfo
  | Array<string | RecipientInfo>

export type { EmailType, RenderEmailTemplateOptions } from './templates/types'
export type { AdminNotificationConfig } from './registry/adminEvents'
export type { EventDefinition } from './registry/eventRegistry'
export type { NotifyOptions, NotifyResult } from './dispatcher/notify'

// ---------------------------------------------------------------------------
// In-App Alerts System Types
// ---------------------------------------------------------------------------

export type {
  AlertClassification,
  AlertPriority,
  AlertStatus,
  AlertsCollectionOptions,
} from './collections/Alerts'

export interface CreateAlertInput {
  /** Optional polymorphic reference to a related document (e.g. an order, a ticket). */
  reference?: {
    relationTo: string
    value: string | number
  }
  /** Free-form type string. Use project-specific values (e.g. 'order_shipped'). Defaults to 'general'. */
  alertType?: string
  /** Visual classification: info | warning | danger */
  classification?: import('./collections/Alerts').AlertClassification
  /** Priority: '1' (lowest) to '5' (critical) */
  priority?: import('./collections/Alerts').AlertPriority
  title: string
  description?: string
  /** Icon identifier string (e.g. LuDollarSign or Bell). */
  icon?: string
  /** Internal URL path the alert links to. */
  url?: string
  /** ID of the user who will receive this alert. */
  recipient: string
  /** ID of the user or system entity that triggered the alert. */
  createdBy?: string
  /** If false, the user cannot dismiss the alert manually. Defaults to true. */
  isDismissible?: boolean
  /** ISO date string after which the alert auto-expires. */
  expiresAt?: string
}
