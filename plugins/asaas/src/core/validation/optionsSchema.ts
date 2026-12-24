/**
 * @bunyaan/asaas — Plugin Options Validation Schema
 *
 * Zod schema for validating AsaasPluginOptions at runtime.
 * Provides clear error messages and type safety for plugin configuration.
 */

import { z } from 'zod'
import { AsaasConfigurationError } from '../errors'

// ============================================================================
// Base Schemas
// ============================================================================

/**
 * Schema for HidePredicate type (used for hideCollections, hideBlocks, hideGlobals).
 * Accepts: string[], Record<string, boolean>, or a function.
 */
const HidePredicateSchema = z.union([
  z.array(z.string()),
  z.record(z.string(), z.boolean()),
  z.function(),
])

/**
 * Schema for role check predicates (isAdmin, isEditor, isMember, canAccessAdmin).
 */
const RoleCheckSchema = z.function()

const RoleOperationSchema = z.enum([
  'create',
  'read',
  'update',
  'delete',
  'admin',
  'readVersions',
  'unlock',
])

const GlobalRoleOperationSchema = z.enum(['read', 'update', 'readVersions'])

const RoleCollectionPermissionSchema = z.union([
  z.boolean(),
  z.literal('read-only'),
  z.array(RoleOperationSchema),
  z
    .object({
      create: z.boolean().optional(),
      read: z.boolean().optional(),
      update: z.boolean().optional(),
      delete: z.boolean().optional(),
      admin: z.boolean().optional(),
      readVersions: z.boolean().optional(),
      unlock: z.boolean().optional(),
    })
    .strict(),
])

const RoleGlobalPermissionSchema = z.union([
  z.boolean(),
  z.literal('read-only'),
  z.array(GlobalRoleOperationSchema),
  z
    .object({
      read: z.boolean().optional(),
      update: z.boolean().optional(),
      readVersions: z.boolean().optional(),
    })
    .strict(),
])

const RoleDefinitionSchema = z
  .object({
    label: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
    description: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
    adminAccess: z.boolean().optional(),
    inherits: z.string().optional(),
    collections: z.record(z.string(), RoleCollectionPermissionSchema).optional(),
    globals: z.record(z.string(), RoleGlobalPermissionSchema).optional(),
    twoFactor: z.union([z.enum(['required', 'optional', 'exempt']), z.boolean()]).optional(),
    sortOrder: z.number().optional(),
  })
  .passthrough()

/**
 * Schema for role options when extending roles.
 */
const RoleOptionSchema = z.union([
  z.string(),
  z
    .object({
      label: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
      value: z.string(),
    })
    .merge(RoleDefinitionSchema),
])

/**
 * Schema for role definitions.
 */
const RolesSchema = z.union([
  z.record(z.string(), z.union([z.string(), RoleDefinitionSchema])),
  z.array(RoleOptionSchema),
])

const AuthConfigSchema = z
  .object({
    defaultRegistrationRole: z.string().optional(),
    defaultRole: z.string().optional(),
    roles: RolesSchema.optional(),
    canAccessAdmin: RoleCheckSchema.optional(),
  })
  .passthrough()

// ============================================================================
// Access Control Schemas
// ============================================================================

/**
 * Schema for collection access overrides.
 */
const CollectionAccessOverrideSchema = z.union([
  z
    .object({
      create: z.function().optional(),
      read: z.union([z.function(), z.boolean()]).optional(),
      update: z.function().optional(),
      delete: z.function().optional(),
      admin: z.function().optional(),
      readVersions: z.function().optional(),
      unlock: z.function().optional(),
    })
    .passthrough(),
  z.function(),
])

/**
 * Schema for global access overrides.
 */
const GlobalAccessOverrideSchema = z.union([
  z
    .object({
      read: z.union([z.function(), z.boolean()]).optional(),
      update: z.function().optional(),
      readVersions: z.function().optional(),
    })
    .passthrough(),
  z.function(),
])

/**
 * Schema for the access configuration object.
 */
const AccessConfigSchema = z
  .object({
    isAdmin: RoleCheckSchema.optional(),
    isEditor: RoleCheckSchema.optional(),
    isMember: RoleCheckSchema.optional(),
    isAuthenticated: z.function().optional(),
    canAccessAdmin: RoleCheckSchema.optional(),
    canAccessAdminRoles: z.array(z.string()).optional(),
    adminRoles: z.array(z.string()).optional(),
    collections: z.record(z.string(), CollectionAccessOverrideSchema).optional(),
    globals: z.record(z.string(), GlobalAccessOverrideSchema).optional(),
  })
  .strict()
  .optional()

// ============================================================================
// Admin Visibility Schemas
// ============================================================================

/**
 * Schema for role-based visibility options.
 */
const RoleAdminVisibilityOptionsSchema = z
  .object({
    match: z.function().optional(),
    hideCollections: HidePredicateSchema.optional(),
    showCollections: HidePredicateSchema.optional(),
    hideGlobals: HidePredicateSchema.optional(),
    showGlobals: HidePredicateSchema.optional(),
  })
  .passthrough()

/**
 * Schema for role visibility map.
 */
const RoleVisibilityMapSchema = z.record(
  z.string(),
  z.union([HidePredicateSchema, RoleAdminVisibilityOptionsSchema]).optional(),
)

/**
 * Schema for admin role visibility configuration.
 */
const AdminRoleVisibilityConfigSchema = z
  .object({
    roles: RoleVisibilityMapSchema.optional(),
    hideCollectionsByRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideGlobalsByRole: z.record(z.string(), HidePredicateSchema).optional(),
  })
  .passthrough()

// ============================================================================
// Module & Plugin Schemas
// ============================================================================

/**
 * Schema for payments module options.
 */
const PaymentsModuleSchema = z.union([
  z.boolean(),
  z
    .object({
      enabled: z.boolean().optional(),
      stripe: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
      paypal: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
      mollie: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
      cod: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
      bankTransfer: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
    })
    .passthrough(),
])

/**
 * Schema for analytics module options.
 */
const AnalyticsModuleSchema = z.union([
  z.boolean(),
  z
    .object({
      enabled: z.boolean().optional(),
      trackPageViews: z.boolean().optional(),
      trackGeo: z.boolean().optional(),
    })
    .passthrough(),
])

/**
 * Schema for reservations module options.
 */
const ReservationsModuleSchema = z.union([
  z.boolean(),
  z
    .object({
      enabled: z.boolean().optional(),
      collections: z.object({}).passthrough().optional(),
    })
    .passthrough(),
])

/**
 * Schema for ecommerce module options.
 */
const EcommerceModuleSchema = z.union([z.boolean(), z.object({}).passthrough(), z.function()])

/**
 * Schema for modules configuration.
 */
const ModulesSchema = z
  .object({
    payments: PaymentsModuleSchema.optional(),
    analytics: AnalyticsModuleSchema.optional(),
    reservations: ReservationsModuleSchema.optional(),
    ecommerce: EcommerceModuleSchema.optional(),
    content: z.boolean().optional(),
    theme: z.boolean().optional(),
    multisites: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
    livekit: z.union([z.boolean(), z.object({}).passthrough()]).optional(),
  })
  .passthrough()
  .optional()

/**
 * Schema for plugin toggle/override options.
 * Accepts: boolean, object config, or transform function.
 */
const PluginToggleSchema = z.union([z.boolean(), z.object({}).passthrough(), z.function()])

/**
 * Schema for plugins configuration.
 */
const PluginsSchema = z
  .object({
    // Standalone @bunyaan plugins
    categorization: PluginToggleSchema.optional(),
    gamification: PluginToggleSchema.optional(),
    marketing: PluginToggleSchema.optional(),
    frontendEditor: PluginToggleSchema.optional(),
    social: PluginToggleSchema.optional(),
    realtime: PluginToggleSchema.optional(),
    ai: PluginToggleSchema.optional(),
    multisites: PluginToggleSchema.optional(),
    livekit: PluginToggleSchema.optional(),
    collectionActivity: PluginToggleSchema.optional(),
    reservations: PluginToggleSchema.optional(),

    // Official Payload plugins
    seo: PluginToggleSchema.optional(),
    search: PluginToggleSchema.optional(),
    nestedDocs: PluginToggleSchema.optional(),
    formBuilder: PluginToggleSchema.optional(),
    redirects: PluginToggleSchema.optional(),
    stripe: PluginToggleSchema.optional(),
    ecommerce: PluginToggleSchema.optional(),
    storage: PluginToggleSchema.optional(),
    s3: PluginToggleSchema.optional(),
    importExport: PluginToggleSchema.optional(),
    sentry: PluginToggleSchema.optional(),
    mcp: PluginToggleSchema.optional(),

    // Additional plugins
    additional: z.array(z.function()).optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Component & Block Schemas
// ============================================================================

/**
 * Schema for component overrides.
 */
const ComponentOverridesSchema = z
  .object({
    header: z.any().optional(),
    footer: z.any().optional(),
    announcement: z.any().optional(),
    counter: z.any().optional(),
    countdown: z.any().optional(),
    login: z.any().optional(),
    signup: z.any().optional(),
    register: z.any().optional(),
    forgotPassword: z.any().optional(),
    resetPassword: z.any().optional(),
    profile: z.any().optional(),
    account: z.any().optional(),
    faq: z.any().optional(),
    featuredProducts: z.any().optional(),
    productCategories: z.any().optional(),
    singleProductHero: z.any().optional(),
    singleProduct: z.any().optional(),
    singleService: z.any().optional(),
    singlePost: z.any().optional(),
    cart: z.any().optional(),
    servicesGrid: z.any().optional(),
    bookingWizard: z.any().optional(),
    featuredServices: z.any().optional(),
    maintenance: z.any().optional(),
  })
  .passthrough()
  .optional()

/**
 * Schema for block configuration.
 */
const BlockConfigSchema = z.union([
  z.array(z.any()), // Array of blocks
  z.function(), // Transform function
  z
    .object({
      extra: z.array(z.any()).optional(),
      groups: z.record(z.string(), z.string()).optional(),
      defaultGroup: z.string().optional(),
      items: z.any().optional(),
    })
    .passthrough(),
])

// ============================================================================
// Path & URL Schemas
// ============================================================================

/**
 * Schema for navigation paths.
 */
const PathsSchema = z
  .object({
    login: z.string().optional(),
    register: z.string().optional(),
    account: z.string().optional(),
    profile: z.string().optional(),
    checkout: z.string().optional(),
    cart: z.string().optional(),
    forgotPassword: z.string().optional(),
    resetPassword: z.string().optional(),
    orderConfirmation: z.string().optional(),
    afterLogin: z.string().optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Theme & Announcement Schemas
// ============================================================================

/**
 * Schema for theme template colors.
 */
const ThemeColorsSchema = z
  .object({
    primary: z.string().optional(),
    secondary: z.string().optional(),
    accent: z.string().optional(),
    background: z.string().optional(),
    surface: z.string().optional(),
    text: z.string().optional(),
    muted: z.string().optional(),
  })
  .passthrough()

/**
 * Schema for theme template input.
 */
const ThemeTemplateSchema = z
  .object({
    label: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
    colors: ThemeColorsSchema.optional(),
  })
  .passthrough()

/**
 * Schema for theme configuration.
 */
const ThemeConfigSchema = z
  .object({
    templates: z
      .union([z.record(z.string(), ThemeTemplateSchema), z.array(ThemeTemplateSchema)])
      .optional(),
    defaultTemplate: z.string().optional(),
  })
  .passthrough()
  .optional()

/**
 * Schema for announcement configuration.
 */
const AnnouncementSchema = z
  .object({
    enabled: z.boolean().optional(),
    hidden: z.boolean().optional(),
    interval: z.number().positive().optional(),
    component: z.any().optional(),
    counterComponent: z.any().optional(),
    countdownComponent: z.any().optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Rich Text & Editor Schemas
// ============================================================================

/**
 * Schema for rich text editor options.
 */
const RichTextEditorSchema = z
  .object({
    extraBlocks: z.array(z.any()).optional(),
    removeBlocks: z.array(z.string()).optional(),
    extraInlineBlocks: z.array(z.any()).optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Header & Footer Schemas
// ============================================================================

/**
 * Schema for header/footer global options.
 * Accepts a full Payload `GlobalConfig` reference, a customization options object, or `false`.
 */
const GlobalOptionsSchema = z
  .union([
    z.literal(false),
    z
      .object({
        slug: z.string().optional(),
        enabled: z.boolean().optional(),
        hidden: z.boolean().optional(),
        config: z.any().optional(),
        component: z.any().optional(),
        revalidate: z.boolean().optional(),
        extraFields: z.array(z.any()).optional(),
        fields: z.union([z.array(z.any()), z.function()]).optional(),
        hooks: z.object({}).passthrough().optional(),
        access: z.object({}).passthrough().optional(),
        admin: z.object({}).passthrough().optional(),
        overrides: z.object({}).passthrough().optional(),
      })
      .passthrough(),
  ])
  .optional()

// ============================================================================
// Forbidden Usernames Schema
// ============================================================================

/**
 * Schema for forbidden usernames configuration.
 */
const ForbiddenUsernamesSchema = z
  .union([
    z.array(z.string()),
    z.set(z.string()),
    z.function(),
    z.object({
      extra: z.array(z.string()).optional(),
      exclude: z.array(z.string()).optional(),
      replace: z.array(z.string()).optional(),
      message: z.string().optional(),
    }),
  ])
  .optional()

// ============================================================================
// Admin Panel Schema
// ============================================================================

/**
 * Schema for dashboard widget items.
 */
const DashboardWidgetSchema = z
  .object({
    quickActions: z.array(z.any()).optional(),
    filterQuickActions: z.function().optional(),
    quickStats: z.array(z.any()).optional(),
    quickSummary: z.array(z.any()).optional(),
    filterQuickStats: z.function().optional(),
    filterQuickSummary: z.function().optional(),
  })
  .passthrough()
  .optional()

/**
 * Schema for admin panel configuration.
 */
const AdminConfigSchema = z
  .object({
    icons: z.record(z.string(), z.string()).optional(),
    components: z.object({}).passthrough().optional(),
    dashboard: DashboardWidgetSchema,
    user: z.string().optional(),
    hideCollections: HidePredicateSchema.optional(),
    hiddenCollections: HidePredicateSchema.optional(),
    hideBlocks: HidePredicateSchema.optional(),
    hiddenBlocks: HidePredicateSchema.optional(),
    hideGlobals: HidePredicateSchema.optional(),
    hiddenGlobals: HidePredicateSchema.optional(),
    roles: RoleVisibilityMapSchema.optional(),
    hideCollectionsByRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideCollectionsForRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideGlobalsByRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideGlobalsForRole: z.record(z.string(), HidePredicateSchema).optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Sitemap Schema
// ============================================================================

/**
 * Schema for sitemap configuration.
 */
const SitemapSchema = z
  .object({
    siteUrl: z.string().url().optional(),
    additionalRoutes: z.array(z.string()).optional(),
    excludeCollections: z.array(z.string()).optional(),
    cacheTags: z.array(z.string()).optional(),
    defaultPriority: z.number().min(0).max(1).optional(),
    defaultChangefreq: z
      .enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'])
      .optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Localization Schema
// ============================================================================

/**
 * Schema for localization configuration.
 */
const LocalizationSchema = z
  .object({
    enabled: z.boolean().optional(),
    defaultLocale: z.string().optional(),
    locales: z
      .array(z.union([z.string(), z.object({ code: z.string(), label: z.string().optional() })]))
      .optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Security & Rate Limiting Schemas (New P0 features)
// ============================================================================

/**
 * Schema for a single rate limit configuration.
 */
const RateLimitEntrySchema = z
  .object({
    /** Maximum requests allowed per window */
    limit: z.number().positive().optional(),
    /** Time window in milliseconds */
    windowMs: z.number().positive().optional(),
    /** Whether this specific limiter is enabled */
    enabled: z.boolean().optional(),
  })
  .passthrough()

/**
 * Schema for rate limiting configuration.
 */
const RateLimitConfigSchema = z
  .object({
    /** Global enable/disable for all rate limiting */
    enabled: z.boolean().optional(),

    /** Default rate limit settings (applied to all unless overridden) */
    defaults: z
      .object({
        limit: z.number().positive().optional(),
        windowMs: z.number().positive().optional(),
      })
      .optional(),

    /** Named rate limits for specific operations */
    limits: z
      .object({
        /** Authentication operations (login, password reset) - default: 5 per 5 minutes */
        auth: RateLimitEntrySchema.optional(),
        /** Password reset requests - default: 3 per hour */
        passwordReset: RateLimitEntrySchema.optional(),
        /** Payment operations - default: 10 per minute */
        payment: RateLimitEntrySchema.optional(),
        /** Form submissions - default: 20 per minute */
        formSubmission: RateLimitEntrySchema.optional(),
        /** General API requests - default: 100 per minute */
        api: RateLimitEntrySchema.optional(),
        /** Search queries - default: 30 per minute */
        search: RateLimitEntrySchema.optional(),
        /** File uploads - default: 10 per minute */
        upload: RateLimitEntrySchema.optional(),
        /** Email sending - default: 5 per minute */
        email: RateLimitEntrySchema.optional(),
        /** Booking operations (cancel, reschedule) - default: 10 per 5 minutes */
        booking: RateLimitEntrySchema.optional(),
        /** Account deletion - default: 3 per hour */
        accountDeletion: RateLimitEntrySchema.optional(),
      })
      .passthrough()
      .optional(),

    /** Custom key generator function */
    keyGenerator: z.function().optional(),
    /** Skip failed requests from rate limit count */
    skipFailedRequests: z.boolean().optional(),
    /** Skip successful requests from rate limit count */
    skipSuccessfulRequests: z.boolean().optional(),
    /** Callback when rate limit is exceeded */
    onRateLimited: z.function().optional(),
  })
  .passthrough()
  .optional()

/**
 * Schema for security configuration.
 */
const SecurityConfigSchema = z
  .object({
    rateLimit: RateLimitConfigSchema.optional(),
    csrf: z
      .object({
        enabled: z.boolean().optional(),
        cookieName: z.string().optional(),
        headerName: z.string().optional(),
      })
      .passthrough()
      .optional(),
    headers: z
      .object({
        contentSecurityPolicy: z.union([z.boolean(), z.string()]).optional(),
        xssProtection: z.boolean().optional(),
        frameOptions: z.enum(['DENY', 'SAMEORIGIN']).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .optional()

// ============================================================================
// Debug & Logging Schema
// ============================================================================

/**
 * Schema for debug configuration.
 */
const DebugConfigSchema = z
  .union([
    z.boolean(),
    z
      .object({
        enabled: z.boolean().optional(),
        logLevel: z.enum(['verbose', 'debug', 'info', 'warn', 'error']).optional(),
        logOptions: z.boolean().optional(),
        logCollections: z.boolean().optional(),
        logPlugins: z.boolean().optional(),
      })
      .passthrough(),
  ])
  .optional()

// ============================================================================
// Main AsaasPluginOptions Schema
// ============================================================================

/**
 * Complete schema for AsaasPluginOptions validation.
 *
 * This schema validates the plugin configuration at runtime and provides
 * helpful error messages for invalid configurations.
 */
export const AsaasPluginOptionsSchema = z
  .object({
    // Admin Visibility
    hideCollections: HidePredicateSchema.optional(),
    hideCollectionsByRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideCollectionsForRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideCollectionsFor: z.record(z.string(), HidePredicateSchema).optional(),
    hideBlocks: HidePredicateSchema.optional(),
    hideGlobals: HidePredicateSchema.optional(),
    hideGlobalsByRole: z.record(z.string(), HidePredicateSchema).optional(),
    hideGlobalsForRole: z.record(z.string(), HidePredicateSchema).optional(),
    adminVisibility: AdminRoleVisibilityConfigSchema.optional(),

    // License & Billing
    licenseKey: z.string().optional(),
    billingPortalUrl: z.string().url().optional().or(z.literal('')),

    // Role Configuration
    auth: AuthConfigSchema.optional(),
    defaultRegistrationRole: z.string().optional(),
    defaultRole: z.string().optional(),
    roles: RolesSchema.optional(),
    customRoles: z.record(z.string(), z.string()).optional(),
    canAccessAdminRoles: z.array(z.string()).optional(),
    adminRoles: z.array(z.string()).optional(),
    canAccessAdmin: RoleCheckSchema.optional(),

    // Access Control
    collectionAccess: z.record(z.string(), CollectionAccessOverrideSchema).optional(),
    globalAccess: z.record(z.string(), GlobalAccessOverrideSchema).optional(),
    isAdmin: RoleCheckSchema.optional(),
    isEditor: RoleCheckSchema.optional(),
    isMember: RoleCheckSchema.optional(),
    access: AccessConfigSchema,

    // Navigation Paths
    paths: PathsSchema,

    // Icons
    icons: z.record(z.string(), z.string()).optional(),

    // Admin Panel
    admin: AdminConfigSchema,

    // Dashboard Widgets
    dashboard: DashboardWidgetSchema,
    quickActions: z.array(z.any()).optional(),
    filterQuickActions: z.function().optional(),
    quickStats: z.array(z.any()).optional(),
    quickSummary: z.array(z.any()).optional(),
    filterQuickStats: z.function().optional(),
    filterQuickSummary: z.function().optional(),

    // Upload Collections
    uploadCollections: z.array(z.any()).optional(),

    // Collections, Globals, Endpoints
    collections: z.array(z.any()).optional(),
    globals: z.array(z.any()).optional(),
    endpoints: z.array(z.any()).optional(),

    // Page Builder Blocks
    blocks: BlockConfigSchema.optional(),
    pageBlocks: BlockConfigSchema.optional(),
    extraBlocks: z.array(z.any()).optional(),
    blockGroups: z
      .record(z.string(), z.union([z.string(), z.literal(false), z.null(), z.literal('')]))
      .optional(),
    defaultBlockGroup: z.string().optional(),
    defaultGroup: z.string().optional(),
    overrides: z.record(z.string(), z.any()).optional(),
    blockOverrides: z.record(z.string(), z.any()).optional(),

    // Component Overrides
    components: ComponentOverridesSchema,

    // Announcement
    announcement: AnnouncementSchema,

    // Rich Text Editor
    richText: RichTextEditorSchema,
    editor: z.any().optional(),

    // Header & Footer
    header: GlobalOptionsSchema,
    footer: GlobalOptionsSchema,

    // Localization
    localization: LocalizationSchema,

    // Modules
    modules: ModulesSchema,

    // Polymorphic Payable Collections
    payable: z
      .object({
        collections: z
          .record(
            z.string(),
            z
              .object({
                itemType: z.string(),
                titleField: z.string().optional(),
                priceField: z.string().optional(),
                priceUnit: z.enum(['smallest', 'major']).optional(),
                currencyField: z.string().optional(),
                requiresShipping: z.union([z.boolean(), z.function()]).optional(),
                taxable: z.union([z.boolean(), z.function()]).optional(),
                validateAvailability: z.function().optional(),
                resolvePayableItem: z.function().optional(),
                onPaymentSuccess: z.function().optional(),
                onPaymentRefunded: z.function().optional(),
              })
              .passthrough(),
          )
          .optional(),
      })
      .passthrough()
      .optional(),

    // Collection Ordering
    ecommerceCollectionOrder: z.array(z.string()).optional(),

    // Plugins
    plugins: PluginsSchema,

    // Notifications
    notifications: z
      .object({
        sendEmailNotification: z.function().optional(),
        sendEmailForAdmins: z.function().optional(),
      })
      .passthrough()
      .optional(),
    readEmailTemplate: z.function().optional(),

    // Forbidden Usernames
    forbiddenUsernames: ForbiddenUsernamesSchema,
    accounts: z
      .object({
        forbiddenUsernames: ForbiddenUsernamesSchema,
      })
      .passthrough()
      .optional(),

    // Theme
    theme: ThemeConfigSchema,

    // Sitemap
    sitemap: SitemapSchema,

    // Security (P0 additions)
    security: SecurityConfigSchema,

    // Debug
    debug: DebugConfigSchema,

    // Lifecycle Hooks (P1)
    hooks: z
      .object({
        onInit: z.function().optional(),
        beforeConfig: z.function().optional(),
        afterConfig: z.function().optional(),
        onReady: z.function().optional(),
        onError: z.function().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough() // Allow additional undocumented options for flexibility

// ============================================================================
// Validation Functions
// ============================================================================

/**
 * Formats Zod validation errors into a human-readable string.
 */
export function formatZodErrors(error: z.ZodError): string {
  return error.issues
    .map((err: z.ZodIssue) => {
      const path = err.path.length > 0 ? `${err.path.join('.')}: ` : ''
      return `  • ${path}${err.message}`
    })
    .join('\n')
}

/**
 * Formats a single Zod issue into an AsaasConfigurationError context.
 */
function zodIssueToErrorContext(issue: z.ZodIssue): {
  field: string
  message: string
  expected?: string
  received?: unknown
} {
  const field = issue.path.join('.')
  let expected: string | undefined
  let received: unknown

  if (issue.code === 'invalid_type') {
    expected = (issue as any).expected
    received = (issue as any).received
  } else if (issue.code === 'invalid_union') {
    expected = 'one of the valid union types'
  } else if ((issue as any).code === 'invalid_enum_value') {
    expected = `one of: ${(issue as any).options?.join(', ')}`
    received = (issue as any).received
  }

  return { field, message: issue.message, expected, received }
}

/**
 * Result of options validation.
 */
export interface OptionsValidationResult {
  success: boolean
  data?: z.infer<typeof AsaasPluginOptionsSchema>
  errors?: Array<{ field: string; message: string; expected?: string; received?: unknown }>
  error?: AsaasConfigurationError
}

/**
 * Validates AsaasPluginOptions and returns a detailed result.
 *
 * @param options - The plugin options to validate
 * @returns Validation result with parsed data or detailed errors
 *
 * @example
 * ```ts
 * const result = validateAsaasOptions({
 *   licenseKey: 'my-key',
 *   isAdmin: (user) => user?.role === 'admin',
 * })
 *
 * if (!result.success) {
 *   console.error('Configuration errors:', result.errors)
 * }
 * ```
 */
export function validateAsaasOptions(options: unknown): OptionsValidationResult {
  const result = AsaasPluginOptionsSchema.safeParse(options)

  if (result.success) {
    return { success: true, data: result.data }
  }

  const errors = result.error.issues.map(zodIssueToErrorContext)
  const errorMessage = `Invalid asaasPlugin configuration:\n${formatZodErrors(result.error)}`

  return {
    success: false,
    errors,
    error: new AsaasConfigurationError(errorMessage, {
      metadata: { errors },
    }),
  }
}

/**
 * Validates AsaasPluginOptions and throws on failure.
 *
 * @param options - The plugin options to validate
 * @throws AsaasConfigurationError if validation fails
 * @returns The validated options (same as input, now type-checked)
 *
 * @example
 * ```ts
 * // In asaasPlugin entry point:
 * const validatedOptions = assertValidAsaasOptions(options)
 * ```
 */
export function assertValidAsaasOptions(
  options: unknown,
): z.infer<typeof AsaasPluginOptionsSchema> {
  const result = validateAsaasOptions(options)

  if (!result.success) {
    throw result.error
  }

  return result.data!
}

/**
 * Validates a specific option path and provides a helpful error message.
 *
 * @param options - The full options object
 * @param path - Dot-notation path to the option (e.g., 'modules.payments')
 * @param expectedType - Human-readable expected type description
 */
export function validateOption(value: unknown, path: string, expectedType: string): void {
  if (value === undefined) return // Optional values are OK

  const type = typeof value
  const isFunction = type === 'function'
  const isObject = type === 'object' && value !== null && !Array.isArray(value)
  const isArray = Array.isArray(value)

  // Quick type checks for common expectations
  if (expectedType === 'function' && !isFunction) {
    throw AsaasConfigurationError.typeMismatch(path, 'function', value)
  }
  if (expectedType === 'boolean' && type !== 'boolean') {
    throw AsaasConfigurationError.typeMismatch(path, 'boolean', value)
  }
  if (expectedType === 'string' && type !== 'string') {
    throw AsaasConfigurationError.typeMismatch(path, 'string', value)
  }
  if (expectedType === 'number' && type !== 'number') {
    throw AsaasConfigurationError.typeMismatch(path, 'number', value)
  }
  if (expectedType === 'array' && !isArray) {
    throw AsaasConfigurationError.typeMismatch(path, 'array', value)
  }
  if (expectedType === 'object' && !isObject) {
    throw AsaasConfigurationError.typeMismatch(path, 'object', value)
  }
}

/**
 * Creates a lazy validator that only validates when accessed.
 * Useful for development mode where you want validation but don't want
 * to slow down production.
 */
export function createLazyValidator(options: unknown): {
  validate: () => OptionsValidationResult
  assertValid: () => z.infer<typeof AsaasPluginOptionsSchema>
} {
  let cachedResult: OptionsValidationResult | null = null

  return {
    validate: () => {
      if (!cachedResult) {
        cachedResult = validateAsaasOptions(options)
      }
      return cachedResult
    },
    assertValid: () => {
      if (!cachedResult) {
        cachedResult = validateAsaasOptions(options)
      }
      if (!cachedResult.success) {
        throw cachedResult.error
      }
      return cachedResult.data!
    },
  }
}

// Export schema types for consumers
export type AsaasPluginOptionsInput = z.input<typeof AsaasPluginOptionsSchema>
export type AsaasPluginOptionsOutput = z.output<typeof AsaasPluginOptionsSchema>
