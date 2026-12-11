import type { Field, Payload } from 'payload'
import type { AIProviderAdapter } from '../providers/types'
import type { AIToolDefinition } from '../agent/tools/defineTool'

// ---------------------------------------------------------------------------
// Data-access types
// ---------------------------------------------------------------------------

export type DataAccessLevel = 'none' | 'read' | 'propose'

export interface CollectionAccessPolicy {
  /**
   * Ceiling set in code. Admins can lower it at runtime in AI Settings, never raise it.
   */
  access: DataAccessLevel
  /** Description shown to the model and to MCP clients. Defaults to admin.description. */
  description?: string
  /** Fields never sent to a model (dot paths). Merged with global PII defaults. */
  excludeFields?: string[]
  /** Upper bound of documents in a single proposal. */
  maxItemsPerProposal?: number
  /** Allow delete proposals at all (still high-risk). Default false. */
  allowDelete?: boolean
}

// ---------------------------------------------------------------------------
// Plugin options
// ---------------------------------------------------------------------------

export interface AIPluginOptions {
  enabled?: boolean

  /**
   * The name of your platform, used in the AI's system prompt so it can
   * introduce itself accurately.
   * @example 'Acme CMS', 'My Blog Platform'
   * @default 'this Payload CMS platform'
   */
  platformName?: string

  /** Users collection slug. Default 'users'. */
  usersCollection?: string

  /**
   * Returns true when the given user is an administrator of the platform.
   * Used by access control on AI collections/globals and the review queue.
   *
   * The default checks `user.role === 'admin'`, which works for the most
   * common Payload project setup. Override this if your project uses a
   * different field name, an array of roles, or a custom access model.
   *
   * @example
   * // Array-based roles
   * isAdmin: (user) => Array.isArray(user?.roles) && user.roles.includes('admin')
   * // Custom field
   * isAdmin: (user) => user?.accessLevel === 'superuser'
   */
  isAdmin?: (user: unknown) => boolean

  /**
   * Who can use the AI copilot. Default: any authenticated user who can
   * access the Payload admin panel (i.e. any user with a valid session).
   * Override to restrict AI access to a subset of admin users.
   */
  canUseAI?: (user: unknown) => boolean

  /** Who can approve proposals (beyond the requester). Default: uses isAdmin. */
  canApprove?: (
    user: unknown,
    proposal: { requestedBy: string; targetCollection: string },
  ) => boolean

  dataAccess?: {
    collections?: Record<string, CollectionAccessPolicy>
    globals?: Record<string, Omit<CollectionAccessPolicy, 'maxItemsPerProposal' | 'allowDelete'>>
    /** Slugs always denied, regardless of other settings. */
    denied?: string[]
  }

  providers?: AIProviderAdapter[]
  tools?: AIToolDefinition[]

  trust?: {
    proposalTtlMinutes?: number
    bulkThreshold?: number
    priceChangeThresholdPercent?: number
    highRiskRequiresCode?: boolean
    /** Highest risk level that may be approved from WhatsApp/Telegram. Default 'medium'. */
    externalChannelMaxRisk?: 'low' | 'medium' | 'high'
    undoWindowDays?: number
    maxToolSteps?: number
  }

  scheduling?: {
    queue?: string
    maxHorizonDays?: number
    reminderMinutesBefore?: number | false
    /** Register autoRun cron (persistent servers). Use false on serverless + external cron. */
    autoRun?: boolean
  }

  channels?: {
    whatsapp?: boolean | { transport?: 'meta-cloud' | 'twilio' }
    telegram?: boolean
  }

  voice?: {
    enabled?: boolean
    maxSeconds?: number
    maxBytes?: number
  }

  knowledge?: {
    sources?: unknown[]
  }

  admin?: {
    group?: string
    launcher?: boolean
    reviewQueue?: boolean
    userFields?: (defaults: Field[]) => Field[]
  }

  insights?: {
    /** Maximum documents to scan in a single aggregation. Default 10000. */
    maxScanDocs?: number
    /** Maximum data points (buckets) in a chart. Default 100. */
    maxPoints?: number
    /** Allow model-generated inline data charts. Default false. */
    allowInlineData?: boolean
  }

  /** Phase 4 (§25.3). Next-best-action suggestions. */
  suggestions?: {
    /** Enable proactive suggestions ("Suggested for you" feed + dashboard widget). Default true. */
    proactive?: boolean
    /** Cache duration for computed suggestions in minutes. Default 5. */
    cacheMinutes?: number
    /** Daily digest configuration (requires Phase 5 scheduler). */
    digest?: {
      /** Enable daily suggestion digest. Default false. */
      enabled?: boolean
      /** Cron expression for digest delivery. Default '0 9 * * *' (9am daily). */
      cron?: string
    }
  }

  /** Optional admin date display configuration passed from host application or parent platform plugin. */
  dateDisplay?: AIDateDisplayOptions
}

export interface AIDateDisplayOptions {
  /** Default BCP 47 date locale or `'auto'` to follow UI language. @default 'auto' */
  defaultLocale?: string
  /** Default date-fns display pattern or `'auto'` to derive from date locale. @default 'auto' */
  defaultFormat?: string
  /** Payload preferences key under which per-user date display preferences are stored. @default 'admin-date-display' */
  preferenceKey?: string
  /** Optional server-side callback to resolve a user's saved `{ dateLocale, dateFormat }`. */
  resolveUserDateDisplay?: (args: {
    payload: Payload
    userId?: string | number
  }) => Promise<{ dateLocale?: string; dateFormat?: string } | null>
}

// ---------------------------------------------------------------------------
// Well-known deny lists
// ---------------------------------------------------------------------------

export const DEFAULT_DENIED: readonly string[] = [
  'ai-settings',
  'ai-change-proposals',
  'ai-channel-links',
  'ai-pairing-codes',
  'ai-usage',
  'payload-jobs',
  'payload-preferences',
  'payload-migrations',
  'payload-locked-documents',
  'payment-settings',
  'api-keys',
  'payload-mcp-api-keys',
] as const

export const DEFAULT_PII_EXCLUDES: readonly string[] = [
  'password',
  'hash',
  'salt',
  'resetPasswordToken',
  'resetPasswordExpiration',
  'apiKey',
  'enableAPIKey',
  'loginAttempts',
  'lockUntil',
  'sessions',
] as const

// ---------------------------------------------------------------------------
// ResolvedAIOptions — fully defaulted, no optionals inside
// ---------------------------------------------------------------------------

export type ResolvedAIOptions = Omit<
  Required<AIPluginOptions>,
  | 'trust'
  | 'scheduling'
  | 'voice'
  | 'admin'
  | 'dataAccess'
  | 'insights'
  | 'suggestions'
  | 'dateDisplay'
> & {
  trust: Required<NonNullable<AIPluginOptions['trust']>>
  scheduling: Required<NonNullable<AIPluginOptions['scheduling']>> & {
    reminderMinutesBefore: number | false
  }
  voice: Required<NonNullable<AIPluginOptions['voice']>>
  /** admin has all fields required except userFields which remains optional */
  admin: Omit<Required<NonNullable<AIPluginOptions['admin']>>, 'userFields'> & {
    userFields?: (defaults: Field[]) => Field[]
  }
  dataAccess: Required<NonNullable<AIPluginOptions['dataAccess']>>
  insights: Required<NonNullable<AIPluginOptions['insights']>>
  suggestions: {
    proactive: boolean
    cacheMinutes: number
    digest: {
      enabled: boolean
      cron: string
    }
  }
  dateDisplay: {
    defaultLocale: string
    defaultFormat: string
    preferenceKey: string
    resolveUserDateDisplay?: AIDateDisplayOptions['resolveUserDateDisplay']
  }
}

// ---------------------------------------------------------------------------
// resolveAIPluginOptions — fill defaults
// ---------------------------------------------------------------------------

export function resolveAIPluginOptions(incoming: AIPluginOptions): ResolvedAIOptions {
  // isAdmin is the single source of truth for "is this user an administrator".
  // All other defaults (canApprove) derive from it to stay consistent.
  const isAdmin: (user: unknown) => boolean =
    incoming.isAdmin ?? ((user: unknown) => (user as { role?: string })?.role === 'admin')

  const trust: ResolvedAIOptions['trust'] = {
    proposalTtlMinutes: incoming.trust?.proposalTtlMinutes ?? 30,
    bulkThreshold: incoming.trust?.bulkThreshold ?? 10,
    priceChangeThresholdPercent: incoming.trust?.priceChangeThresholdPercent ?? 25,
    highRiskRequiresCode: incoming.trust?.highRiskRequiresCode ?? true,
    externalChannelMaxRisk: incoming.trust?.externalChannelMaxRisk ?? 'medium',
    undoWindowDays: incoming.trust?.undoWindowDays ?? 7,
    maxToolSteps: incoming.trust?.maxToolSteps ?? 8,
  }

  const scheduling: ResolvedAIOptions['scheduling'] = {
    queue: incoming.scheduling?.queue ?? 'ai',
    maxHorizonDays: incoming.scheduling?.maxHorizonDays ?? 90,
    reminderMinutesBefore:
      incoming.scheduling?.reminderMinutesBefore !== undefined
        ? incoming.scheduling.reminderMinutesBefore
        : 15,
    autoRun:
      incoming.scheduling?.autoRun !== undefined
        ? incoming.scheduling.autoRun
        : process.env['NODE_ENV'] !== 'production',
  }

  const voice: ResolvedAIOptions['voice'] = {
    enabled: incoming.voice?.enabled ?? true,
    maxSeconds: incoming.voice?.maxSeconds ?? 120,
    maxBytes: incoming.voice?.maxBytes ?? 10 * 1024 * 1024,
  }

  const admin: ResolvedAIOptions['admin'] = {
    group: incoming.admin?.group ?? 'AI & Copilot',
    launcher: incoming.admin?.launcher ?? true,
    reviewQueue: incoming.admin?.reviewQueue ?? true,
    userFields: incoming.admin?.userFields ?? undefined,
  }

  const dataAccess: ResolvedAIOptions['dataAccess'] = {
    collections: incoming.dataAccess?.collections ?? {},
    globals: incoming.dataAccess?.globals ?? {},
    denied: incoming.dataAccess?.denied ?? [...DEFAULT_DENIED],
  }

  const insights: ResolvedAIOptions['insights'] = {
    maxScanDocs: incoming.insights?.maxScanDocs ?? 10000,
    maxPoints: incoming.insights?.maxPoints ?? 100,
    allowInlineData: incoming.insights?.allowInlineData ?? false,
  }

  const suggestions: ResolvedAIOptions['suggestions'] = {
    proactive: incoming.suggestions?.proactive ?? true,
    cacheMinutes: incoming.suggestions?.cacheMinutes ?? 5,
    digest: {
      enabled: incoming.suggestions?.digest?.enabled ?? false,
      cron: incoming.suggestions?.digest?.cron ?? '0 9 * * *',
    },
  }

  const dateDisplay: ResolvedAIOptions['dateDisplay'] = {
    defaultLocale: incoming.dateDisplay?.defaultLocale ?? 'auto',
    defaultFormat: incoming.dateDisplay?.defaultFormat ?? 'auto',
    preferenceKey: incoming.dateDisplay?.preferenceKey ?? 'admin-date-display',
    resolveUserDateDisplay: incoming.dateDisplay?.resolveUserDateDisplay,
  }

  return {
    enabled: incoming.enabled ?? true,
    platformName: incoming.platformName ?? 'this Payload CMS platform',
    usersCollection: incoming.usersCollection ?? 'users',
    isAdmin,
    // Any authenticated admin-panel user can use AI by default.
    // Data access policies already control what the AI can read/write.
    canUseAI: incoming.canUseAI ?? ((user: unknown) => Boolean(user)),
    canApprove: incoming.canApprove ?? ((user: unknown) => isAdmin(user)),
    providers: incoming.providers ?? [],
    tools: incoming.tools ?? [],
    channels: incoming.channels ?? {},
    knowledge: incoming.knowledge ?? {},
    trust,
    scheduling,
    voice,
    admin,
    dataAccess,
    insights,
    suggestions,
    dateDisplay,
  }
}

// ---------------------------------------------------------------------------
// getAIPluginOptions — read resolved options back from a live Payload instance
// ---------------------------------------------------------------------------

export function getAIPluginOptions(payload: Payload): ResolvedAIOptions {
  const opts = (payload.config.custom as { aiPluginOptions?: ResolvedAIOptions })?.aiPluginOptions
  if (!opts) {
    throw new Error(
      '[payload-ai] aiPlugin is not installed or config.custom.aiPluginOptions is missing',
    )
  }
  return opts
}
