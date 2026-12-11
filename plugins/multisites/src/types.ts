import { z } from 'zod'
import type { Payload, PayloadRequest } from 'payload'

// ---------------------------------------------------------------------------
// Core Enums & Literals
// ---------------------------------------------------------------------------

export const MultisitesRoleSchema = z.enum(['hub', 'agent', 'both'])
export type MultisitesRole = z.infer<typeof MultisitesRoleSchema>

export const SiteEnvironmentSchema = z.enum(['production', 'staging', 'development'])
export type SiteEnvironment = z.infer<typeof SiteEnvironmentSchema>

export const SiteStatusSchema = z.enum([
  'online',
  'degraded',
  'offline',
  'maintenance',
  'paused',
  'pending',
])
export type SiteStatus = z.infer<typeof SiteStatusSchema>

export const VersionStatusSchema = z.enum(['up_to_date', 'outdated', 'advisory', 'unknown'])
export type VersionStatus = z.infer<typeof VersionStatusSchema>

export const EventCategorySchema = z.enum([
  'commerce',
  'booking',
  'content',
  'auth',
  'system',
  'security',
  'custom',
])
export type EventCategory = z.infer<typeof EventCategorySchema>

export const EventSeveritySchema = z.enum(['info', 'notice', 'warning', 'error'])
export type EventSeverity = z.infer<typeof EventSeveritySchema>

export const SecuritySeveritySchema = z.enum(['critical', 'high', 'medium', 'low'])
export type SecuritySeverity = z.infer<typeof SecuritySeveritySchema>

export const IncidentKindSchema = z.enum(['posture', 'incident'])
export type IncidentKind = z.infer<typeof IncidentKindSchema>

export const IncidentStatusSchema = z.enum(['open', 'investigating', 'resolved', 'muted'])
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>

export const AuditResultSchema = z.enum(['success', 'failure', 'denied'])
export type AuditResult = z.infer<typeof AuditResultSchema>

// ---------------------------------------------------------------------------
// Versions & Advisories
// ---------------------------------------------------------------------------

export const InstalledVersionsSchema = z.object({
  node: z.string().optional(),
  next: z.string().optional(),
  react: z.string().optional(),
  payload: z.string().optional(),
  dbAdapter: z
    .object({
      name: z.string(),
      version: z.string(),
    })
    .optional(),
  payloadPackages: z.record(z.string(), z.string()).default({}),
  payloadLockstepMismatches: z
    .array(
      z.object({
        packageName: z.string(),
        installed: z.string(),
        expected: z.string(),
      }),
    )
    .default([]),
  bunyaanPackages: z.record(z.string(), z.string()).default({}),
  appVersion: z.string().optional(),
  gitCommitSha: z.string().optional(),
  nodeEnv: z.string().optional(),
})
export type InstalledVersions = z.infer<typeof InstalledVersionsSchema>

export const SecurityAdvisorySchema = z.object({
  id: z.string().optional(),
  packageName: z.string().min(1),
  affectedBelow: z.string().min(1),
  fixedIn: z.string().optional(),
  severity: SecuritySeveritySchema.default('high'),
  title: z.string().min(1),
  advisoryUrl: z.string().url().optional(),
})
export type SecurityAdvisory = z.infer<typeof SecurityAdvisorySchema>

export const BaselineVersionsSchema = z.object({
  node: z.string().optional(),
  next: z.string().optional(),
  payload: z.string().optional(),
  asaas: z.string().optional(),
  multisites: z.string().optional(),
})
export type BaselineVersions = z.infer<typeof BaselineVersionsSchema>

// ---------------------------------------------------------------------------
// Telemetry, Health & Metrics Deltas
// ---------------------------------------------------------------------------

export const MetricsDeltaSchema = z.object({
  orders24h: z.number().optional(),
  pendingOrders: z.number().optional(),
  openRefunds: z.number().optional(),
  failedTransactions24h: z.number().optional(),
  revenue24h: z.record(z.string(), z.number()).optional(),
  bookingsToday: z.number().optional(),
  pendingBookings: z.number().optional(),
  unreadContacts: z.number().optional(),
  pendingReviews: z.number().optional(),
  usersTotal: z.number().optional(),
  unseenAlerts: z.number().optional(),
  activeVisitors: z.number().optional(),
  custom: z.record(z.string(), z.number()).optional(),
})
export type MetricsDelta = z.infer<typeof MetricsDeltaSchema>

export const SiteHealthReportSchema = z.object({
  siteId: z.string().min(1),
  status: SiteStatusSchema.default('online'),
  checkedAt: z.string(),
  dbOk: z.boolean(),
  storageOk: z.boolean().optional(),
  maintenanceMode: z.boolean().default(false),
  uptimeSeconds: z.number().nonnegative(),
  memoryRssMb: z.number().nonnegative(),
  heapUsedMb: z.number().nonnegative().optional(),
  activeVisitors: z.number().nonnegative().optional(),
  failedJobsCount: z.number().nonnegative().default(0),
  ssoEnabled: z.boolean().default(false),
  versions: InstalledVersionsSchema.optional(),
})
export type SiteHealthReport = z.infer<typeof SiteHealthReportSchema>

export const SiteSummaryPayloadSchema = z.object({
  siteId: z.string().min(1),
  collectedAt: z.string(),
  health: SiteHealthReportSchema,
  versions: InstalledVersionsSchema,
  metrics: z.record(z.string(), z.unknown()),
  securityScore: z.number().min(0).max(100).optional(),
  openPostureIssues: z.number().nonnegative().optional(),
})
export type SiteSummaryPayload = z.infer<typeof SiteSummaryPayloadSchema>

export const HeartbeatPayloadSchema = z.object({
  siteId: z.string().min(1),
  sentAt: z.string(),
  health: SiteHealthReportSchema,
  versions: InstalledVersionsSchema.optional(),
  metrics: z.record(z.string(), z.unknown()).optional(),
  activeVisitors: z.number().nonnegative().optional(),
  isPulseOnly: z.boolean().optional(),
})
export type HeartbeatPayload = z.infer<typeof HeartbeatPayloadSchema>

// ---------------------------------------------------------------------------
// Events & Security Findings / Incidents
// ---------------------------------------------------------------------------

export const NetworkEventInputSchema = z.object({
  siteId: z.string().min(1).optional(),
  category: EventCategorySchema,
  eventType: z.string().min(1).max(120),
  severity: EventSeveritySchema.default('info'),
  title: z.string().min(1).max(240),
  summary: z.string().max(1000).optional(),
  actor: z.string().max(200).optional(),
  entityCollection: z.string().max(120).optional(),
  entityId: z.string().max(120).optional(),
  deepLinkPath: z.string().max(500).optional(),
  metricsDelta: MetricsDeltaSchema.optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.string().optional(),
  notifyAdmins: z.boolean().optional(),
})
export type NetworkEventInput = z.infer<typeof NetworkEventInputSchema>

export const SecurityFindingSchema = z.object({
  code: z.string().min(1).max(100),
  kind: IncidentKindSchema,
  severity: SecuritySeveritySchema,
  title: z.string().min(1).max(240),
  description: z.string().max(2000),
  recommendation: z.string().max(2000).optional(),
  keyDimension: z.string().max(200).optional(),
  evidence: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.string().optional(),
})
export type SecurityFinding = z.infer<typeof SecurityFindingSchema>

export const PostureAuditResultSchema = z.object({
  siteId: z.string().min(1),
  auditedAt: z.string(),
  score: z.number().min(0).max(100),
  totalChecks: z.number().nonnegative(),
  passedChecks: z.number().nonnegative(),
  findings: z.array(SecurityFindingSchema),
})
export type PostureAuditResult = z.infer<typeof PostureAuditResultSchema>

// ---------------------------------------------------------------------------
// SSO & Pairing
// ---------------------------------------------------------------------------

export const SsoTicketPayloadSchema = z.object({
  jti: z.string().min(16),
  iss: z.string().min(1),
  aud: z.string().min(1),
  email: z.string().email(),
  targetPath: z.string().default('/admin'),
  iat: z.number().int(),
  exp: z.number().int(),
})
export type SsoTicketPayload = z.infer<typeof SsoTicketPayloadSchema>

export const PairingExchangeRequestSchema = z.object({
  pairingToken: z.string().min(12),
  siteUrl: z.string().url().optional(),
  versions: InstalledVersionsSchema.optional(),
})
export type PairingExchangeRequest = z.infer<typeof PairingExchangeRequestSchema>

// ---------------------------------------------------------------------------
// Live Realtime WebSocket Contracts (Bunyaan Realtime Cloud)
// ---------------------------------------------------------------------------

export type MultisitesLiveEventName =
  | 'multisites.metrics.delta'
  | 'multisites.site.status_changed'
  | 'multisites.site.health_tick'
  | 'multisites.summary.refreshed'
  | 'multisites.event.created'
  | 'multisites.incident.opened'
  | 'multisites.incident.escalated'
  | 'multisites.incident.resolved'

export interface MultisitesMetricsDeltaBroadcast {
  siteId: string
  siteName?: string
  deltas: MetricsDelta
  latestSummary?: Record<string, unknown>
  fleetTotals?: FleetSummaryTotals
  updatedAt: string
}

export interface FleetSummaryTotals {
  totalSites: number
  online: number
  degraded: number
  offline: number
  maintenance: number
  paused: number
  pending: number
  openIncidents: number
  criticalIncidents: number
  outdatedSites: number
  expiringSslSites: number
  orders24h: number
  pendingOrders?: number
  openRefunds?: number
  bookingsToday?: number
  failedTransactions24h?: number
  pendingReviews?: number
  revenue24h: Record<string, number>
  activeVisitors: number
  unreadContacts: number
  pendingBookings: number
}

// ---------------------------------------------------------------------------
// Registry Interfaces
// ---------------------------------------------------------------------------

export interface MetricCollectorContext {
  payload: Payload
  siteId: string
}

export interface MetricCollectorDefinition {
  id: string
  collect: (ctx: MetricCollectorContext) => Promise<Record<string, unknown>>
}

export interface SecurityCheckContext {
  payload: Payload
  siteId: string
  versions: InstalledVersions
}

export interface SecurityCheckDefinition {
  code: string
  run: (ctx: SecurityCheckContext) => Promise<SecurityFinding | null>
}

// ---------------------------------------------------------------------------
// Plugin Configuration
// ---------------------------------------------------------------------------

export interface MultisitesSsoSessionHandlerArgs {
  payload: Payload
  req: PayloadRequest
  user: Record<string, unknown>
  targetPath: string
}

export type MultisitesSsoSessionHandler = (
  args: MultisitesSsoSessionHandlerArgs,
) => Promise<Response>

export interface MultisitesAgentOptions {
  hubUrl?: string
  siteId?: string
  signingSecret?: string
  previousSigningSecret?: string
  /**
   * Enable DB-backed `multisites-agent-settings` global by default so admins
   * can pair sites interactively from `/admin` (env vars still take precedence
   * when provided).
   * @default true
   */
  useDbConfig?: boolean
  heartbeatIntervalMinutes?: number
  /**
   * Enable optional 30-second live active-visitor pulses only when the Hub
   * signals that at least one Super Admin is actively viewing the dashboard.
   * @default true
   */
  enableLiveVisitorPulse?: boolean
  sso?: {
    enabled?: boolean
    /** Optional allowlist of Super Admin emails permitted to SSO into this spoke */
    allowedEmails?: string[]
    /** Custom session minter (e.g. Asaas Better Auth cookie bridge) */
    createSessionResponse?: MultisitesSsoSessionHandler
  }
  /** Extra site-specific metrics merged alongside core & Asaas collectors */
  collectMetrics?: (ctx: MetricCollectorContext) => Promise<Record<string, unknown>>
  /** Custom user admin checker on spoke (defaults to checking role/roles includes 'admin') */
  isAdminUser?: (user: unknown) => boolean
  /** Allow private/loopback Hub URLs (e.g. local dev or internal Docker network) */
  allowPrivateNetworks?: boolean
  /** Optional custom active-visitor reader for live pulses */
  getActiveVisitors?: (payload: Payload) => Promise<number>
}

export interface MultisitesHubOptions {
  pollIntervalMinutes?: number
  allowPrivateNetworks?: boolean
  /** Custom access predicate for Hub Super Admins */
  canManageMultisites?: (args: { req: PayloadRequest }) => boolean | Promise<boolean>
  realtime?: {
    /** Coalesce rapid KPI deltas per site in ms before broadcasting. @default 1000 */
    coalesceWindowMs?: number
    /** Enable presence channel (`presence-admin-multisites`) in Hub UI. @default true */
    enablePresence?: boolean
  }
  /** Optional default admin group name for Payload sidebar */
  adminGroup?: string | Record<string, string>
}

export interface MultisitesDateDisplayOptions {
  /** Default BCP 47 date locale or `'auto'` to match UI locale. @default 'auto' */
  defaultLocale?: string
  /** Default date-fns pattern or `'auto'` to derive from date locale. @default 'auto' */
  defaultFormat?: string
  /** Payload preferences key storing per-user date display preferences. @default 'admin-date-display' */
  preferenceKey?: string
}

export interface MultisitesPluginOptions {
  /**
   * Enable or disable `@bunyaan/payload-multisites`.
   * Set to `false` to completely skip mounting Multisites collections, globals,
   * endpoints, scheduled tasks, sidebar links, and dashboard widgets.
   * @default true
   */
  enabled?: boolean
  /**
   * Ergonomic alias for `enabled: false`.
   * When `true`, skips mounting all Multisites collections, globals, endpoints,
   * tasks, sidebar links, and dashboard widgets.
   * @default false
   */
  disabled?: boolean
  /**
   * Keep Multisites endpoints, heartbeats, SSO, and security checks active while
   * hiding all Multisites collections, globals, sidebar links, and dashboard
   * widgets from the Payload Admin UI.
   * @default false
   */
  hidden?: boolean
  role: MultisitesRole
  agent?: MultisitesAgentOptions
  hub?: MultisitesHubOptions
  /** Shorthand flat options (forwarded to agent / hub for ergonomic config) */
  hubUrl?: string
  siteId?: string
  signingSecret?: string
  useDbConfig?: boolean
  heartbeatIntervalMinutes?: number
  pollIntervalMinutes?: number
  allowPrivateNetworks?: boolean
  sso?: MultisitesAgentOptions['sso']
  collectMetrics?: MultisitesAgentOptions['collectMetrics']
  canManageMultisites?: MultisitesHubOptions['canManageMultisites']
  isAdminUser?: MultisitesAgentOptions['isAdminUser']
  realtime?: MultisitesHubOptions['realtime']
  /** Internal self-monitoring URL when role === 'both' (demo/dev convenience) */
  selfSiteUrl?: string
  /** Optional admin date display configuration passed by host app or parent plugin */
  dateDisplay?: MultisitesDateDisplayOptions
}

export const MULTISITES_CUSTOM_CONFIG_KEY = 'multisitesPluginOptions'
