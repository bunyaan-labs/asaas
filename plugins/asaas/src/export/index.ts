/// <reference path="../declarations.d.ts" />

/**
 * @bunyaan/asaas — The Unified Asaas Platform Plugin
 *
 * @packageDocumentation
 *
 * This module provides the main entry point and all public exports for the
 * Asaas platform plugin for Payload CMS. It includes:
 *
 * ## Core Plugin
 * - {@link asaasPlugin} — Main plugin factory function
 * - {@link AsaasPluginOptions} — Configuration options interface
 *
 * ## Security (P0)
 * - **Error Classes**: {@link AsaasError}, {@link AsaasConfigurationError}, {@link AsaasRateLimitError}, etc.
 * - **Validation**: {@link validateAsaasOptions}, {@link assertValidAsaasOptions}
 * - **Rate Limiting**: {@link RateLimiters}, {@link rateLimitAction}, {@link createRateLimiter}
 * - **License Enforcement**: {@link requireProFeature}, {@link withQuotaEnforcement}
 *
 * ## Security (P2)
 * - **CSRF Protection**: {@link csrfProtectedAction}, {@link requireCsrfToken}, {@link generateCsrfToken}
 *
 * ## Developer Experience (P2)
 * - **Debug Mode**: {@link configureDebug}, {@link createLogger}, {@link isDebugEnabled}
 * - **Plugin Composition**: {@link createOptionsBuilder}, {@link composePlugins}, {@link extendCollection}
 *
 * ## Developer Experience (P1)
 * - **Lifecycle Hooks**: {@link LifecycleHooks}, {@link composeHooks}, {@link envHook}
 * - **Action Results**: {@link ActionResult}, {@link success}, {@link failure}, {@link tryCatch}
 * - **Sanitization**: {@link sanitizeHtml}, {@link sanitizeString}, {@link sanitizeObject}
 *
 * ## Sub-Systems
 * - **Payments**: Stripe, PayPal, Mollie integration
 * - **Analytics**: Page views, geo tracking
 * - **Reservations**: Booking and scheduling
 * - **Content**: Pages, posts, media management
 * - **Theme**: Dynamic theming with CSS variables
 *
 * @example Quick Start
 * ```ts
 * import { buildConfig } from 'payload'
 * import { asaasPlugin } from '@bunyaan/asaas'
 *
 * export default buildConfig({
 *   plugins: [
 *     asaasPlugin({
 *       licenseKey: process.env.BUNYAAN_LICENSE_KEY,
 *       modules: {
 *         payments: { stripe: true },
 *         analytics: true,
 *       },
 *     }),
 *   ],
 * })
 * ```
 *
 * @see {@link https://docs.bunyaan.dev/asaas} — Full Documentation
 * @see {@link https://github.com/bunyaan-labs/asaas} — GitHub Repository
 *
 * @module @bunyaan/asaas
 */

import type { Config, Plugin, CollectionConfig, GlobalConfig, Endpoint, Block } from 'payload'
import type {
  BlockConfigOptions,
  CreateBlockOptions,
  ResolvePageBlocksOptions,
  BlockGroup,
} from './blocksRegistry'
import { LicenseManager } from '../licensing/LicenseManager'
import {
  ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
  type AdminDateDisplayOptionConfig,
} from '../core/utils/adminDateDisplay'
import { createAsaasDateDisplayResolver } from '../core/services/resolveAdminDateDisplay.service'
import {
  resolveForbiddenUsernames,
  setActiveForbiddenUsernames,
  type ForbiddenUsernamesOption,
} from '../accounts/utils/forbiddenUsernames'
import { asaasPaymentsPlugin, type PaymentsPluginOptions } from '../payments'
import type { AsaasPayableOptions } from '../payments/types/payable'
import { buildCurrencyTriadForceSelect } from '../payments/fields/payableFields'
import {
  registerThemeTemplates,
  registerLocaleFonts,
  type ThemeTemplateInput,
  type LocaleFontInput,
} from '../theme'
import { asaasAnalyticsPlugin, type AnalyticsPluginOptions } from '../analytics'
import {
  Roles,
  BASE_ROLES,
  type BaseRole,
  type RoleOption,
  type RoleOperation,
  type GlobalRoleOperation,
  type RoleCollectionPermission,
  type RoleGlobalPermission,
  type RoleInheritance,
  type RoleDefinition,
  type ResolvedRoleDefinition,
  type AuthRolesOption,
  type AsaasAuthConfig,
  extendRoles,
  registerRoles,
  registerRoleDefinitions,
  defineRole,
  defineAuthConfig,
  getRoles,
  getRegisteredRoles,
  getRoleDefinition,
  getRoleDefinitions,
  isRegisteredRole,
  getDefaultRegistrationRole,
  setDefaultRegistrationRole,
  getRoleOptions,
  resetRoles,
  hasRole,
  hasAnyRole,
  hasAllRoles,
  isUserInRole,
  allowRoles,
  allowRoleAccess,
  humanizeRoleLabel,
  canAccessAdmin,
  configureRoleChecks,
  getRoleChecks,
  getAdminAccessRoles,
  canRoleAccessAdmin,
  isAuthenticatedUser,
  type AsaasRoleCheck,
  type AsaasRoleUser,
  type ResolvedRoleChecks,
  type ConfigureRoleChecksOptions,
  applyAccessOverrides,
  applyRolePermissions,
  type CollectionAccessOverride,
  type GlobalAccessOverride,
  type AccessOverridesConfig,
} from '../auth'
import { syncRegisterBlockRoleOptions } from '../accounts/blocks/register/config'
import { validateRegisterBlockRoleAssignmentsHook } from '../auth/services/registrationRole.service'
import { registerCustomIcons } from '../admin/icons/iconRegistry'
import {
  registerQuickAction,
  registerQuickActions,
  getRegisteredQuickActions,
  resetQuickActions,
  registerQuickStat,
  registerQuickStats,
  getRegisteredQuickStats,
  resetQuickStats,
  resolveLocalizedLabel,
  type QuickActionItem,
  type QuickStatItem,
  type QuickStatDetail,
  type DashboardWidgetCustomizations,
} from '../admin/widgets/widgetRegistry'
import {
  relationalMediaPreviewField,
  type RelationalMediaPreviewFieldOptions,
} from './fields/relationalMediaPreview.field'
import { RelationalMediaPreview } from '../admin/components/RelationalMediaPreview'
import { RelationalMediaPreviewClient } from '../admin/components/RelationalMediaPreview.client'
import { asaasCollections, getAsaasCollections } from '../payload-config/asaas-collections'
import {
  orderEcommerceCollections,
  DEFAULT_ECOMMERCE_COLLECTION_ORDER,
} from '../ecommerce/collectionOrder'
import { asaasGlobals, getAsaasGlobals } from '../payload-config/asaas-globals'
import {
  isGlobalConfig,
  type HeaderGlobalOptions,
  type HeaderGlobalOption,
} from '../content/globals/header/config'
import { applyAsaasUploadDefaults } from '../core/utils/uploadLimits.mjs'
import type { FooterGlobalOptions, FooterGlobalOption } from '../content/globals/footer/config'
import { asaasApiEndpoints } from '../payload-config/asaas-api-endpoints'
import {
  asaasAdminComponents,
  asaasAdminDashboard,
  type AdminComponents,
  type AdminDashboard,
} from '../payload-config/admin-config'
import {
  getPayloadI18n,
  getPayloadLocalization,
  mergePayloadI18n,
  mergePayloadLocalization,
  type CustomLocalizationOptions,
} from '../payload-config/localization.config'
import {
  defaultLexical,
  buildLexicalEditor,
  type RichTextEditorOptions,
} from '../payload-config/plugins/defaultLexical'
import {
  registerBlockComponent,
  registerBlockComponents,
  type AsaasComponentOverrides,
  type BlockOverride,
} from './blocksRegistry'
import {
  getPayloadOfficialPlugins,
  type PayloadOfficialPluginOverrides,
  type EcommercePluginOptions,
} from '../payload-config/plugins/payloadOfficial'
import { getOtherPlugins, type OtherPluginsOverrides } from '../payload-config/plugins/others'
import { getServerSideURL } from '../core/utils/getURL'
import { resolvePayloadCookiePrefix } from '../auth/cookiePrefix'
import {
  collectionActivityPlugin,
  createCollectionActivityPlugin,
  type CollectionActivityPluginOptions,
} from '../payload-config/plugins/collectionActivityPlugin'
import { createReservePlugin, type ReservePluginConfig } from '../reservations/reservePlugin'
import type {
  CategorizationPluginOptions,
  FrontendEditorPluginOptions,
  GamificationPluginOptions,
  MarketingPluginOptions,
  RealtimePluginOptions,
  SocialPluginConfig,
} from './plugins'
import type { MultisitesPluginOptions } from '@bunyaan/payload-multisites'
import type { LiveKitPluginOptions } from '@bunyaan/payload-livekit'
import { deepMerge } from '../core/utils/deepMerge'
import {
  assertValidAsaasOptions,
  validateAsaasOptions,
  formatZodErrors,
  type OptionsValidationResult,
} from '../core/validation/optionsSchema'
import {
  AsaasError,
  AsaasConfigurationError,
  AsaasAuthorizationError,
  AsaasValidationError,
  AsaasPaymentError,
  AsaasLicenseError,
  AsaasRateLimitError,
  AsaasErrorCodes,
  getErrorMessage,
  withAsaasErrorHandling,
  isAsaasErrorOfType,
  type AsaasErrorCode,
  type AsaasErrorContext,
} from '../core/errors'
import { configureRateLimiter } from '../core/middleware'
import {
  configureDebug,
  coreLogger,
  configLogger,
  lifecycleLogger,
  logConfigSummary,
  logInitializationTiming,
} from '../core/debug'
import {
  LifecycleManager,
  getLifecycleManager,
  type LifecycleHooks,
  type LifecycleContext,
} from '../core/lifecycle'
import {
  createAsaasUploadCollection,
  type CreateAsaasUploadCollectionOptions,
} from '../core/media/createAsaasUploadCollection'
import { withMediaRootStaticDir } from '../core/media/mediaRootFolder'
import { withUniqueUploadFilename } from '../core/hooks/ensureUniqueUploadFilename'
import { withMediaPreview } from '../admin/components/media-preview'
import {
  sendEmailForAdmins,
  sendEmailNotification,
  readEmailTemplate,
} from '@bunyaan/payload-realtime'
import type { MarketingNotifications, ReadEmailTemplate } from '@bunyaan/payload-marketing'
import type { AIPluginOptions } from '@bunyaan/payload-ai'
import {
  MODULE_VISIBILITY_MAPPINGS,
  createHideChecker,
  applyAdminVisibilityToCollections,
  applyAdminVisibilityToGlobals,
  applyAdminVisibilityToDashboard,
  extractRoleVisibilityConfig,
  normalizeRoleVisibilityConfig,
  createRoleVisibilityEvaluator,
  type HidePredicate,
  type RoleAdminVisibilityOptions,
  type RoleVisibilityMap,
  type AdminRoleVisibilityConfig,
  type RoleVisibilityEvaluator,
} from './adminVisibility'
import type { AsaasSitemapOptions } from './sitemap'
import { ecommerceAITools } from '../ecommerce/ai/tools'
import { contentAITools } from '../content/ai/tools'
import { reservationsAITools } from '../reservations/ai/tools'
import { analyticsAITools } from '../analytics/ai/tools'

/**
 * Configuration options for the Asaas Platform Plugin.
 *
 * This interface defines all available configuration options for customizing
 * the Asaas platform behavior. Options are grouped by category:
 *
 * ## Admin Visibility
 * - `hideCollections`, `hideCollectionsByRole`, `hideGlobals`, `hideGlobalsByRole`
 * - `adminVisibility` for granular role-based access control
 *
 * ## Authentication & Roles
 * - `roles`, `customRoles` for extending the built-in role system
 * - `isAdmin`, `isEditor`, `isMember` for custom role predicates
 * - `canAccessAdminRoles` for admin panel access control
 *
 * ## Access Control
 * - `collectionAccess`, `globalAccess` for granular permission overrides
 * - `access` object for consolidated access configuration
 *
 * ## Modules & Plugins
 * - `modules` for enabling/configuring built-in modules (payments, analytics, etc.)
 * - `plugins` for enabling/configuring bundled Payload plugins
 *
 * ## Security (P0)
 * - `security.rateLimit` for rate limiting configuration
 * - `security.csrf` for CSRF protection (coming soon)
 *
 * ## Developer Experience (P1)
 * - `hooks` for lifecycle event handlers
 * - `debug` for detailed logging
 *
 * @example Minimal configuration
 * ```ts
 * const options: AsaasPluginOptions = {
 *   licenseKey: 'your-license-key',
 * }
 * ```
 *
 * @example Full configuration
 * ```ts
 * const options: AsaasPluginOptions = {
 *   licenseKey: process.env.BUNYAAN_LICENSE_KEY,
 *   roles: { doctor: 'Doctor', nurse: 'Nurse' },
 *   canAccessAdminRoles: ['admin', 'editor', 'doctor'],
 *   modules: {
 *     payments: { stripe: true, paypal: true },
 *     analytics: { trackPageViews: true },
 *     reservations: true,
 *   },
 *   security: {
 *     rateLimit: {
 *       limits: {
 *         auth: { limit: 5, windowMs: 300000 },
 *       },
 *     },
 *   },
 *   hooks: {
 *     onReady: async (ctx) => console.log('Ready!'),
 *   },
 * }
 * ```
 */
export interface AsaasPluginOptions {
  /**
   * Primary ISO 4217 currency code for the platform (e.g. 'GBP', 'SAR', 'EUR', 'USD').
   * Used at startup for ecommerce schema defaults and currency triad field ordering.
   * Can also be configured via the `ASAAS_DEFAULT_CURRENCY` environment variable or dynamically
   * in the admin panel via `WebsiteSettings.defaultCurrency`.
   */
  defaultCurrency?: string

  /**
   * Default date locale and display format settings for the Payload Admin panel.
   * Passed through plugin options to decoupled companion plugins (AI, Realtime, Multisites).
   * Individual admins can override this per-account under Admin Account Settings (`/admin/account`).
   */
  adminDateDisplay?: AdminDateDisplayOptionConfig

  /**
   * Hide specific collections from the admin panel navigation and dashboard.
   * Can be an array of slugs, a boolean mapping, or a predicate function.
   * Example: hideCollections: ['faqs', 'announcements']
   */
  hideCollections?: HidePredicate

  /**
   * Hide specific collections from the admin panel for specific roles.
   * Keys can be 'admin', 'editor', or any custom role created by the developer.
   *
   * Example:
   * ```ts
   * hideCollectionsByRole: {
   *   admin: ['social-shares'],
   *   editor: ['users', 'orders', 'shipping-zones'],
   *   support_agent: ['products', 'pages'],
   * }
   * ```
   */
  hideCollectionsByRole?: Record<string, HidePredicate>
  hideCollectionsForRole?: Record<string, HidePredicate>
  hideCollectionsFor?: Record<string, HidePredicate>

  /**
   * Hide/exclude specific blocks from the page builder block picker (e.g. on Pages).
   * Can be an array of slugs, a boolean mapping, or a predicate function.
   * Example: hideBlocks: ['adsenseBlock', 'heroVideo']
   */
  hideBlocks?: HidePredicate

  /**
   * Hide specific globals from the admin panel navigation.
   * Example: hideGlobals: ['payment-settings', 'analytics']
   */
  hideGlobals?: HidePredicate

  /**
   * Hide specific globals from the admin panel for specific roles.
   *
   * Example:
   * ```ts
   * hideGlobalsByRole: {
   *   editor: ['payment-settings', 'analytics'],
   * }
   * ```
   */
  hideGlobalsByRole?: Record<string, HidePredicate>
  hideGlobalsForRole?: Record<string, HidePredicate>

  /**
   * Granular role-based admin visibility configuration.
   * Allows specifying hideCollections, showCollections (allowlist), hideGlobals, showGlobals per role.
   *
   * Example:
   * ```ts
   * adminVisibility: {
   *   roles: {
   *     admin: { hideCollections: ['social-shares'] },
   *     editor: {
   *       hideCollections: ['users', 'orders'],
   *       hideGlobals: ['payment-settings'],
   *     },
   *     support: {
   *       showCollections: ['tickets', 'faqs'],
   *     },
   *   },
   * }
   * ```
   */
  adminVisibility?: AdminRoleVisibilityConfig

  /**
   * Bunyaan License Key (can also be provided via BUNYAAN_LICENSE_KEY env)
   */
  licenseKey?: string

  /**
   * Bunyaan Cloud Billing Portal URL override
   */
  billingPortalUrl?: string

  /**
   * Role Evaluation & Extension Settings
   *
   * Asaas provides three core base user roles:
   * 1. Admin ('admin'): Full administrative privileges (admin panel, settings, payments, users, critical deletions).
   * 2. Editor ('editor'): Content management privileges (admin panel access for posts, pages, media, FAQs).
   * 3. Member ('member'): Regular frontend customer / subscriber / authenticated user. Member users are NOT allowed to access the admin panel.
   *
   * Developers can extend Asaas roles and build directly on top of them (e.g. Doctor, Nurse, Manager, Support)
   * rather than creating disconnected roles. Extended roles automatically populate the Users collection select field.
   */
  /**
   * Unified Authentication & Extensible RBAC Configuration.
   *
   * Allows developers to:
   * - Add frontend-only roles (inherits `'member'` by default, no Admin Panel login)
   * - Add Admin Panel roles (`adminAccess: true`, per-collection/global permissions)
   * - Edit built-in Asaas roles (`admin`, `editor`, `moderator`, `member`)
   * - Set `defaultRegistrationRole`
   */
  auth?: AsaasAuthConfig

  /**
   * Default role assigned to newly registered users when no Register block override applies.
   * Shorthand for `auth.defaultRegistrationRole`.
   */
  defaultRegistrationRole?: string

  /**
   * Alias for `defaultRegistrationRole`.
   */
  defaultRole?: string

  roles?: AuthRolesOption
  customRoles?: Record<string, string>

  /**
   * List of role values permitted to access the Payload admin panel.
   * Defaults to `['admin', 'editor']`.
   * Adding roles here (e.g. `['admin', 'editor', 'manager', 'doctor']`) grants admin panel access.
   */
  canAccessAdminRoles?: string[]
  adminRoles?: string[]

  /**
   * Custom predicate to evaluate whether a user may access the Payload admin panel.
   */
  canAccessAdmin?: AsaasRoleCheck

  /**
   * Granular access control overrides for Asaas collections and underlying plugin collections.
   * Allows editing, extending, or replacing access control rules for ANY collection (e.g. 'users', 'posts', 'orders', 'categories', 'reservations').
   *
   * Example:
   * ```ts
   * collectionAccess: {
   *   posts: { delete: allowRoles(['admin', 'editor']) },
   *   reservations: { read: allowRoles(['admin', 'doctor']) },
   * }
   * ```
   */
  collectionAccess?: Record<string, CollectionAccessOverride>

  /**
   * Granular access control overrides for Asaas globals and underlying plugin globals.
   */
  globalAccess?: Record<string, GlobalAccessOverride>

  /**
   * Optional custom predicate to evaluate whether a user has administrative privileges.
   * If omitted, Asaas's built-in `isAdmin` check is used (evaluates `user.role === 'admin'`).
   * Developers can provide this to override or extend the Asaas administrative access rule.
   *
   * @default defaultIsAdmin (evaluates user.role === 'admin')
   */
  isAdmin?: AsaasRoleCheck

  /**
   * Optional custom predicate to evaluate whether a user has editor privileges.
   * If omitted, Asaas's built-in `isEditor` check is used (evaluates `user.role === 'editor'` or `isAdmin(user)`).
   * Developers can provide this to override or extend the Asaas editorial access rule.
   *
   * @default defaultIsEditor (evaluates user.role === 'editor' or role === 'admin')
   */
  isEditor?: AsaasRoleCheck

  /**
   * Optional custom predicate to evaluate whether a user has member privileges.
   * If omitted, Asaas's built-in `isMember` check is used (evaluates `user.role === 'member'` or any authenticated non-admin/editor user).
   * Developers can provide this to override or extend the Asaas member access rule.
   *
   * @default defaultIsMember (evaluates user.role === 'member' or non-admin/editor authenticated user)
   */
  isMember?: AsaasRoleCheck
  access?: {
    isAdmin?: AsaasRoleCheck
    isEditor?: AsaasRoleCheck
    isMember?: AsaasRoleCheck
    isAuthenticated?: (user: AsaasRoleUser | null | undefined) => boolean
    canAccessAdmin?: AsaasRoleCheck
    canAccessAdminRoles?: string[]
    adminRoles?: string[]
    collections?: Record<string, CollectionAccessOverride>
    globals?: Record<string, GlobalAccessOverride>
  }

  /**
   * Navigation & Auth Page Paths
   */
  paths?: {
    login?: string
    register?: string
    account?: string
    profile?: string
    checkout?: string
    cart?: string
    forgotPassword?: string
    resetPassword?: string
    orderConfirmation?: string
    afterLogin?: string
  }

  /**
   * Custom collection & global icons for Admin panel sidebar and dashboard cards.
   * Maps collection or global slug to an SVG string or URL.
   * e.g. { projects: '<svg ...>...</svg>' }
   */
  icons?: Record<string, string>

  /**
   * Admin Panel Customization & Dynamic Icons
   */
  admin?: {
    icons?: Record<string, string>
    components?: Partial<AdminComponents>
    dashboard?: Partial<AdminDashboard> & DashboardWidgetCustomizations
    user?: string
    hideCollections?: HidePredicate
    hiddenCollections?: HidePredicate
    hideBlocks?: HidePredicate
    hiddenBlocks?: HidePredicate
    hideGlobals?: HidePredicate
    hiddenGlobals?: HidePredicate
    roles?: RoleVisibilityMap
    hideCollectionsByRole?: Record<string, HidePredicate>
    hideCollectionsForRole?: Record<string, HidePredicate>
    hideGlobalsByRole?: Record<string, HidePredicate>
    hideGlobalsForRole?: Record<string, HidePredicate>
    [key: string]: any
  }

  /**
   * Dashboard widgets customization and registry options.
   * Allows developers to register custom Quick Action buttons/tiles and Quick Summary / Stats cards,
   * as well as custom filter predicates to control what appears on the Payload CMS admin dashboard.
   */
  dashboard?: DashboardWidgetCustomizations
  quickActions?: QuickActionItem[]
  filterQuickActions?: (action: QuickActionItem) => boolean
  quickStats?: QuickStatItem[]
  quickSummary?: QuickStatItem[]
  filterQuickStats?: (stat: QuickStatItem) => boolean
  filterQuickSummary?: (stat: QuickStatItem) => boolean

  /**
   * Custom Upload Collections to create & register with Asaas standard settings
   */
  uploadCollections?: (CollectionConfig | CreateAsaasUploadCollectionOptions)[]

  /**
   * Additional or Overriding Collections, Globals, Endpoints & Page Blocks
   */
  collections?: CollectionConfig[]
  globals?: GlobalConfig[]
  endpoints?: Omit<Endpoint, 'root'>[]

  /**
   * Granular overrides for built-in Asaas collections.
   *
   * Allows modifying any built-in collection (users, pages, posts, products, orders, etc.)
   * without replacing them entirely. Supports partial merging or transformer functions.
   *
   * **Partial Merge:** Pass a partial CollectionConfig to merge with the default.
   * Fields with matching names are merged; new fields are appended.
   *
   * **Transformer Function:** Pass a function `(defaultConfig) => CollectionConfig`
   * for full control over the final configuration.
   *
   * @example
   * ```ts
   * collectionOverrides: {
   *   // Partial merge - add fields and customize admin
   *   users: {
   *     fields: [
   *       { name: 'department', type: 'text' },
   *       { name: 'employeeId', type: 'text', required: true },
   *     ],
   *     admin: { defaultColumns: ['email', 'role', 'department'] },
   *   },
   *
   *   // Transformer function - full control
   *   products: (config) => ({
   *     ...config,
   *     hooks: {
   *       ...config.hooks,
   *       beforeChange: [myHook, ...(config.hooks?.beforeChange || [])],
   *     },
   *   }),
   *
   *   // Modify access control
   *   orders: {
   *     access: {
   *       delete: ({ req }) => req.user?.role === 'admin',
   *     },
   *   },
   * }
   * ```
   */
  collectionOverrides?: import('../core/overrides').CollectionOverridesMap

  /**
   * Granular overrides for built-in Asaas globals.
   *
   * Allows modifying any built-in global (header, footer, payment-settings, theme-settings, etc.)
   * without replacing them entirely. Supports partial merging or transformer functions.
   *
   * @example
   * ```ts
   * globalOverrides: {
   *   // Add custom fields to payment settings
   *   'payment-settings': {
   *     fields: [
   *       { name: 'customGatewayApiKey', type: 'text', admin: { condition: () => false } },
   *     ],
   *   },
   *
   *   // Transformer function for header
   *   header: (config) => ({
   *     ...config,
   *     access: { read: () => true },
   *   }),
   *
   *   // Modify theme settings
   *   'theme-settings': {
   *     admin: { group: 'Appearance' },
   *   },
   * }
   * ```
   */
  globalOverrides?: import('../core/overrides').GlobalOverridesMap

  /**
   * Field-level overrides for specific fields across collections and globals.
   *
   * Format: `"collectionSlug.fieldName"` or `"globalSlug.fieldName"`
   *
   * Useful when you only need to modify a single field without touching the rest
   * of the collection/global configuration.
   *
   * @example
   * ```ts
   * fieldOverrides: {
   *   // Make role field default to 'member'
   *   'users.role': { defaultValue: 'member' },
   *
   *   // Add validation to product price
   *   'products.price': (field) => ({
   *     ...field,
   *     min: 0,
   *     hooks: {
   *       beforeValidate: [validatePositivePrice],
   *     },
   *   }),
   *
   *   // Make header logo required
   *   'header.logo': { required: true },
   * }
   * ```
   */
  fieldOverrides?: import('../core/overrides').FieldOverridesMap

  /**
   * Page Builder Blocks Configuration
   *
   * Customize, extend, and group blocks available in the `pages` collection layout.
   * Supports:
   * - Array of blocks: replaces or defines the full block list
   * - Transform callback: `(defaultBlocks) => Block[]`
   * - BlockConfigOptions: `{ extra?: Block[], groups?: Record<string, string>, defaultGroup?: string, items?: ... }`
   */
  blocks?: Block[] | ((defaultBlocks: Block[]) => Block[]) | BlockConfigOptions
  pageBlocks?: Block[] | ((defaultBlocks: Block[]) => Block[]) | BlockConfigOptions

  /**
   * Convenience shorthand to append new custom blocks to the page builder block list.
   */
  extraBlocks?: Block[]

  /**
   * Convenience shorthand mapping of block slugs to admin group category names.
   * Example: `{ myPromo: 'Marketing', faq: 'Help & Support' }`
   */
  blockGroups?: Record<string, BlockGroup | false | null | ''>

  /**
   * Fallback admin group name for custom blocks without an explicit group assigned.
   * @default 'Custom'
   */
  defaultBlockGroup?: BlockGroup
  defaultGroup?: BlockGroup

  /**
   * Granular overrides or replacements for specific page builder blocks by slug.
   * Allows replacing a built-in block with a custom Block definition,
   * merging partial properties (admin, labels, imageURL, fields),
   * or transforming via a callback function: `(defaultBlock) => Block`.
   *
   * Example:
   * ```ts
   * overrides: {
   *   faq: customFaqBlock,
   *   login: { labels: { singular: 'Sign In', plural: 'Sign In' } },
   * }
   * ```
   */
  overrides?: Record<string, BlockOverride>
  blockOverrides?: Record<string, BlockOverride>

  /**
   * Custom frontend React components to replace built-in blocks and layout elements.
   * Developers can easily provide their own branded UI components for:
   * - `header`
   * - `footer`
   * - `announcement`
   * - `counter` / `countdown`
   * - `login`
   * - `signup` / `register`
   * - `forgotPassword` / `forgot-password`
   * - `resetPassword` / `reset-password`
   * - `profile`
   * - `account`
   * - `faq`
   * - `featuredProducts`
   * - `productCategories`
   * - `singleProductHero`
   * - `cart`
   * - `servicesGrid` / `services-grid`
   * - `bookingWizard` / `booking-wizard`
   * - `featuredServices` / `featured-service`
   * - `maintenance`
   *
   * Once registered here, `<RenderBlocks>` and `<AsaasPage>` automatically render
   * these custom components whenever that block is encountered.
   */
  components?: AsaasComponentOverrides

  /**
   * Announcement feature configuration and custom component overrides.
   * Allows providing a custom announcement bar component, custom countdown counter,
   * adjusting rotation interval, or toggling display.
   */
  announcement?: {
    enabled?: boolean
    hidden?: boolean
    interval?: number
    component?: React.ComponentType<any>
    counterComponent?: React.ComponentType<any>
    countdownComponent?: React.ComponentType<any>
  }

  /**
   * Rich Text Editor (Lexical) extension and customization.
   * Allows adding custom blocks (`extraBlocks`), removing built-in blocks (`removeBlocks`),
   * configuring inline blocks, or completely transforming available rich text blocks.
   *
   * Built-in default rich text blocks:
   * `callout`, `rowImageText`, `strippedTable`, `youtubeVideo`, `banner`, `code`
   * Inline blocks: `extraDetails`
   */
  richText?: RichTextEditorOptions
  editor?: RichTextEditorOptions | any

  /**
   * Header global configuration — pass a reference to your own Payload `GlobalConfig`
   * (e.g. `header: CustomHeaderConfig`), an options object (`{ config, component, extraFields, fields, ... }`),
   * or `false` to disable/hide the built-in Header global.
   */
  header?: HeaderGlobalOption

  /**
   * Footer global configuration — pass a reference to your own Payload `GlobalConfig`
   * (e.g. `footer: CustomFooterConfig`), an options object (`{ config, component, extraFields, fields, ... }`),
   * or `false` to disable/hide the built-in Footer global.
   */
  footer?: FooterGlobalOption

  /**
   * Localization overrides
   */
  localization?: CustomLocalizationOptions & {
    enabled?: boolean
  }

  /**
   * Theme configuration, custom templates, and locale font settings.
   */
  theme?: {
    templates?: Record<string, ThemeTemplateInput> | ThemeTemplateInput[]
    defaultTemplate?: string
    fonts?: Record<string, LocaleFontInput>
  }

  /**
   * Subsystem modules (Payments, Analytics, Reservations, eCommerce, etc.)
   *
   * Each module can be:
   * - `true` — Enable with defaults
   * - `false` — Disable entirely
   * - `ModuleOptions` object — Enable with granular configuration
   *
   * @example
   * ```ts
   * modules: {
   *   payments: { stripe: true, paypal: false },
   *   analytics: true,
   *   reservations: false,
   *   ecommerce: true,
   *   content: {
   *     collections: { posts: true, faqs: false },
   *     blocks: { heroCarousel: true, heroVideo: false },
   *   },
   *   theme: {
   *     templates: { corporate: { label: 'Corporate', colors: { primary: '#0066cc' } } },
   *     darkMode: true,
   *   },
   * }
   * ```
   */
  modules?: {
    payments?: boolean | PaymentsPluginOptions
    /**
     * Analytics module configuration.
     *
     * Controls page views, live visitors, geo tracking, and analytics endpoints.
     *
     * @example
     * ```ts
     * analytics: {
     *   features: {
     *     pageViews: true,
     *     liveVisitors: false,     // Disable real-time tracking
     *     geoTracking: false,      // Disable country tracking
     *   },
     *   collections: {
     *     pageViews: true,
     *     liveVisitors: false,
     *   },
     * }
     * ```
     */
    analytics?: boolean | AnalyticsPluginOptions | import('../core/features').AnalyticsModuleOptions
    /**
     * Reservations/Booking module configuration.
     *
     * Controls services, providers, bookings, and scheduling features.
     *
     * @example
     * ```ts
     * reservations: {
     *   features: {
     *     services: true,
     *     providers: true,
     *     bookings: true,
     *     reminders: false,    // Disable email/SMS reminders
     *     deposits: false,     // Disable deposit collection
     *   },
     * }
     * ```
     */
    reservations?:
      | boolean
      | ReservePluginConfig
      | import('../core/features').ReservationsModuleOptions
    /**
     * eCommerce module configuration.
     *
     * Controls products, orders, cart, checkout, and ecommerce admin features.
     *
     * @example
     * ```ts
     * ecommerce: {
     *   features: {
     *     products: true,
     *     orders: true,
     *     reviews: false,      // Disable product reviews
     *     wishlist: false,     // Disable wishlist
     *   },
     *   admin: {
     *     bulkEditor: false,   // Disable bulk product editor
     *     productImport: false, // Disable CSV import
     *   },
     * }
     * ```
     */
    ecommerce?:
      | boolean
      | Partial<EcommercePluginOptions>
      | import('../core/features').EcommerceModuleOptions
      | ((defaults: EcommercePluginOptions) => EcommercePluginOptions)
    /**
     * Custom ordering for eCommerce collections in the admin sidebar navigation and dashboard.
     * Defaults to: `['products', 'orders', 'carts', 'variant-types', 'shipping-zones']`.
     */
    ecommerceCollectionOrder?: string[]
    /**
     * Accounts/Authentication module configuration.
     *
     * Controls registration, social login, passkeys, and account features.
     *
     * @example
     * ```ts
     * accounts: {
     *   features: {
     *     registration: true,
     *     socialLogin: false,   // Disable OAuth providers
     *     passkeys: false,      // Disable biometric login
     *     twoFactor: true,
     *   },
     * }
     * ```
     */
    accounts?: boolean | import('../core/features').AccountsModuleOptions
    /**
     * Content module configuration.
     *
     * Controls pages, posts, FAQs, and content-related blocks.
     *
     * @example
     * ```ts
     * content: {
     *   collections: {
     *     pages: true,
     *     posts: false,  // Disable blog
     *     faqs: true,
     *   },
     *   blocks: {
     *     heroCarousel: true,
     *     heroVideo: false,
     *     faq: true,
     *   },
     * }
     * ```
     */
    content?: boolean | import('../core/modules').ContentModuleOptions
    /**
     * Theme module configuration.
     *
     * Controls theme settings, color palettes, and CSS variable injection.
     *
     * @example
     * ```ts
     * theme: {
     *   templates: {
     *     corporate: {
     *       label: 'Corporate Blue',
     *       colors: { primary: '#0066cc', secondary: '#003366' },
     *     },
     *   },
     *   defaultTemplate: 'corporate',
     *   darkMode: true,
     *   cssVariables: true,
     * }
     * ```
     */
    theme?: boolean | import('../core/modules').ThemeModuleOptions
    /**
     * Opt-in toggle for Multisites Fleet Control Plane (`@bunyaan/payload-multisites`).
     * Set to `false` to disable completely, or `true` to enable default Spoke (`agent`) mode.
     * Prefer `plugins.multisites` for Hub configuration and full options.
     * @default false
     */
    multisites?: boolean
    /**
     * Opt-in toggle for LiveKit WebRTC (`@bunyaan/payload-livekit`).
     * Prefer `plugins.livekit` for full options and ecosystem bridges.
     * @default false
     */
    livekit?: boolean
  }

  /**
   * Admin panel slot injection.
   *
   * Inject custom React components into specific admin UI slots:
   * - Dashboard widgets and sidebar
   * - Collection toolbar actions
   * - Document edit sidebar panels
   * - Global before/after content
   * - Navigation areas
   *
   * @example
   * ```ts
   * adminSlots: {
   *   dashboardWidgets: [
   *     { id: 'revenue-chart', component: RevenueChart, order: 10 },
   *     { id: 'recent-orders', component: RecentOrdersWidget, order: 20 },
   *   ],
   *   collectionActions: {
   *     orders: [
   *       { id: 'export-csv', component: ExportOrdersButton },
   *       { id: 'bulk-ship', component: BulkShipButton },
   *     ],
   *   },
   *   documentSidebar: {
   *     products: [
   *       { id: 'inventory', component: InventoryPanel },
   *       { id: 'analytics', component: ProductAnalyticsPanel },
   *     ],
   *   },
   *   globalSlots: {
   *     'payment-settings': {
   *       before: [{ id: 'status', component: PaymentStatusBanner }],
   *     },
   *   },
   * }
   * ```
   */
  adminSlots?: import('../core/admin/slotRegistry').AdminSlotInjection

  /**
   * Admin panel feature controls.
   *
   * Granular control over dashboard widgets, navigation elements, and utility features.
   * Allows developers to hide or disable any unwanted admin features.
   *
   * @example
   * ```ts
   * adminFeatures: {
   *   dashboard: {
   *     widgets: {
   *       liveVisitors: false,           // Hide live visitors map
   *       homePageViewsByCountry: false, // Hide geo analytics
   *       revenueStats: false,           // Hide revenue widget
   *     },
   *   },
   *   navigation: {
   *     navSearch: true,
   *   },
   *   utilities: {
   *     seedDatabase: false,  // Hide seed button in production
   *   },
   * }
   * ```
   */
  adminFeatures?: import('../core/features').AdminFeaturesOptions

  /**
   * Granular plugin control (toggle or override options)
   *
   * Includes official Payload plugins (`importExport`, `sentry`, `mcp`, `seo`, `nestedDocs`, `redirects`,
   * `formBuilder`, `search`, `s3Storage`, `stripe`, `ecommerce`) and ecosystem plugins.
   * - `importExport`: enabled across all collections by default; pass `false` to disable,
   *   `{ excludeCollections: [...] }` to opt specific collections out, `{ extraCollections: [...] }`
   *   to customize per-collection `export`/`import` flags alongside all defaults, or `{ collections: [...] }`
   *   to explicitly allowlist collections.
   * - `sentry`: automatically initializes `@sentry/nextjs` when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`
   *   or `dsn` is provided; pass `false` to disable or `{ Sentry, options }` to customize.
   * - `mcp`: exposes read-only MCP tools (`find` on active Asaas collections & `settings` global)
   *   and admin-only API key management at `/api/mcp`.
   */
  plugins?: PayloadOfficialPluginOverrides &
    OtherPluginsOverrides & {
      // Standalone @bunyaan plugins
      categorization?:
        | boolean
        | CategorizationPluginOptions
        | ((defaults: CategorizationPluginOptions) => CategorizationPluginOptions)
      gamification?:
        | boolean
        | GamificationPluginOptions
        | ((defaults: GamificationPluginOptions) => GamificationPluginOptions)
      marketing?:
        | boolean
        | MarketingPluginOptions
        | ((defaults: MarketingPluginOptions) => MarketingPluginOptions)
      frontendEditor?:
        | boolean
        | FrontendEditorPluginOptions
        | ((defaults: FrontendEditorPluginOptions) => FrontendEditorPluginOptions)
      /**
       * Social engagement subsystem powered by `@bunyaan/payload-social`.
       *
       * Enables **Likes**, **Dislikes**, **Favourites**, **Ratings**, **Reviews**,
       * **Replies**, **Shares**, and **Testimonials** on any collection.
       *
       * Enabled by default on `posts`, `products`, and `services` with full feature
       * parity and `reviewModeration: true`.  You never need to install or import
       * `@bunyaan/payload-social` directly — everything is bundled and re-exported
       * via `@bunyaan/asaas/social`.
       *
       * ---
       *
       * ## The Three Configuration Paradigms
       *
       * ### 1. Disable entirely
       * ```ts
       * plugins: { social: false }
       * ```
       * Removes all social collections, endpoints, and admin views.
       *
       * ### 2. Partial object override (deep-merged over Asaas defaults)
       * ```ts
       * plugins: {
       *   social: {
       *     // Add social features to a custom collection
       *     collections: {
       *       courses: {
       *         likes: true,
       *         ratings: true,
       *         reviews: true,
       *         replies: ['admin'],
       *         readReviews: 'public',
       *         shares: false,
       *       },
       *     },
       *     // Require reviews to be moderated before going public
       *     reviewModeration: true,
       *     // Half-star ratings
       *     rating: { max: 5, step: 0.5, icon: 'star' },
       *     // Allow users to like/dislike reviews and replies
       *     enableReviewReactions: true,
       *     // Frontend testimonial submission URL
       *     testimonialFormUrl: process.env.TESTIMONIAL_FORM_URL,
       *     // Review media uploads (requires an existing upload collection)
       *     reviewMedia: {
       *       uploadCollection: 'media',
       *       allowedMimeTypes: ['image/*'],
       *       maxFiles: 3,
       *       maxFileSize: 5 * 1024 * 1024,
       *     },
       *   },
       * }
       * ```
       *
       * ### 3. Transform callback (receives full Asaas defaults, return mutated config)
       * ```ts
       * plugins: {
       *   social: (defaults) => ({
       *     ...defaults,
       *     // Remove the default 'posts' social config
       *     collections: Object.fromEntries(
       *       Object.entries(defaults.collections).filter(([k]) => k !== 'posts')
       *     ),
       *     // Disable review media
       *     reviewMedia: undefined,
       *     // Event callbacks — wire into your notification/gamification systems
       *     callbacks: {
       *       onReviewSubmitted: async ({ req, review }) => {
       *         // e.g. award XP, send notification
       *       },
       *       onLiked: async ({ req, like }) => {
       *         // e.g. increment author's engagement score
       *       },
       *       onShared: async ({ req, share }) => {
       *         // e.g. track share analytics
       *       },
       *     },
       *   }),
       * }
       * ```
       *
       * ---
       *
       * ## Key Options
       *
       * | Option | Type | Default | Description |
       * |--------|------|---------|-------------|
       * | `collections` | `Record<slug, SocialCollectionOptions>` | posts/products/services | Which collections get social features |
       * | `reviewModeration` | `boolean` | `true` | Require admin approval before reviews are public |
       * | `enableReviewReactions` | `boolean` | `false` | Allow likes/dislikes on reviews and replies |
       * | `rating` | `SocialRatingConfig` | 5-star, step 1 | Max value, step increment, icon hint |
       * | `reviewMedia` | `SocialReviewMediaConfig` | review-media collection | Attach images/video to reviews |
       * | `testimonialFormUrl` | `string` | `undefined` | Frontend URL for invited testimonials |
       * | `collectionSlugs` | `object` | `social-*` prefix | Override internal collection slugs |
       * | `adminGroup` | `string` | `'Social'` | Admin sidebar group label |
       * | `adminControls` | `boolean` | `true` | Show the Social Settings global |
       * | `callbacks` | `SocialCallbacks` | — | Lifecycle hooks for review/like/share events |
       * | `disabled` | `boolean` | `false` | Keep schema but disable all endpoints/UI |
       *
       * @see {@link SocialPluginConfig} for the complete options interface
       * @see `@bunyaan/asaas/social` for components, types, and `defineSocialCollection` helper
       */
      social?: boolean | SocialPluginConfig | ((defaults: SocialPluginConfig) => SocialPluginConfig)
      realtime?:
        | boolean
        | RealtimePluginOptions
        | ((defaults: RealtimePluginOptions) => RealtimePluginOptions)

      ai?: boolean | AIPluginOptions | ((defaults: AIPluginOptions) => AIPluginOptions)

      /**
       * Opt-in Fleet Control Plane (`@bunyaan/payload-multisites`).
       *
       * Disabled by default (`false` / omitted) unless explicitly configured.
       *
       * - `false` or omitted — Disabled (no collections, globals, endpoints, hooks, or UI mounted)
       * - `{ role: 'agent', enabled: false }` or `{ role: 'agent', disabled: true }` — Cleanly disabled while keeping config
       * - `{ role: 'agent' | 'hub', hidden: true }` — Keeps endpoints/heartbeats/SSO active while hiding all Admin UI
       * - `{ role: 'agent' | 'hub' | 'both', ... }` or `(defaults) => ({ ...defaults, ... })` — Full configuration
       *
       * @see docs/6.4-multisites-network-control-plane.md
       */
      multisites?:
        | boolean
        | MultisitesPluginOptions
        | ((defaults: MultisitesPluginOptions) => MultisitesPluginOptions)

      /**
       * Opt-in LiveKit WebRTC suite (`@bunyaan/payload-livekit`).
       *
       * Disabled by default (`false` / omitted) unless explicitly configured.
       * When enabled, wires Asaas role checks, Realtime incoming-call alerts,
       * Gamification session XP, optional Reservation auto-rooms, and `liveRoomBlock`.
       */
      livekit?:
        | boolean
        | (LiveKitPluginOptions & { autoCreateReservationRooms?: boolean })
        | ((defaults: LiveKitPluginOptions) => LiveKitPluginOptions)

      collectionActivity?:
        | boolean
        | CollectionActivityPluginOptions
        | ((defaults: CollectionActivityPluginOptions) => CollectionActivityPluginOptions)

      reservations?: boolean | ReservePluginConfig

      // Additional arbitrary plugins
      additional?: Plugin[]
    }

  /**
   * Optional notification handlers
   */
  notifications?: MarketingNotifications
  readEmailTemplate?: ReadEmailTemplate

  /**
   * Prohibited / Forbidden Usernames Configuration
   *
   * Configure or override the list of system-reserved and security-sensitive
   * usernames that users cannot register or update to (e.g. root, admin, administrator, api).
   *
   * Supports:
   * - Array of strings: replaces or defines the full forbidden list
   * - Transform callback: `(defaults) => defaults.filter(...)`
   * - Modifier object: `{ extra?: string[], exclude?: string[], replace?: string[] }`
   */
  forbiddenUsernames?: ForbiddenUsernamesOption
  accounts?: {
    forbiddenUsernames?: ForbiddenUsernamesOption
    [key: string]: any
  }

  /**
   * Sitemap & SEO Configuration
   *
   * Allows customizing site URL, additional static routes, collection-level slug exclusions,
   * cache tags, and priorities for XML sitemaps and robots.txt.
   */
  sitemap?: AsaasSitemapOptions

  /**
   * Debug mode configuration.
   *
   * Enable detailed logging for development and troubleshooting.
   * Can be a boolean (true to enable with defaults) or an options object.
   *
   * Debug mode can also be enabled via the ASAAS_DEBUG=true environment variable.
   *
   * @example
   * ```ts
   * // Simple enable
   * debug: true
   *
   * // With options
   * debug: {
   *   level: 'info',  // 'debug' | 'info' | 'warn' | 'error' | 'silent'
   *   timing: true,   // Enable performance timing
   *   include: ['payments', 'auth'],  // Only log these categories
   * }
   * ```
   */
  debug?: boolean | import('../core/debug').DebugOptions

  /**
   * Custom ordering for eCommerce collections in the admin sidebar navigation and dashboard.
   * Defaults to: `['products', 'orders', 'carts', 'variant-types', 'shipping-zones']`.
   */
  ecommerceCollectionOrder?: string[]

  /**
   * Polymorphic Payable Collections Registry (`docs/money-contract.md` §9 & §11).
   *
   * Register custom developer collections (e.g. `courses`, `events`, `tickets`, `memberships`)
   * so they route through Asaas multi-currency checkout, batched server-side price validation,
   * and post-payment / post-refund fulfillment hooks without modifying core payment internals.
   *
   * Built-in `products` and `services` are registered automatically and merged with any custom
   * collections provided here.
   */
  payable?: AsaasPayableOptions
}

/**
 * Master Asaas Platform Plugin (@bunyaan/asaas)
 *
 * The primary entry point for the Asaas platform. This plugin orchestrates all
 * sub-systems including Payments, Analytics, Reservations, eCommerce, Content
 * Management, Theming, and Licensing.
 *
 * ## Features
 * - **Authentication & Roles**: Built-in role system (admin, editor, member) with customizable role checks
 * - **Payments**: Multi-gateway support (Stripe, PayPal, Mollie, COD, Bank Transfer)
 * - **Analytics**: Page views, geo tracking, and usage metrics
 * - **Reservations**: Booking and appointment scheduling
 * - **eCommerce**: Products, orders, carts, and checkout
 * - **Content**: Pages, posts, media, and SEO optimization
 * - **Theming**: Dynamic theme templates with CSS variables
 * - **Licensing**: Feature gating and quota enforcement
 *
 * ## Security Features (P0)
 * - Options validation with Zod schemas
 * - Rate limiting middleware for server actions
 * - License enforcement with grace periods
 * - Custom error classes for consistent error handling
 *
 * ## Developer Experience (P1)
 * - Lifecycle hooks (onInit, beforeConfig, afterConfig, onReady)
 * - Typed action results with discriminated unions
 * - Input sanitization utilities
 *
 * @param options - Plugin configuration options
 * @returns A Payload CMS plugin function
 *
 * @example Basic usage
 * ```ts
 * // payload.config.ts
 * import { buildConfig } from 'payload'
 * import { asaasPlugin } from '@bunyaan/asaas'
 *
 * export default buildConfig({
 *   plugins: [
 *     asaasPlugin({
 *       licenseKey: process.env.BUNYAAN_LICENSE_KEY,
 *     }),
 *   ],
 * })
 * ```
 *
 * @example With role configuration
 * ```ts
 * asaasPlugin({
 *   roles: {
 *     doctor: 'Doctor',
 *     nurse: 'Nurse',
 *     receptionist: 'Receptionist',
 *   },
 *   canAccessAdminRoles: ['admin', 'editor', 'doctor'],
 *   isAdmin: (user) => user?.role === 'admin' || user?.role === 'doctor',
 * })
 * ```
 *
 * @example With security configuration
 * ```ts
 * asaasPlugin({
 *   security: {
 *     rateLimit: {
 *       enabled: true,
 *       limits: {
 *         auth: { limit: 5, windowMs: 300000 },
 *         payment: { limit: 10, windowMs: 60000 },
 *       },
 *     },
 *   },
 * })
 * ```
 *
 * @example With lifecycle hooks
 * ```ts
 * asaasPlugin({
 *   hooks: {
 *     onInit: async (ctx) => {
 *       console.log('Asaas initializing in', ctx.environment)
 *     },
 *     beforeConfig: async (config, ctx) => {
 *       // Modify config before processing
 *       return config
 *     },
 *     onReady: async (ctx) => {
 *       console.log(`Asaas ready in ${ctx.getElapsedTime()}ms`)
 *     },
 *   },
 * })
 * ```
 *
 * @see {@link AsaasPluginOptions} for all available configuration options
 * @see {@link https://docs.bunyaan.dev/asaas} for full documentation
 */
function buildAsaasAIDefaults(
  options: AsaasPluginOptions,
  moduleFlags: {
    isEcommerceDisabled: boolean
    isReservationsDisabled: boolean
    isAnalyticsDisabled: boolean
    isContentDisabled: boolean
  },
): AIPluginOptions {
  // Use Asaas's resolved role checks so the AI plugin honours the same
  // role system as the rest of the platform.
  const roleChecks = getRoleChecks()

  // Shorthand types to avoid verbose optional-chaining on AIPluginOptions
  type CollectionMap = NonNullable<NonNullable<AIPluginOptions['dataAccess']>['collections']>
  type GlobalMap = NonNullable<NonNullable<AIPluginOptions['dataAccess']>['globals']>

  // ── Collection access by module ──────────────────────────────────────────
  const contentCollections: CollectionMap = !moduleFlags.isContentDisabled
    ? {
        // Propose-capable
        posts: { access: 'propose', allowDelete: false, description: 'Blog posts' },
        pages: { access: 'propose', allowDelete: false, description: 'Website pages' },
        faqs: { access: 'propose', allowDelete: false, description: 'FAQ entries' },
        announcements: {
          access: 'propose',
          allowDelete: false,
          description: 'Announcements and promotions',
        },
        // Read-only
        categories: { access: 'read', description: 'Content categories' },
        tags: { access: 'read', description: 'Content tags' },
        redirects: { access: 'read', description: 'URL redirects' },
        // Media — read-only; propose done via media-hub global
        media: { access: 'read', description: 'Global media library' },
        'page-media': { access: 'read', description: 'Page images and files' },
        'post-media': { access: 'read', description: 'Blog post images' },
        'icon-media': { access: 'read', description: 'Icons and small images' },
        'richtext-media': { access: 'read', description: 'Rich text inline media' },
      }
    : {}

  const accountCollections: CollectionMap = {
    users: {
      access: 'read',
      description: 'Registered user accounts',
      excludeFields: [
        'password',
        'hash',
        'salt',
        'resetPasswordToken',
        'loginAttempts',
        'lockUntil',
        'sessions',
      ],
    },
    profiles: { access: 'read', description: 'User profile details' },
    subscribers: { access: 'read', description: 'Email newsletter subscribers' },
    contacts: { access: 'read', description: 'CRM contacts' },
    'notification-preferences': { access: 'read', description: 'Per-user notification settings' },
    'profile-media': { access: 'read', description: 'User profile images' },
  }

  const marketingCollections: CollectionMap = {
    newsletters: { access: 'propose', allowDelete: false, description: 'Newsletter campaigns' },
    forms: { access: 'read', description: 'Form definitions' },
    'form-submissions': { access: 'read', description: 'Form submission data' },
  }

  const socialCollections: CollectionMap = {
    'social-reviews': {
      access: 'propose',
      allowDelete: false,
      description: 'User reviews and ratings',
    },
    'social-review-replies': {
      access: 'propose',
      allowDelete: false,
      description: 'Replies to reviews',
    },
    'social-ratings': {
      access: 'propose',
      allowDelete: false,
      description: 'Numeric star ratings',
    },
    'social-likes': { access: 'read', description: 'Content likes' },
    'social-dislikes': { access: 'read', description: 'Content dislikes' },
    'social-favourites': { access: 'read', description: 'Saved favourites' },
    'social-shares': { access: 'read', description: 'Social share tracking' },
    'social-testimonials': {
      access: 'propose',
      allowDelete: false,
      description: 'Customer testimonials',
    },
    'reviews-media': { access: 'read', description: 'Media attached to reviews' },
  }

  const ecommerceCollections: CollectionMap = !moduleFlags.isEcommerceDisabled
    ? {
        products: {
          access: 'propose',
          allowDelete: false,
          description: 'Product catalogue',
          maxItemsPerProposal: 50,
        },
        variants: {
          access: 'propose',
          allowDelete: false,
          description: 'Product variants (size, colour, etc.)',
        },
        'variant-types': {
          access: 'read',
          description: 'Variant type definitions (e.g. Size, Colour)',
        },
        'variant-options': {
          access: 'read',
          description: 'Variant option values (e.g. Small, Red)',
        },
        orders: {
          access: 'read',
          description: 'Customer orders',
          excludeFields: ['paymentMethodId', 'paymentIntentId'],
        },
        carts: { access: 'read', description: 'Active shopping carts' },
        addresses: { access: 'read', description: 'Customer shipping/billing addresses' },
        'shipping-zones': { access: 'read', description: 'Shipping zone configurations' },
        'product-media': { access: 'read', description: 'Product images and media' },
      }
    : {}

  const paymentCollections: CollectionMap = {
    transactions: {
      access: 'read',
      description: 'Payment transactions',
      excludeFields: ['paymentMethodId', 'rawResponse'],
    },
    subscriptions: { access: 'read', description: 'Recurring subscription records' },
    refunds: { access: 'read', description: 'Refund records' },
  }

  const reservationCollections: CollectionMap = !moduleFlags.isReservationsDisabled
    ? {
        reservations: {
          access: 'propose',
          allowDelete: false,
          description: 'Bookings and appointments',
        },
        services: { access: 'propose', allowDelete: false, description: 'Bookable services' },
        resources: { access: 'read', description: 'Staff or equipment that provides services' },
        schedules: { access: 'read', description: 'Availability schedules' },
        'service-media': { access: 'read', description: 'Service images' },
      }
    : {}

  const gamificationCollections: CollectionMap = {
    badges: { access: 'propose', allowDelete: false, description: 'Achievement badges' },
    'user-badge-progress': { access: 'read', description: 'Per-user badge progress' },
    'user-activity-logs': { access: 'read', description: 'User activity event log' },
  }

  const notificationCollections: CollectionMap = {
    'sms-logs': { access: 'read', description: 'Outbound SMS log' },
  }

  // ── Global access ────────────────────────────────────────────────────────
  const globals: GlobalMap = {
    theme: {
      access: 'propose',
      description: 'Site-wide branding: logo, colours, fonts, typography',
    },
    header: { access: 'propose', description: 'Header navigation and logo configuration' },
    footer: { access: 'propose', description: 'Footer links and copyright information' },
    settings: {
      access: 'read',
      description:
        'Website settings including favicon, siteName, siteDescription, social links, and general configuration',
    },
    analytics: { access: 'read', description: 'Analytics configuration' },
    'auth-settings': { access: 'read', description: 'Authentication and OAuth settings' },
    'notification-settings': { access: 'read', description: 'Email and SMS notification settings' },
    'media-hub': { access: 'read', description: 'Media storage and CDN settings' },
    // payment-settings is intentionally excluded — it contains keys and secrets
  }

  const aiDateDisplayPrefKey =
    options.adminDateDisplay?.preferenceKey?.trim() || ADMIN_DATE_DISPLAY_PREFERENCE_KEY
  const aiDateDisplay = {
    defaultLocale: options.adminDateDisplay?.defaultLocale?.trim() || 'auto',
    defaultFormat: options.adminDateDisplay?.defaultFormat?.trim() || 'auto',
    preferenceKey: aiDateDisplayPrefKey,
    resolveUserDateDisplay: createAsaasDateDisplayResolver(aiDateDisplayPrefKey),
  }

  return {
    platformName: (options as { platformName?: string }).platformName ?? 'Asaas',

    // Wire Asaas's unified role predicates into the AI plugin so all
    // access control uses the same role system across the platform.
    isAdmin: (user) => roleChecks.isAdmin(user as Parameters<typeof roleChecks.isAdmin>[0]),
    canUseAI: (user) =>
      roleChecks.canAccessAdmin(user as Parameters<typeof roleChecks.canAccessAdmin>[0]),
    canApprove: (user) => roleChecks.isAdmin(user as Parameters<typeof roleChecks.isAdmin>[0]),

    // Pass admin date display settings & server preference resolver through plugin options
    // so @bunyaan/payload-ai stays completely decoupled from @bunyaan/asaas.
    dateDisplay: aiDateDisplay,

    dataAccess: {
      collections: {
        ...contentCollections,
        ...accountCollections,
        ...marketingCollections,
        ...socialCollections,
        ...ecommerceCollections,
        ...paymentCollections,
        ...reservationCollections,
        ...gamificationCollections,
        ...notificationCollections,
      },
      globals,
    },
  }
}

export const asaasPlugin =
  (options: AsaasPluginOptions = {}): Plugin =>
  async (incomingConfig: Config): Promise<Config> => {
    let config = { ...incomingConfig }

    // ─────────────────────────────────────────────────────────────────────────
    // P1: Lifecycle Hooks - Initialize
    // ─────────────────────────────────────────────────────────────────────────
    const lifecycleManager = new LifecycleManager(options as Record<string, unknown>)
    const hooks = (options as any).hooks as LifecycleHooks | undefined
    if (hooks) {
      lifecycleManager.registerHooks(hooks)
    }

    // Execute onInit hook
    await lifecycleManager.executeOnInit()

    // Execute beforeConfig hook (can modify incoming config)
    config = await lifecycleManager.executeBeforeConfig(config)

    // Mark processing phase
    lifecycleManager.enterProcessingPhase()

    // ─────────────────────────────────────────────────────────────────────────
    // P2: Debug Mode Configuration
    // ─────────────────────────────────────────────────────────────────────────
    const debugOptions = (options as any).debug
    if (debugOptions === true || typeof debugOptions === 'object') {
      configureDebug(
        typeof debugOptions === 'object' ? { enabled: true, ...debugOptions } : { enabled: true },
      )
      coreLogger.info('Asaas plugin initializing', {
        environment: process.env.NODE_ENV,
        version: '1.0.0',
      })
      logConfigSummary(options as Record<string, unknown>)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // P0: Options Validation (fail-fast with actionable error messages)
    // ─────────────────────────────────────────────────────────────────────────
    if (process.env.NODE_ENV !== 'production' || (options as any).debug) {
      // In development or when debug is enabled, validate eagerly
      assertValidAsaasOptions(options)
    } else {
      // In production, validate but log warnings instead of throwing
      const validationResult = validateAsaasOptions(options)
      if (!validationResult.success && validationResult.errors?.length) {
        console.warn(
          '[asaas] Configuration warnings detected:\n' +
            validationResult.errors.map((e) => `  • ${e.field}: ${e.message}`).join('\n'),
        )
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // P0: Rate Limiting Configuration
    // ─────────────────────────────────────────────────────────────────────────
    const rateLimitConfig = (options as any).security?.rateLimit
    if (rateLimitConfig) {
      configureRateLimiter({
        enabled: rateLimitConfig.enabled ?? true,
        defaults: rateLimitConfig.defaults,
        limits: {
          // Map options to rate limiter config format
          ...(rateLimitConfig.limits?.auth && { auth: rateLimitConfig.limits.auth }),
          ...(rateLimitConfig.limits?.passwordReset && {
            password_reset: rateLimitConfig.limits.passwordReset,
          }),
          ...(rateLimitConfig.limits?.payment && { payment: rateLimitConfig.limits.payment }),
          ...(rateLimitConfig.limits?.formSubmission && {
            form_submission: rateLimitConfig.limits.formSubmission,
          }),
          ...(rateLimitConfig.limits?.api && { api: rateLimitConfig.limits.api }),
          ...(rateLimitConfig.limits?.search && { search: rateLimitConfig.limits.search }),
          ...(rateLimitConfig.limits?.upload && { upload: rateLimitConfig.limits.upload }),
          ...(rateLimitConfig.limits?.email && { email: rateLimitConfig.limits.email }),
          ...(rateLimitConfig.limits?.booking && {
            booking_operations: rateLimitConfig.limits.booking,
          }),
          ...(rateLimitConfig.limits?.accountDeletion && {
            auth: { ...rateLimitConfig.limits.accountDeletion },
          }),
        },
      })
    }

    // 0. Forbidden Usernames Security Configuration
    const effectiveForbiddenOption =
      options.accounts?.forbiddenUsernames ?? options.forbiddenUsernames
    const resolvedForbiddenSet = resolveForbiddenUsernames(effectiveForbiddenOption)
    setActiveForbiddenUsernames(resolvedForbiddenSet)

    const customForbiddenMessage =
      typeof effectiveForbiddenOption === 'object' &&
      effectiveForbiddenOption !== null &&
      !Array.isArray(effectiveForbiddenOption) &&
      !(effectiveForbiddenOption instanceof Set)
        ? (effectiveForbiddenOption as any)?.message
        : undefined

    config.custom = {
      ...(config.custom || {}),
      forbiddenUsernames: resolvedForbiddenSet,
      forbiddenUsernamesList: Array.from(resolvedForbiddenSet),
      forbiddenUsernameMessage: customForbiddenMessage,
      forbiddenUsernamesOption: effectiveForbiddenOption,
      sitemapOptions: options.sitemap,
    }

    // 1. Role registration, default registration role & authorization predicates
    if (options.roles || options.customRoles) {
      registerRoles(options.roles || options.customRoles)
    }
    if (options.auth?.roles) {
      registerRoles(options.auth.roles)
    }

    const effectiveDefaultRole =
      options.auth?.defaultRegistrationRole ??
      options.auth?.defaultRole ??
      options.defaultRegistrationRole ??
      options.defaultRole

    if (typeof effectiveDefaultRole === 'string' && effectiveDefaultRole.trim()) {
      if (!isRegisteredRole(effectiveDefaultRole)) {
        throw new AsaasConfigurationError(
          `Configured defaultRegistrationRole "${effectiveDefaultRole}" is not registered in roles.`,
          {
            field: 'auth.defaultRegistrationRole',
            expected: getRoleOptions().map((o) => o.value),
            received: effectiveDefaultRole,
          },
        )
      }
      setDefaultRegistrationRole(effectiveDefaultRole)
    }

    const effectiveAdminCheck = options.access?.isAdmin || options.isAdmin
    const effectiveEditorCheck = options.access?.isEditor || options.isEditor
    const effectiveMemberCheck = options.access?.isMember || options.isMember

    // Resolve the users collection slug for gamification relationship fields.
    // Reads from the gamification plugin override (object or transform result),
    // falling back to 'users' — the Asaas standard.
    const effectiveUsersCollection = (() => {
      const gam = options.plugins?.gamification
      if (typeof gam === 'object' && gam !== null && 'usersCollection' in gam) {
        return (gam as { usersCollection?: string }).usersCollection ?? 'users'
      }
      return 'users'
    })()
    const effectiveCanAccessAdmin =
      options.auth?.canAccessAdmin || options.access?.canAccessAdmin || options.canAccessAdmin
    const effectiveAdminRoles =
      options.access?.canAccessAdminRoles ||
      options.access?.adminRoles ||
      options.canAccessAdminRoles ||
      options.adminRoles

    configureRoleChecks({
      isAdmin: effectiveAdminCheck,
      isEditor: effectiveEditorCheck,
      isMember: effectiveMemberCheck,
      canAccessAdmin: effectiveCanAccessAdmin,
      canAccessAdminRoles: effectiveAdminRoles,
      defaultRegistrationRole: effectiveDefaultRole,
    })

    const resolvedRoleChecks = getRoleChecks()

    config.custom = {
      ...(config.custom || {}),
      roleChecks: {
        isAdmin: resolvedRoleChecks.isAdmin,
        isEditor: resolvedRoleChecks.isEditor,
        isMember: resolvedRoleChecks.isMember,
        canAccessAdmin: resolvedRoleChecks.canAccessAdmin,
      },
    }

    // 2. License Manager
    LicenseManager.getInstance(options.licenseKey)

    // 3. Register custom icons for dynamic CSS mask injection
    // Supports:
    // a) Auto-extraction from custom collections: col.admin?.icon or col.custom?.icon
    // b) options.admin?.icons: Record<string, string>
    // c) options.icons: Record<string, string> (root shorthand)
    const collectionIcons: Record<string, string> = {}
    if (Array.isArray(options.collections)) {
      for (const col of options.collections) {
        const icon =
          (col.admin as any)?.icon || (col.admin as any)?.custom?.icon || (col as any).custom?.icon
        if (col.slug && typeof icon === 'string') {
          collectionIcons[col.slug] = icon
        }
      }
    }

    const resolvedCustomIcons = {
      ...collectionIcons,
      ...(options.admin?.icons || {}),
      ...(options.icons || {}),
    }
    if (Object.keys(resolvedCustomIcons).length > 0) {
      registerCustomIcons(resolvedCustomIcons)
    }

    // 3.5. Register custom theme templates & fonts
    if (options.theme?.templates) {
      registerThemeTemplates(options.theme.templates)
    }
    if (options.theme?.fonts) {
      registerLocaleFonts(options.theme.fonts)
    }

    // 3.6. Dashboard widget customizations
    const dashboardCustomizations: DashboardWidgetCustomizations = {
      quickActions:
        options.quickActions ||
        options.admin?.dashboard?.quickActions ||
        options.dashboard?.quickActions,
      filterQuickActions:
        options.filterQuickActions ||
        options.admin?.dashboard?.filterQuickActions ||
        options.dashboard?.filterQuickActions,
      quickStats:
        options.quickStats || options.admin?.dashboard?.quickStats || options.dashboard?.quickStats,
      quickSummary:
        options.quickSummary ||
        options.admin?.dashboard?.quickSummary ||
        options.dashboard?.quickSummary,
      filterQuickStats:
        options.filterQuickStats ||
        options.admin?.dashboard?.filterQuickStats ||
        options.dashboard?.filterQuickStats,
      filterQuickSummary:
        options.filterQuickSummary ||
        options.admin?.dashboard?.filterQuickSummary ||
        options.dashboard?.filterQuickSummary,
    }

    if (
      dashboardCustomizations.quickActions &&
      Array.isArray(dashboardCustomizations.quickActions)
    ) {
      registerQuickActions(dashboardCustomizations.quickActions)
    }
    if (dashboardCustomizations.quickStats && Array.isArray(dashboardCustomizations.quickStats)) {
      registerQuickStats(dashboardCustomizations.quickStats)
    }
    if (
      dashboardCustomizations.quickSummary &&
      Array.isArray(dashboardCustomizations.quickSummary)
    ) {
      registerQuickStats(dashboardCustomizations.quickSummary)
    }

    config.custom = {
      ...(config.custom || {}),
      dashboardOptions: dashboardCustomizations,
    }

    // 4. Default Admin components & dashboard layout (with feature controls)
    // Build admin config based on adminFeatures options
    const { buildAdminConfig } = await import('../core/features/adminConfigBuilder')
    const featureBasedAdminConfig = buildAdminConfig(options.adminFeatures)
    const resolvedAdminDateDisplay = {
      defaultLocale: options.adminDateDisplay?.defaultLocale?.trim() || 'auto',
      defaultFormat: options.adminDateDisplay?.defaultFormat?.trim() || 'auto',
      preferenceKey:
        options.adminDateDisplay?.preferenceKey?.trim() || ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
    }

    config.admin = {
      ...(config.admin || {}),
      user: options.admin?.user || config.admin?.user || 'users',
      ...(resolvedAdminDateDisplay.defaultFormat !== 'auto' && !config.admin?.dateFormat
        ? { dateFormat: resolvedAdminDateDisplay.defaultFormat }
        : {}),
      custom: {
        ...(((config.admin as Record<string, any> | undefined)?.custom as
          | Record<string, unknown>
          | undefined) ?? {}),
        asaasDateDisplay: resolvedAdminDateDisplay,
      },
      components: {
        // Use feature-based components (respects adminFeatures options)
        ...(featureBasedAdminConfig.components || {}),
        // Allow config overrides
        ...(config.admin?.components || {}),
        // Allow explicit options overrides
        ...(options.admin?.components || {}),
      },
      dashboard: {
        // Use feature-based dashboard (respects adminFeatures options)
        ...(featureBasedAdminConfig.dashboard || {}),
        // Allow config overrides
        ...(config.admin?.dashboard || {}),
        // Allow explicit options overrides
        ...(options.admin?.dashboard || {}),
      },
    }

    // 5. Register frontend component overrides from options
    if (options.components) {
      registerBlockComponents(options.components)
    }
    if (
      options.header &&
      typeof options.header === 'object' &&
      !isGlobalConfig(options.header) &&
      options.header.component
    ) {
      registerBlockComponent('header', options.header.component)
    }
    if (
      options.footer &&
      typeof options.footer === 'object' &&
      !isGlobalConfig(options.footer) &&
      options.footer.component
    ) {
      registerBlockComponent('footer', options.footer.component)
    }
    if (options.announcement?.component) {
      registerBlockComponent('announcement', options.announcement.component)
    }
    const countdownComp =
      options.announcement?.counterComponent || options.announcement?.countdownComponent
    if (countdownComp) {
      registerBlockComponent('countdown', countdownComp)
    }

    // 6. Default & Extended Localization & i18n
    if (options.localization?.enabled !== false) {
      config.localization = mergePayloadLocalization(config.localization, options.localization)
    }
    config.i18n = mergePayloadI18n(config.i18n, options.localization)

    // 7. Default or Customized Lexical Editor
    if (!config.editor) {
      if (
        options.richText ||
        (options.editor && typeof options.editor === 'object' && !('features' in options.editor))
      ) {
        config.editor = buildLexicalEditor(options.richText || options.editor)
      } else if (options.editor) {
        config.editor = options.editor
      } else {
        config.editor = defaultLexical
      }
    }

    // 7. Process Upload Collections
    const customUploads: CollectionConfig[] = (options.uploadCollections || []).map((col) => {
      if ('slug' in col && typeof (col as any).upload === 'object') {
        const existingCol = col as CollectionConfig
        return {
          ...existingCol,
          admin: {
            ...existingCol.admin,
            group: existingCol.admin?.group === undefined ? false : existingCol.admin.group,
          },
        }
      }
      return createAsaasUploadCollection(col as CreateAsaasUploadCollectionOptions)
    })

    // 8. Collections (Merge core Asaas collections + custom upload collections + host collections)
    const existingCollections = config.collections || []
    const hostCustomCollections = options.collections || []

    const mergedCollectionsMap = new Map<string, CollectionConfig>()

    // Add Asaas core collections (gamification collections are built with the
    // resolved users collection slug so their `user` relationships are correct)
    for (const col of getAsaasCollections(effectiveUsersCollection)) {
      mergedCollectionsMap.set(col.slug, col)
    }

    // Add generated upload collections
    for (const col of customUploads) {
      mergedCollectionsMap.set(col.slug, col)
    }

    // Add existing incoming collections from host config
    for (const col of existingCollections) {
      mergedCollectionsMap.set(col.slug, col)
    }

    // Add explicit collections from options
    for (const col of hostCustomCollections) {
      mergedCollectionsMap.set(col.slug, col)
    }

    // Ensure Users collection role field options & default include all registered/extended roles
    const userCol = mergedCollectionsMap.get('users')
    if (userCol && Array.isArray(userCol.fields)) {
      const roleField = userCol.fields.find((f) => 'name' in f && f.name === 'role') as any
      if (roleField) {
        roleField.options = getRoleOptions()
        roleField.defaultValue = () => getDefaultRegistrationRole()
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Apply Collection & Global Overrides
    // ─────────────────────────────────────────────────────────────────────────
    let finalCollections = Array.from(mergedCollectionsMap.values())
    let finalGlobals: GlobalConfig[] = []

    // Apply collection overrides if provided
    if (options.collectionOverrides && Object.keys(options.collectionOverrides).length > 0) {
      const { applyCollectionOverrides } = await import('../core/overrides')
      finalCollections = await applyCollectionOverrides(
        finalCollections,
        options.collectionOverrides,
      )

      if ((options as any).debug) {
        const { logAppliedOverrides } = await import('../core/overrides')
        logAppliedOverrides(finalCollections, [], options.collectionOverrides, undefined)
      }
    }

    // Ensure all upload collections (core, customUploads, incoming host collections, overrides)
    // have unique upload filename deduplication hooks and media preview components applied
    config.collections = finalCollections.map((col) => {
      if (col.upload) {
        return withMediaPreview(withUniqueUploadFilename(col))
      }
      return col
    })

    // 9. Globals (Merge core Asaas globals + host globals)
    const existingGlobals = config.globals || []
    const hostCustomGlobals = options.globals || []
    const mergedGlobalsMap = new Map<string, GlobalConfig>()

    const resolvedLocales = (config.localization as any)?.locales || options.localization?.locales

    const asaasGlobalsList = getAsaasGlobals({
      header: options.header,
      footer: options.footer,
      locales: resolvedLocales,
    })

    const resolvedHeaderGlobalSlug = asaasGlobalsList[1]?.slug || 'header'
    const resolvedFooterGlobalSlug = asaasGlobalsList[2]?.slug || 'footer'
    config.custom = {
      ...(config.custom || {}),
      headerGlobalSlug: resolvedHeaderGlobalSlug,
      footerGlobalSlug: resolvedFooterGlobalSlug,
    }

    for (const glob of asaasGlobalsList) {
      mergedGlobalsMap.set(glob.slug, glob)
    }
    for (const glob of existingGlobals) {
      mergedGlobalsMap.set(glob.slug, glob)
    }
    for (const glob of hostCustomGlobals) {
      mergedGlobalsMap.set(glob.slug, glob)
    }

    finalGlobals = Array.from(mergedGlobalsMap.values())

    // Apply global overrides if provided
    if (options.globalOverrides && Object.keys(options.globalOverrides).length > 0) {
      const { applyGlobalOverrides } = await import('../core/overrides')
      finalGlobals = await applyGlobalOverrides(finalGlobals, options.globalOverrides)

      if ((options as any).debug) {
        const { logAppliedOverrides } = await import('../core/overrides')
        logAppliedOverrides([], finalGlobals, undefined, options.globalOverrides)
      }
    }

    // Apply field-level overrides if provided
    if (options.fieldOverrides && Object.keys(options.fieldOverrides).length > 0) {
      const { applyFieldOverrides } = await import('../core/overrides')
      const result = applyFieldOverrides(finalCollections, finalGlobals, options.fieldOverrides)
      finalCollections = result.collections
      finalGlobals = result.globals
      config.collections = finalCollections
    }

    config.globals = finalGlobals

    // 10. Endpoints (Merge core Asaas endpoints + host endpoints)
    const existingEndpoints = config.endpoints || []
    const hostCustomEndpoints = options.endpoints || []
    const endpointsMap = new Map<string, Omit<Endpoint, 'root'>>()

    for (const ep of asaasApiEndpoints) {
      endpointsMap.set(`${ep.method || 'get'}:${ep.path}`, ep)
    }
    for (const ep of existingEndpoints) {
      endpointsMap.set(`${ep.method || 'get'}:${ep.path}`, ep)
    }
    for (const ep of hostCustomEndpoints) {
      endpointsMap.set(`${ep.method || 'get'}:${ep.path}`, ep)
    }

    config.endpoints = Array.from(endpointsMap.values())

    // ── Module & Subsystem Activation State ─────────────────────────────────
    const isEcommerceDisabled =
      options.modules?.ecommerce === false || options.plugins?.ecommerce === false
    const isReservationsDisabled = options.modules?.reservations === false
    const isPaymentsDisabled = options.modules?.payments === false
    const isAnalyticsDisabled = options.modules?.analytics === false
    const isMarketingDisabled = options.plugins?.marketing === false
    const isGamificationDisabled = options.plugins?.gamification === false
    const isSocialDisabled = options.plugins?.social === false
    const isFormBuilderDisabled = options.plugins?.formBuilder === false
    const isCategorizationDisabled = options.plugins?.categorization === false
    const rawMultisitesPluginOpt = options.plugins?.multisites
    const rawMultisitesModuleOpt = options.modules?.multisites
    const isMultisitesDisabled =
      rawMultisitesModuleOpt === false ||
      rawMultisitesPluginOpt === false ||
      (rawMultisitesPluginOpt === undefined && rawMultisitesModuleOpt !== true) ||
      (typeof rawMultisitesPluginOpt === 'object' &&
        rawMultisitesPluginOpt !== null &&
        (rawMultisitesPluginOpt.enabled === false || rawMultisitesPluginOpt.disabled === true))
    const isMultisitesHidden =
      typeof rawMultisitesPluginOpt === 'object' &&
      rawMultisitesPluginOpt !== null &&
      rawMultisitesPluginOpt.hidden === true
    const rawLiveKitPluginOpt = options.plugins?.livekit
    const rawLiveKitModuleOpt = options.modules?.livekit
    const isLiveKitDisabled =
      rawLiveKitModuleOpt === false ||
      rawLiveKitPluginOpt === false ||
      (rawLiveKitPluginOpt === undefined && rawLiveKitModuleOpt !== true) ||
      (typeof rawLiveKitPluginOpt === 'object' &&
        rawLiveKitPluginOpt !== null &&
        (rawLiveKitPluginOpt.enabled === false || rawLiveKitPluginOpt.disabled === true))
    const isLiveKitHidden =
      typeof rawLiveKitPluginOpt === 'object' &&
      rawLiveKitPluginOpt !== null &&
      rawLiveKitPluginOpt.hidden === true

    // ── Resolve Content & Theme Module Options ──────────────────────────────
    const {
      resolveContentModuleOptions,
      resolveThemeModuleOptions,
      getContentHiddenCollections,
      getContentHiddenBlocks,
      getThemeHiddenGlobals,
    } = await import('../core/modules')

    // Import granular feature options
    const {
      resolveAnalyticsModuleOptions,
      resolveEcommerceModuleOptions,
      resolveReservationsModuleOptions,
      resolveAccountsModuleOptions,
      getAnalyticsHiddenCollections,
      getEcommerceHiddenCollections,
      getReservationsHiddenCollections,
      getDisabledWidgetSlugs,
      isAnalyticsModuleOptions,
      isEcommerceModuleOptions,
      isReservationsModuleOptions,
    } = await import('../core/features')

    const contentModuleOptions = resolveContentModuleOptions(options.modules?.content)
    const themeModuleOptions = resolveThemeModuleOptions(options.modules?.theme)

    // Resolve granular module options (supports both boolean and detailed config)
    // For analytics: check if it's our new AnalyticsModuleOptions (has 'features' key) vs AnalyticsPluginOptions
    const rawAnalytics = options.modules?.analytics
    const analyticsModuleOptions =
      typeof rawAnalytics === 'object' && rawAnalytics !== null && 'features' in rawAnalytics
        ? resolveAnalyticsModuleOptions(
            rawAnalytics as import('../core/features').AnalyticsModuleOptions,
          )
        : resolveAnalyticsModuleOptions(
            typeof rawAnalytics === 'boolean' ? rawAnalytics : undefined,
          )

    // For ecommerce: check if it's our new EcommerceModuleOptions (has 'features' key) vs EcommercePluginOptions
    const rawEcommerce = options.modules?.ecommerce
    const ecommerceModuleOptions =
      typeof rawEcommerce === 'object' && rawEcommerce !== null && 'features' in rawEcommerce
        ? resolveEcommerceModuleOptions(
            rawEcommerce as import('../core/features').EcommerceModuleOptions,
          )
        : resolveEcommerceModuleOptions(
            typeof rawEcommerce === 'boolean' ? rawEcommerce : undefined,
          )

    // For reservations: check if it's our new ReservationsModuleOptions (has 'features' key) vs ReservePluginConfig
    const rawReservations = options.modules?.reservations
    const reservationsModuleOptions =
      typeof rawReservations === 'object' &&
      rawReservations !== null &&
      'features' in rawReservations
        ? resolveReservationsModuleOptions(
            rawReservations as import('../core/features').ReservationsModuleOptions,
          )
        : resolveReservationsModuleOptions(
            typeof rawReservations === 'boolean' ? rawReservations : undefined,
          )

    const accountsModuleOptions = resolveAccountsModuleOptions(options.modules?.accounts)

    const isContentDisabled = !contentModuleOptions.enabled
    const isThemeDisabled = !themeModuleOptions.enabled

    // ── Configure Admin Slot Injection ──────────────────────────────────────
    if (options.adminSlots) {
      const { configureAdminSlots } = await import('../core/admin/slotRegistry')
      configureAdminSlots(options.adminSlots)
    }

    // Store resolved module options in config.custom for runtime access
    config.custom = {
      ...(config.custom || {}),
      contentModuleOptions,
      themeModuleOptions,
      analyticsModuleOptions,
      ecommerceModuleOptions,
      reservationsModuleOptions,
      accountsModuleOptions,
    }

    // Auto-collect items to hide based on disabled modules
    const moduleHiddenCollections: string[] = []
    const moduleHiddenGlobals: string[] = []
    const moduleHiddenBlocks: string[] = []
    const moduleHiddenWidgets: string[] = []

    // Get widgets to hide based on adminFeatures options
    if (options.adminFeatures) {
      const { resolveAdminFeaturesOptions } = await import('../core/features')
      const resolvedAdminFeatures = resolveAdminFeaturesOptions(options.adminFeatures)
      moduleHiddenWidgets.push(...getDisabledWidgetSlugs(resolvedAdminFeatures))
    }

    if (isEcommerceDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.ecommerce.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.ecommerce.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.ecommerce.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.ecommerce.widgets)
    } else if (ecommerceModuleOptions.enabled) {
      // Granular ecommerce hiding based on options
      moduleHiddenCollections.push(...getEcommerceHiddenCollections(ecommerceModuleOptions))
    }

    if (isReservationsDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.reservations.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.reservations.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.reservations.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.reservations.widgets)
    } else if (reservationsModuleOptions.enabled) {
      // Granular reservations hiding based on options
      moduleHiddenCollections.push(...getReservationsHiddenCollections(reservationsModuleOptions))
    }

    if (isPaymentsDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.payments.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.payments.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.payments.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.payments.widgets)
    }

    if (isAnalyticsDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.analytics.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.analytics.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.analytics.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.analytics.widgets)
    } else if (analyticsModuleOptions.enabled) {
      // Granular analytics hiding based on options
      moduleHiddenCollections.push(...getAnalyticsHiddenCollections(analyticsModuleOptions))
      // Hide analytics widgets based on feature flags
      if (analyticsModuleOptions.features?.liveVisitors === false) {
        moduleHiddenWidgets.push('live-visitors')
      }
      if (analyticsModuleOptions.features?.pageViews === false) {
        moduleHiddenWidgets.push('home-page-views')
      }
      if (analyticsModuleOptions.features?.geoTracking === false) {
        moduleHiddenWidgets.push('home-page-views-by-country')
      }
      if (analyticsModuleOptions.features?.deviceTracking === false) {
        moduleHiddenWidgets.push('home-page-views-by-device')
      }
      if (analyticsModuleOptions.features?.browserTracking === false) {
        moduleHiddenWidgets.push('home-page-views-by-browser')
      }
    }

    // Content module - use granular options for partial hiding
    if (isContentDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.content.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.content.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.content.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.content.widgets)
    } else {
      // Granular content hiding based on options
      moduleHiddenCollections.push(...getContentHiddenCollections(contentModuleOptions))
      moduleHiddenBlocks.push(...getContentHiddenBlocks(contentModuleOptions))
    }

    if (isMarketingDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.marketing.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.marketing.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.marketing.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.marketing.widgets)
    }

    if (isGamificationDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.gamification.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.gamification.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.gamification.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.gamification.widgets)
    }

    if (isSocialDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.social.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.social.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.social.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.social.widgets)
    }

    if (isFormBuilderDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.formBuilder.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.formBuilder.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.formBuilder.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.formBuilder.widgets)
    }

    if (isCategorizationDisabled) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.categorization.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.categorization.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.categorization.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.categorization.widgets)
    }

    // Theme module - use granular options for partial hiding
    if (isThemeDisabled) {
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.theme.globals)
    } else {
      // Granular theme hiding based on options
      moduleHiddenGlobals.push(...getThemeHiddenGlobals(themeModuleOptions))
    }

    if (isMultisitesDisabled || isMultisitesHidden) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.multisites.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.multisites.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.multisites.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.multisites.widgets)
    }

    if (isLiveKitDisabled || isLiveKitHidden) {
      moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.livekit.collections)
      moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.livekit.globals)
      moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.livekit.blocks)
      moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.livekit.widgets)
    }

    // Register theme templates if provided in module options
    if (themeModuleOptions.enabled && themeModuleOptions.templates) {
      registerThemeTemplates(themeModuleOptions.templates)
    }
    if (themeModuleOptions.enabled && (themeModuleOptions as any).fonts) {
      registerLocaleFonts((themeModuleOptions as any).fonts)
    }

    const isHeaderHidden =
      options.header === false ||
      (isGlobalConfig(options.header)
        ? options.header.admin?.hidden === true
        : options.header?.hidden === true || options.header?.enabled === false)
    if (isHeaderHidden) {
      moduleHiddenGlobals.push(resolvedHeaderGlobalSlug)
    }

    const isFooterHidden =
      options.footer === false ||
      (isGlobalConfig(options.footer)
        ? options.footer.admin?.hidden === true
        : options.footer?.hidden === true || options.footer?.enabled === false)
    if (isFooterHidden) {
      moduleHiddenGlobals.push(resolvedFooterGlobalSlug)
    }

    // Build unified checkers combining disabled module defaults + explicit developer options
    const shouldHideCollection = createHideChecker(
      moduleHiddenCollections,
      options.hideCollections,
      options.admin?.hideCollections,
      options.admin?.hiddenCollections,
    )

    const { isBlockHidden } = await import('../blocks/registry')
    const shouldHideBlock = createHideChecker(
      moduleHiddenBlocks,
      options.hideBlocks,
      options.admin?.hideBlocks,
      options.admin?.hiddenBlocks,
      (slug: string) => isBlockHidden(slug),
    )

    const shouldHideGlobal = createHideChecker(
      moduleHiddenGlobals,
      options.hideGlobals,
      options.admin?.hideGlobals,
      options.admin?.hiddenGlobals,
    )

    const shouldHideWidget = createHideChecker(moduleHiddenWidgets)

    // 11. Module: Payments
    if (!isPaymentsDisabled) {
      const paymentsOptions =
        typeof options.modules?.payments === 'object' ? options.modules.payments : {}
      config = await asaasPaymentsPlugin(paymentsOptions)(config)
    }

    // 12. Module: Analytics
    if (!isAnalyticsDisabled) {
      // Extract plugin options, filtering out our new AnalyticsModuleOptions properties
      const rawAnalyticsOpts = options.modules?.analytics
      const analyticsOptions: AnalyticsPluginOptions =
        typeof rawAnalyticsOpts === 'object' && rawAnalyticsOpts !== null
          ? // If it has 'features' key, it's our new format - use empty options for the plugin
            'features' in rawAnalyticsOpts
            ? {}
            : (rawAnalyticsOpts as AnalyticsPluginOptions)
          : {}
      config = await asaasAnalyticsPlugin(analyticsOptions)(config)
    }

    // 13. Module: Reservations
    if (!isReservationsDisabled) {
      const reservationsOption =
        (typeof options.plugins?.reservations !== 'undefined'
          ? options.plugins.reservations
          : options.modules?.reservations) ?? true

      let reservePluginInstance: Plugin
      if (typeof reservationsOption === 'function') {
        reservePluginInstance = createReservePlugin(reservationsOption)
      } else if (typeof reservationsOption === 'object' && reservationsOption !== null) {
        reservePluginInstance = createReservePlugin(reservationsOption)
      } else {
        reservePluginInstance = createReservePlugin()
      }
      config = await reservePluginInstance(config)
    }

    // 14. Bundled Standalone Plugins
    if (options.plugins?.categorization !== false) {
      const catMod: any = await import('@bunyaan/payload-categorization')
      const categorizationPlugin =
        catMod.categorizationPlugin || catMod.asaasCategorizationPlugin || catMod.default

      // Build the full default options object — exposes every CategorizationPluginOptions
      // knob so users can override any of them via the transform callback or object merge.
      const defaultCatOpts = {
        licenseKey: options.licenseKey,
        isAdmin: resolvedRoleChecks.isAdmin,
        isEditor: resolvedRoleChecks.isEditor,
        // Group the categories collection under the same admin group used across Asaas
        // (Content, unless the user explicitly overrides it).
        adminGroup:
          typeof options.plugins?.categorization === 'object' &&
          options.plugins.categorization !== null &&
          (options.plugins.categorization as any).adminGroup
            ? undefined // let the merge below win
            : 'Content',
        // Seed common root categories on first boot.  Downstream projects can override or
        // add to this list via `categorization: (defaults) => ({ ...defaults, rootCategories: [...] })`.
        rootCategories:
          typeof options.plugins?.categorization === 'object' &&
          options.plugins.categorization !== null &&
          (options.plugins.categorization as any).rootCategories
            ? undefined // let the merge below win
            : [
                { slug: 'posts', title: 'Blog Categories' },
                { slug: 'products', title: 'Product Categories' },
                { slug: 'services', title: 'Service Categories' },
                { slug: 'faqs', title: 'FAQ Categories' },
                ...(!isMarketingDisabled
                  ? [{ slug: 'newsletter', title: 'Newsletter Categories' }]
                  : []),
              ],
        // Icon uploads are off by default; users can opt in via
        // `categorization: { enableIconUploads: true, mediaCollection: 'media' }`.
        enableIconUploads: false,
        mediaCollection: 'icon-media',
        // REST API is off by default — opt in with `enableRestApi: true`.
        enableRestApi: false,
        // Allow full collection override passthrough.
        collections: undefined,
      }

      const catOpts =
        typeof options.plugins?.categorization === 'function'
          ? options.plugins.categorization(defaultCatOpts)
          : typeof options.plugins?.categorization === 'object' &&
              options.plugins.categorization !== null
            ? deepMerge(defaultCatOpts, options.plugins.categorization)
            : defaultCatOpts
      if (typeof categorizationPlugin === 'function') {
        config = await categorizationPlugin(catOpts)(config)
      }
    }

    if (options.plugins?.gamification !== false) {
      const gamMod: any = await import('@bunyaan/payload-gamifications')
      const gamificationPlugin =
        gamMod.gamificationPlugin || gamMod.asaasGamificationPlugin || gamMod.default

      const defaultTargetCollections = [
        ...(!isEcommerceDisabled ? ['products'] : []),
        ...(!isReservationsDisabled ? ['services'] : []),
      ]

      // Full default options — every GamificationPluginOptions key is represented so
      // developers can override any of them via transform callback or object merge.
      const defaultGamOpts = {
        licenseKey: options.licenseKey,
        isAdmin: resolvedRoleChecks.isAdmin,
        isEditor: resolvedRoleChecks.isEditor,
        // Asaas always uses 'users' as the auth collection; projects with a
        // different slug can override via: gamification: { usersCollection: 'customers' }
        usersCollection: 'users',
        // Social shares are recorded in the social plugin's 'social-shares' collection.
        // Override if your app uses a different collection for share tracking.
        sharesCollectionSlug: 'social-shares',
        // Allow badges to target specific products or services when mounted.
        targetCollections: defaultTargetCollections,
        // All four gamification collections are enabled by default.
        // Disable any with: gamification: { collections: { badgeMedia: false } }
        collections: {
          badges: true,
          badgeMedia: true,
          userActivityLogs: true,
          userBadgeProgress: true,
        },
        // Both REST endpoints are enabled by default.
        // POST /api/gamification/register  — register an activity event
        // GET  /api/gamification/user/:id  — fetch a user's badges & progress
        endpoints: {
          register: true,
          user: true,
        },
      }

      const gamOpts =
        typeof options.plugins?.gamification === 'function'
          ? options.plugins.gamification(defaultGamOpts)
          : typeof options.plugins?.gamification === 'object' &&
              options.plugins.gamification !== null
            ? deepMerge(defaultGamOpts, options.plugins.gamification)
            : defaultGamOpts

      if (typeof gamificationPlugin === 'function') {
        config = await gamificationPlugin(gamOpts)(config)
      }
    }

    if (options.plugins?.marketing !== false) {
      const mktMod: any = await import('@bunyaan/payload-marketing')
      const marketingPlugin =
        mktMod.marketingPlugin || mktMod.asaasMarketingPlugin || mktMod.default

      // Build the full default options — every MarketingPluginOptions key is
      // represented so users can override any of them via transform callback or object merge.
      const defaultMktOpts: MarketingPluginOptions = {
        licenseKey: options.licenseKey,
        // Role checks: use Asaas-configured role predicates
        isAdmin: resolvedRoleChecks.isAdmin,
        isEditor: resolvedRoleChecks.isEditor,
        // Collection slugs: Asaas uses 'users' and 'contacts' by default
        usersCollection: 'users',
        contactsCollection: 'contacts',
        // Static directory for contact media uploads (relative to plugin source)
        mediaStaticDir: undefined, // Use plugin default
        // Categories: enabled by default when @bunyaan/payload-categorization is available
        enableCategories: !isCategorizationDisabled,
        // Notification integrations: wire to @bunyaan/payload-realtime by default
        notifications:
          options.notifications ??
          ({
            sendEmailNotification: (template, to, content) =>
              sendEmailNotification(template, to, content),
            sendEmailForAdmins: (template, data) => sendEmailForAdmins(template, data),
          } satisfies MarketingNotifications),
        // Email template renderer: use Asaas branded template by default
        readEmailTemplate: options.readEmailTemplate ?? ((args) => readEmailTemplate(args)),
        // Announcement bar configuration
        announcement: options.announcement,
        // Component overrides
        components: {
          announcement: options.components?.announcement,
          counter: options.components?.counter,
          countdown: options.components?.countdown,
        },
        // Collection toggles: all enabled by default
        collections: {
          announcements: true,
          contactMedia: true,
          coupons: true,
          newsletters: true,
          subscribers: true,
        },
        // Block toggles: all enabled by default
        blocks: {
          adsense: true,
          subscription: true,
        },
        // Cookie consent: opt-in — consumers must set enabled: true to activate
        cookieConsent: { enabled: false },
      }

      const mktOpts =
        typeof options.plugins?.marketing === 'function'
          ? options.plugins.marketing(defaultMktOpts)
          : typeof options.plugins?.marketing === 'object' && options.plugins.marketing !== null
            ? deepMerge(defaultMktOpts, options.plugins.marketing)
            : defaultMktOpts
      if (typeof marketingPlugin === 'function') {
        config = await marketingPlugin(mktOpts)(config)
      }
    }

    if (options.plugins?.frontendEditor !== false) {
      const feMod: any = await import('@bunyaan/payload-frontend-editor')
      const frontendEditorPlugin =
        feMod.frontendEditorPlugin || feMod.asaasFrontendEditorPlugin || feMod.default

      // Build the full default options — every FrontendEditorPluginOptions key is
      // represented so users can override any of them via transform callback or object merge.
      const defaultFeOpts = {
        licenseKey: options.licenseKey,
        isAdmin: resolvedRoleChecks.isAdmin,
        isEditor: resolvedRoleChecks.isEditor,
        // Use the Asaas default collection slugs; projects with different slugs
        // can override via frontendEditor: { collections: { pages: 'my-pages' } }
        collections: {
          pages: 'pages',
          media: 'page-media',
        },
        // Asaas page blocks live inside the 'layout' field
        fields: {
          layout: 'layout',
        },
        // Rate limiting off by default — opt in with rateLimit: true or { maxRequests, windowMs }
        rateLimit: false as const,
        // CSRF protection off by default — opt in with csrfProtection: true
        csrfProtection: false as const,
        // Strip all HTML from inline-edited text values before persisting (safest default)
        sanitizeMode: 'stripHtml' as const,
        // No field allowlist by default — all validated paths are editable
        allowedFields: undefined,
        // Both endpoints enabled by default
        endpoints: {
          inlineEdit: true,
          inlineEditImage: true,
        },
      }

      const feOpts =
        typeof options.plugins?.frontendEditor === 'function'
          ? options.plugins.frontendEditor(defaultFeOpts)
          : typeof options.plugins?.frontendEditor === 'object' &&
              options.plugins.frontendEditor !== null
            ? deepMerge(defaultFeOpts, options.plugins.frontendEditor)
            : defaultFeOpts
      if (typeof frontendEditorPlugin === 'function') {
        config = await frontendEditorPlugin(feOpts)(config)
      }
    }

    const socialOption = options.plugins?.social
    if (socialOption !== false) {
      const socialMod: any = await import('@bunyaan/payload-social')
      const plugin = socialMod.socialPlugin ?? socialMod.payloadSocialPlugin ?? socialMod.default
      const { canReviewPurchasedProduct } = await import('../ecommerce/access/canReviewProduct')
      const { canReviewBookedService } = await import('../reservations/access/canReviewService')

      // ── Full default config — every SocialPluginConfig key is represented ──
      // Developers can override any of these via the transform callback or a
      // partial object merge (see AsaasPluginOptions.plugins.social JSDoc).
      const defaultSocial = {
        // ── Target collections ──────────────────────────────────────────────
        // Each entry enables social features on a collection by its slug.
        // Add more slugs to extend coverage to custom collections.
        collections: {
          // Blog / CMS posts
          posts: {
            likes: true,
            dislikes: true,
            favourites: true,
            ratings: true,
            reviews: true,
            replies: getAdminAccessRoles(),
            readReviews: 'public' as const,
            allowMultipleReviews: false,
            shares: 'public' as const,
          },
          // eCommerce products
          products: {
            likes: true,
            dislikes: true,
            favourites: true,
            ratings: canReviewPurchasedProduct,
            reviews: canReviewPurchasedProduct,
            replies: getAdminAccessRoles(),
            readReviews: 'public' as const,
            allowMultipleReviews: false,
            shares: 'public' as const,
          },
          // Reservation services
          services: {
            likes: true,
            dislikes: true,
            favourites: true,
            ratings: canReviewBookedService,
            reviews: canReviewBookedService,
            replies: getAdminAccessRoles(),
            readReviews: 'public' as const,
            allowMultipleReviews: false,
            shares: 'public' as const,
          },
        },

        // ── Rating system ───────────────────────────────────────────────────
        // max: maximum score; step: 1 = whole numbers, 0.5 = half-stars
        // icon: UI hint for frontend icon set ('star' | 'heart' | 'thumb' | 'flame')
        rating: {
          max: 5,
          step: 1,
          icon: 'star',
        },

        // ── Review media uploads ────────────────────────────────────────────
        // Requires an existing upload-enabled collection named 'review-media'.
        // Override uploadCollection to point to your own media collection.
        // Set reviewMedia: false via transform callback to disable entirely.
        reviewMedia: {
          uploadCollection: 'review-media',
          allowedMimeTypes: ['image/*', 'video/*'],
          maxFiles: 5,
          maxFileSize: 10 * 1024 * 1024, // 10 MB
        },

        // ── Review moderation ───────────────────────────────────────────────
        // true  → reviews require admin approval before going public
        // false → reviews are immediately visible
        reviewModeration: true,

        // ── Review reactions (like/dislike on reviews & replies) ────────────
        enableReviewReactions: false,

        // ── Admin panel ─────────────────────────────────────────────────────
        adminControls: true, // Show the Social Settings global
        adminGroup: 'Social', // Sidebar group label

        // ── Users collection ────────────────────────────────────────────────
        usersCollectionSlug: 'users',

        // ── Testimonials ────────────────────────────────────────────────────
        // URL to the frontend page hosting <TestimonialForm>.
        // Defaults to /submit-testimonial on the configured server URL.
        testimonialFormUrl:
          process.env.TESTIMONIAL_FORM_URL ||
          `${process.env.NEXT_PUBLIC_SERVER_URL || ''}/submit-testimonial`,

        // ── Collection slug overrides ───────────────────────────────────────
        // All default to 'social-<name>' (e.g. 'social-likes').
        // Only set if you need to rename the Payload collections.
        collectionSlugs: {
          likes: 'social-likes',
          dislikes: 'social-dislikes',
          favourites: 'social-favourites',
          ratings: 'social-ratings',
          reviews: 'social-reviews',
          replies: 'social-replies',
          shares: 'social-shares',
          testimonials: 'social-testimonials',
        },

        // ── Disabled flag ───────────────────────────────────────────────────
        // false → fully active (default)
        // true  → collections/fields still registered for schema consistency,
        //         but no endpoints, hooks, or admin UI are mounted
        disabled: false,

        // ── Admin check ─────────────────────────────────────────────────────
        // Propagate Asaas's unified isAdmin predicate so the social plugin
        // honours the same role system as the rest of the platform.
        // Note: @bunyaan/payload-social expects `({ req }) => boolean`, whereas
        // resolvedRoleChecks.isAdmin takes `(user) => boolean`.
        isAdmin: ({ req }: { req?: { user?: unknown } }) =>
          resolvedRoleChecks.isAdmin(req?.user as any),

        // ── Callbacks ──────────────────────────────────────────────────────
        // All callbacks receive the PayloadRequest plus relevant context.
        // Override specific handlers to trigger side-effects (emails, points, etc.)
        // callbacks: {
        //   onReviewSubmitted: async ({ req, review }) => { ... },
        //   onReviewStateChanged: async ({ req, review, previousStatus }) => { ... },
        //   onLiked: async ({ req, like }) => { ... },
        //   onUnliked: async ({ req, targetCollection, targetDoc }) => { ... },
        //   onDisliked: async ({ req, dislike }) => { ... },
        //   onUndisliked: async ({ req, targetCollection, targetDoc }) => { ... },
        //   onRatingSubmitted: async ({ req, rating }) => { ... },
        //   onRatingUpdated: async ({ req, rating }) => { ... },
        //   onReplySubmitted: async ({ req, reply }) => { ... },
        //   onReviewDeleted: async ({ req, reviewId, targetCollection, targetDoc }) => { ... },
        //   onShared: async ({ req, share }) => { ... },
        // },
      }

      const socialConfig =
        typeof socialOption === 'function'
          ? socialOption(defaultSocial as any)
          : typeof socialOption === 'object' && socialOption !== null
            ? deepMerge(defaultSocial, socialOption)
            : defaultSocial

      if (typeof plugin === 'function') {
        config = await plugin(socialConfig as any)(config)
        const { testimonialsPlugin } = await import('../testimonials/testimonialsPlugin')
        config = await testimonialsPlugin(config)
      }
    }

    if (options.plugins?.realtime !== false) {
      const realtimeMod: any = await import('@bunyaan/payload-realtime')
      const realtimePlugin = realtimeMod.realtimePlugin || realtimeMod.default
      const { defaultEmailTranslations } = await import('../notifications/emails/emailContent')
      const { getAsaasEmailTemplate } = await import('../notifications/emails/readEmailTemplate')
      const {
        asaasDefaultNotificationTemplates,
        asaasAdminNotificationsConfig,
        asaasEventsList,
        asaasSiteInfoResolver,
      } = await import('../notifications/templates/defaultTemplates')
      const asaasTemplate = getAsaasEmailTemplate()

      // Build the full default options — every RealtimePluginOptions key is
      // represented so developers can override any of them via transform callback or object merge.
      const defaultRealtime: RealtimePluginOptions = {
        licenseKey: options.licenseKey,
        // Propagate Asaas's unified role predicate so notification access control,
        // private-admin channels, and admin broadcasts use the same role system.
        isAdmin: (user) =>
          resolvedRoleChecks.isAdmin(user as Parameters<typeof resolvedRoleChecks.isAdmin>[0]),
        dateDisplay: resolvedAdminDateDisplay,
        emailTemplate: asaasTemplate || undefined,
        emailContent: defaultEmailTranslations,
        templates: asaasDefaultNotificationTemplates,
        events: asaasEventsList,
        adminEvents: asaasAdminNotificationsConfig,
        siteInfoResolver: asaasSiteInfoResolver,

        // ── Collection hook subscriptions ─────────────────────────────────
        // Empty by default — developers opt in per collection
        collections: {},

        // ── Collection slugs ──────────────────────────────────────────────
        // Matches Asaas's standard users collection slug
        usersCollection: 'users',

        // ── Settings global slug ──────────────────────────────────────────
        settingsGlobal: 'notification-settings',

        // ── Admin group ───────────────────────────────────────────────────
        adminGroup: { en: 'Notifications', ar: 'الإشعارات' },

        // ── Endpoint configuration ────────────────────────────────────────
        // Mount under /ws by default (/api/ws/auth, /api/ws/connections, etc.)
        endpoints: {
          prefix: '/ws',
          connections: true,
          auth: true,
          channels: true,
          webhooks: true,
          adminAlert: true,
        },

        // ── Channel toggles ───────────────────────────────────────────────
        // All channels enabled; developers can disable channels they don't need
        channels: {
          email: true,
          sms: true,
          realtime: true,
          push: true,
          whatsapp: true,
          telegram: true,
          apprise: true,
          database: true,
          alert: true,
        },

        // ── Collection injection toggles ──────────────────────────────────
        injectCollections: {
          notificationPreferences: true,
          realtimeLogs: true,
          alerts: true,
          pushSubscriptions: true,
        },

        // ── Persistent Alerts options ─────────────────────────────────────
        alerts: {
          slug: 'alerts',
          relatedCollections: [
            'contacts',
            'orders',
            'transactions',
            'subscriptions',
            'services',
            'reservations',
            'pages',
            'posts',
            'social-testimonials',
          ],
        },
      }

      const realtimeOptions =
        typeof options.plugins?.realtime === 'function'
          ? options.plugins.realtime(defaultRealtime)
          : typeof options.plugins?.realtime === 'object' && options.plugins.realtime !== null
            ? deepMerge(defaultRealtime, options.plugins.realtime)
            : defaultRealtime
      if (typeof realtimePlugin === 'function') {
        config = await realtimePlugin(realtimeOptions)(config)
      }
    }

    // AI Plugin (@bunyaan/payload-ai)
    if (options.plugins?.ai !== false) {
      const aiMod: any = await import('@bunyaan/payload-ai')
      const aiPluginFn = aiMod.aiPlugin ?? aiMod.default
      const aiRegisterTools = aiMod.registerAITools

      if (typeof aiPluginFn === 'function') {
        // ── Register domain-specific AI tools ─────────────────────────────
        // Use registerAITools (the plugin's official API) instead of mutating
        // config.custom directly — this is safe to call before aiPlugin mounts.
        const domainTools = [
          ...(!isEcommerceDisabled ? ecommerceAITools : []),
          ...contentAITools,
          ...(!isReservationsDisabled ? reservationsAITools : []),
          ...(!isAnalyticsDisabled ? analyticsAITools : []),
        ]
        if (domainTools.length > 0 && typeof aiRegisterTools === 'function') {
          config = aiRegisterTools(config, domainTools)
        }

        // ── Build default options for this Asaas installation ────────────
        const defaultAIOptions = buildAsaasAIDefaults(options, {
          isEcommerceDisabled,
          isReservationsDisabled,
          isAnalyticsDisabled,
          isContentDisabled,
        })

        const aiOption = options.plugins?.ai

        // ── Merge developer-provided AI options with Asaas defaults ──────
        // Deep-merge dataAccess so developer additions EXTEND the defaults
        // rather than replacing them. All other top-level options are
        // applied as overrides on top of the defaults.
        const aiOptions: AIPluginOptions = (() => {
          if (aiOption === true || aiOption === undefined) {
            return defaultAIOptions
          }
          if (typeof aiOption === 'function') {
            // Developer receives defaults and can return a fully custom config.
            return aiOption(defaultAIOptions)
          }
          // Object override: deep-merge dataAccess, shallow-merge the rest.
          const custom = aiOption as AIPluginOptions
          return {
            ...defaultAIOptions,
            ...custom,
            // platformName, isAdmin, canUseAI, canApprove always come from
            // Asaas defaults unless the developer explicitly overrides them.
            platformName: custom.platformName ?? defaultAIOptions.platformName,
            isAdmin: custom.isAdmin ?? defaultAIOptions.isAdmin,
            canUseAI: custom.canUseAI ?? defaultAIOptions.canUseAI,
            canApprove: custom.canApprove ?? defaultAIOptions.canApprove,
            dateDisplay: {
              ...(defaultAIOptions.dateDisplay ?? {}),
              ...(custom.dateDisplay ?? {}),
            },
            dataAccess: {
              ...defaultAIOptions.dataAccess,
              ...custom.dataAccess,
              // Merge collection access: developer entries override defaults;
              // default entries not overridden by developer are kept.
              collections: {
                ...(defaultAIOptions.dataAccess?.collections ?? {}),
                ...(custom.dataAccess?.collections ?? {}),
              },
              globals: {
                ...(defaultAIOptions.dataAccess?.globals ?? {}),
                ...(custom.dataAccess?.globals ?? {}),
              },
            },
          }
        })()

        config = await aiPluginFn(aiOptions)(config)
      }
    }

    // 15. Bundled Official Payload Plugins (dynamically configured with overrides)
    const officialPluginsOverrides = {
      ...(options.plugins || {}),
    }
    if (isEcommerceDisabled) {
      officialPluginsOverrides.ecommerce = false
    } else if (
      typeof options.modules?.ecommerce === 'object' ||
      typeof options.modules?.ecommerce === 'function'
    ) {
      officialPluginsOverrides.ecommerce = options.modules.ecommerce as any
    }
    if (isPaymentsDisabled) {
      officialPluginsOverrides.stripe = false
    }
    const officialPlugins = getPayloadOfficialPlugins(officialPluginsOverrides, {
      uploadCollections: [
        ...(options.uploadCollections || []),
        ...customUploads.map((c) => c.slug),
      ],
      defaultCurrency: options.defaultCurrency,
    })
    for (const plugin of officialPlugins) {
      config = await plugin(config)
    }

    const resolvedMultisitesRole: 'hub' | 'agent' | 'both' | undefined = await (async () => {
      if (isMultisitesDisabled) return undefined
      if (typeof rawMultisitesPluginOpt === 'object' && rawMultisitesPluginOpt !== null) {
        return rawMultisitesPluginOpt.role
      }
      if (typeof rawMultisitesPluginOpt === 'function') {
        try {
          const { buildAsaasMultisitesDefaults } =
            await import('../multisites/buildAsaasMultisitesDefaults')
          return rawMultisitesPluginOpt(buildAsaasMultisitesDefaults('agent'))?.role
        } catch {
          return undefined
        }
      }
      if (rawMultisitesPluginOpt === true || rawMultisitesModuleOpt === true) {
        return 'agent'
      }
      return undefined
    })()

    if (!config.cookiePrefix) {
      const derivedPayloadCookiePrefix = resolvePayloadCookiePrefix({
        explicitPrefix: config.cookiePrefix,
        envPrefix: process.env.PAYLOAD_COOKIE_PREFIX,
        multisitesRole: resolvedMultisitesRole,
        serverUrl:
          process.env.NEXT_PUBLIC_SERVER_URL || process.env.BETTER_AUTH_URL || getServerSideURL(),
      })
      if (derivedPayloadCookiePrefix) {
        config.cookiePrefix = derivedPayloadCookiePrefix
      }
    }

    // 16. Bundled 3rd-Party Plugins (dynamically configured with overrides)
    const ecosystemPlugins = getOtherPlugins(options.plugins, {
      uploadCollections: [
        ...(options.uploadCollections || []),
        ...customUploads.map((c) => c.slug),
      ],
      multisitesRole: resolvedMultisitesRole,
      defaultRegistrationRole: getDefaultRegistrationRole(),
    })
    for (const plugin of ecosystemPlugins) {
      config = await plugin(config)
    }

    // 17. Collection Activity & Audit Deletion Plugin
    const activityOption = options.plugins?.collectionActivity
    if (activityOption !== false) {
      const activityPluginInstance =
        typeof activityOption === 'function'
          ? createCollectionActivityPlugin(activityOption({}))
          : typeof activityOption === 'object' && activityOption !== null
            ? createCollectionActivityPlugin(activityOption)
            : createCollectionActivityPlugin()
      config = await activityPluginInstance(config)
    }

    // 17.5 Multisites Fleet Control Plane (@bunyaan/payload-multisites, opt-in)
    const multisitesOption =
      options.plugins?.multisites ?? (options.modules?.multisites === true ? true : false)
    if (!isMultisitesDisabled && multisitesOption !== false && multisitesOption !== undefined) {
      const msMod: any = await import('@bunyaan/payload-multisites')
      const msPluginFn = msMod.multisitesPlugin ?? msMod.default
      const { buildAsaasMultisitesDefaults } =
        await import('../multisites/buildAsaasMultisitesDefaults')
      const { attachAsaasMultisitesHooks } = await import('../multisites/asaasIncidentHooks')

      const requestedRole =
        typeof multisitesOption === 'object' && multisitesOption !== null
          ? multisitesOption.role
          : 'agent'
      const defaultMultisites = buildAsaasMultisitesDefaults(
        requestedRole,
        resolvedAdminDateDisplay,
      )

      const resolvedMultisites: MultisitesPluginOptions =
        multisitesOption === true
          ? defaultMultisites
          : typeof multisitesOption === 'function'
            ? multisitesOption(defaultMultisites)
            : {
                ...defaultMultisites,
                ...multisitesOption,
                isAdminUser: multisitesOption.isAdminUser ?? defaultMultisites.isAdminUser,
                canManageMultisites:
                  multisitesOption.canManageMultisites ?? defaultMultisites.canManageMultisites,
                dateDisplay: {
                  ...(defaultMultisites.dateDisplay ?? {}),
                  ...(multisitesOption.dateDisplay ?? {}),
                },
                agent: {
                  ...(defaultMultisites.agent ?? {}),
                  ...(multisitesOption.agent ?? {}),
                  sso: {
                    ...(defaultMultisites.agent?.sso ?? {}),
                    ...(multisitesOption.sso ?? {}),
                    ...(multisitesOption.agent?.sso ?? {}),
                    createSessionResponse:
                      multisitesOption.sso?.createSessionResponse ??
                      multisitesOption.agent?.sso?.createSessionResponse ??
                      defaultMultisites.agent?.sso?.createSessionResponse,
                  },
                },
                hub: {
                  ...(defaultMultisites.hub ?? {}),
                  ...(multisitesOption.hub ?? {}),
                },
              }

      const isResolvedMultisitesEnabled =
        resolvedMultisites &&
        resolvedMultisites.enabled !== false &&
        resolvedMultisites.disabled !== true

      if (isResolvedMultisitesEnabled) {
        if (resolvedMultisites.role === 'agent' || resolvedMultisites.role === 'both') {
          config = attachAsaasMultisitesHooks(config)
        }
        if (typeof msPluginFn === 'function') {
          config = await msPluginFn(resolvedMultisites)(config)
        }
        if (resolvedMultisites.hidden === true) {
          moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.multisites.collections)
          moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.multisites.globals)
          moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.multisites.widgets)
        }
      } else {
        moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.multisites.collections)
        moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.multisites.globals)
        moduleHiddenWidgets.push(...MODULE_VISIBILITY_MAPPINGS.multisites.widgets)
      }
    }

    // 17.6 LiveKit WebRTC (@bunyaan/payload-livekit, opt-in)
    const livekitExtraBlocks: Block[] = []
    const livekitOption =
      options.plugins?.livekit ?? (options.modules?.livekit === true ? true : false)
    if (!isLiveKitDisabled && livekitOption !== false && livekitOption !== undefined) {
      const lkMod: any = await import('@bunyaan/payload-livekit')
      const lkPluginFn = lkMod.livekitPlugin ?? lkMod.default
      const lkRoomBlock: Block | undefined = lkMod.liveRoomBlock
      const { buildAsaasLiveKitDefaults, attachAsaasLiveKitHooks } =
        await import('../livekit/asaasLivekitBridges')

      const defaultLiveKit = buildAsaasLiveKitDefaults()
      const autoCreateReservationRooms =
        typeof livekitOption === 'object' && livekitOption !== null
          ? livekitOption.autoCreateReservationRooms
          : undefined

      const resolvedLiveKit: LiveKitPluginOptions =
        livekitOption === true
          ? defaultLiveKit
          : typeof livekitOption === 'function'
            ? livekitOption(defaultLiveKit)
            : {
                ...defaultLiveKit,
                ...livekitOption,
                isAdmin: livekitOption.isAdmin ?? defaultLiveKit.isAdmin,
                isEditor: livekitOption.isEditor ?? defaultLiveKit.isEditor,
                hooks: {
                  ...(defaultLiveKit.hooks ?? {}),
                  ...(livekitOption.hooks ?? {}),
                },
              }

      const isResolvedLiveKitEnabled =
        resolvedLiveKit &&
        resolvedLiveKit.enabled !== false &&
        resolvedLiveKit.disabled !== true

      if (isResolvedLiveKitEnabled) {
        if (typeof lkPluginFn === 'function') {
          config = await lkPluginFn(resolvedLiveKit)(config)
        }
        config = attachAsaasLiveKitHooks(config, { autoCreateReservationRooms })
        if (lkRoomBlock) {
          livekitExtraBlocks.push(lkRoomBlock)
        }
        if (resolvedLiveKit.hidden === true) {
          moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.livekit.collections)
          moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.livekit.globals)
          moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.livekit.blocks)
        }
      } else {
        moduleHiddenCollections.push(...MODULE_VISIBILITY_MAPPINGS.livekit.collections)
        moduleHiddenGlobals.push(...MODULE_VISIBILITY_MAPPINGS.livekit.globals)
        moduleHiddenBlocks.push(...MODULE_VISIBILITY_MAPPINGS.livekit.blocks)
      }
    }

    // 18. Additional Host Plugins
    if (options.plugins?.additional && Array.isArray(options.plugins.additional)) {
      for (const plugin of options.plugins.additional) {
        config = await plugin(config)
      }
    }

    // 19. Apply Declarative Role Permissions + Collection & Global Access Control Overrides
    config = applyRolePermissions(config, getRoleDefinitions())

    const collectionAccessOverrides = {
      ...(options.access?.collections || {}),
      ...(options.collectionAccess || {}),
    }
    const globalAccessOverrides = {
      ...(options.access?.globals || {}),
      ...(options.globalAccess || {}),
    }

    if (
      Object.keys(collectionAccessOverrides).length > 0 ||
      Object.keys(globalAccessOverrides).length > 0
    ) {
      config = applyAccessOverrides(config, {
        collections: collectionAccessOverrides,
        globals: globalAccessOverrides,
      })
    }

    // 20. Apply Admin Visibility (Hide collections, globals, dashboard widgets, and filter/group page builder blocks)
    const roleVisibilityConfig = extractRoleVisibilityConfig(options)
    const normalizedRoles = normalizeRoleVisibilityConfig(roleVisibilityConfig)
    const roleVisibilityEvaluator =
      normalizedRoles.length > 0
        ? createRoleVisibilityEvaluator(normalizedRoles, getRoleChecks())
        : undefined

    if (config.collections) {
      config.collections = applyAdminVisibilityToCollections(
        config.collections,
        shouldHideCollection,
        shouldHideBlock,
        {
          blocks: options.blocks,
          pageBlocks: options.pageBlocks,
          extraBlocks: [
            ...(options.extraBlocks ?? []),
            ...livekitExtraBlocks.filter(
              (blk) => !(options.extraBlocks ?? []).some((e) => e?.slug === blk?.slug),
            ),
          ],
          blockGroups: options.blockGroups,
          defaultGroup: options.defaultBlockGroup || options.defaultGroup,
          overrides: options.overrides,
          blockOverrides: options.blockOverrides,
          components: options.components,
        },
        roleVisibilityEvaluator,
      )

      // Sync Register block `assignedRole` options with active roles and attach
      // server-side role confirmation hooks onto `pages` and `page-templates`.
      const syncBlockFieldsRecursive = (fields: any[], roleOpts = getRoleOptions()): void => {
        if (!Array.isArray(fields)) return
        for (const field of fields) {
          if (!field || typeof field !== 'object') continue
          if (field.type === 'blocks' && Array.isArray(field.blocks)) {
            syncRegisterBlockRoleOptions(field.blocks, roleOpts)
          }
          if (Array.isArray(field.fields)) {
            syncBlockFieldsRecursive(field.fields, roleOpts)
          }
          if (Array.isArray(field.tabs)) {
            for (const tab of field.tabs) {
              if (tab && Array.isArray(tab.fields)) {
                syncBlockFieldsRecursive(tab.fields, roleOpts)
              }
            }
          }
        }
      }

      const activeRoleOptions = getRoleOptions()
      config.collections = config.collections.map((col) => {
        if (col.slug !== 'pages' && col.slug !== 'page-templates') return col
        syncBlockFieldsRecursive(col.fields as any[], activeRoleOptions)
        const existingBeforeValidate = col.hooks?.beforeValidate || []
        const hasHook = existingBeforeValidate.includes(validateRegisterBlockRoleAssignmentsHook)
        return {
          ...col,
          hooks: {
            ...(col.hooks || {}),
            beforeValidate: hasHook
              ? existingBeforeValidate
              : [validateRegisterBlockRoleAssignmentsHook, ...existingBeforeValidate],
          },
        }
      })
    }

    if (config.globals) {
      config.globals = applyAdminVisibilityToGlobals(
        config.globals,
        shouldHideGlobal,
        roleVisibilityEvaluator,
      )
    }

    if (config.admin?.dashboard) {
      config.admin.dashboard = applyAdminVisibilityToDashboard(
        config.admin.dashboard,
        shouldHideWidget,
      )
    }

    // Ensure all collections with upload have unique upload filename deduplication,
    // media preview, and optional MEDIA_ROOT_FOLDER local staticDir scoping applied
    if (config.collections) {
      config.collections = config.collections.map((col) => {
        if (col.upload) {
          return withMediaRootStaticDir(withMediaPreview(withUniqueUploadFilename(col)))
        }
        return col
      })

      // Ensure eCommerce collections are strictly ordered in the admin sidebar and dashboard:
      // Products -> Orders -> Carts -> Variant Types -> Shipping Zones
      const customEcommerceOrder =
        options.ecommerceCollectionOrder ||
        options.modules?.ecommerceCollectionOrder ||
        (typeof options.modules?.ecommerce === 'object' && options.modules?.ecommerce !== null
          ? (options.modules.ecommerce as any)?.collectionOrder
          : undefined)
      config.collections = orderEcommerceCollections(config.collections, customEcommerceOrder)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 21. Polymorphic Payable Collections Registry, Triad forceSelect & Orders
    // ─────────────────────────────────────────────────────────────────────────
    const { mergePayableCollections, registerPayable, CUSTOM_PAYABLE_CONFIG_KEY } =
      await import('../payments/registry/payableRegistry')
    const { withPopulateProductVariantsEndpoint } =
      await import('../ecommerce/services/populateProductVariants.service')

    const mergedPayableCollections = mergePayableCollections(options.payable?.collections)

    if (config.collections) {
      const existingCollectionSlugs = new Set(config.collections.map((c) => c.slug))
      const activePayableSlugs = Object.keys(mergedPayableCollections).filter((slug) =>
        existingCollectionSlugs.has(slug),
      )
      const triadForceSelect = buildCurrencyTriadForceSelect()

      config.collections = config.collections.map((col) => {
        // Auto-apply 31-currency triad forceSelect to custom payable collections using payableFields()
        const payableCfg = mergedPayableCollections[col.slug]
        if (
          payableCfg &&
          !payableCfg.priceField &&
          col.slug !== 'products' &&
          col.slug !== 'services'
        ) {
          return {
            ...col,
            forceSelect: {
              ...((col as any).forceSelect || {}),
              ...triadForceSelect,
            },
          }
        }

        // Extend `orders.items` with polymorphic `payableItem` relationship & snapshot fields
        if (col.slug === 'orders' && activePayableSlugs.length > 0 && Array.isArray(col.fields)) {
          return {
            ...col,
            fields: col.fields.map((field: any) => {
              if (
                field?.name === 'items' &&
                field?.type === 'array' &&
                Array.isArray(field.fields)
              ) {
                const hasPayableField = field.fields.some((f: any) => f?.name === 'payableItem')
                if (hasPayableField) return field
                return {
                  ...field,
                  fields: [
                    ...field.fields,
                    {
                      name: 'payableItem',
                      type: 'relationship',
                      relationTo: activePayableSlugs,
                      label: 'Payable Item',
                    },
                    {
                      name: 'itemType',
                      type: 'text',
                      label: 'Item Type',
                    },
                    {
                      name: 'title',
                      type: 'text',
                      label: 'Item Title Snapshot',
                    },
                    {
                      name: 'unitAmount',
                      type: 'number',
                      label: 'Unit Price (Smallest Unit)',
                    },
                  ],
                }
              }
              return field
            }),
          }
        }

        if (!isEcommerceDisabled && col.slug === 'products') {
          return withPopulateProductVariantsEndpoint(col)
        }

        return col
      })
    }

    // Store resolved plugin options & payable registry seed on config.custom for downstream runtime access
    config.custom = {
      ...(config.custom || {}),
      asaasOptions: options,
      [CUSTOM_PAYABLE_CONFIG_KEY]: mergedPayableCollections,
    }

    // Bind per-Payload-instance WeakMap registry in Payload onInit
    const incomingOnInit = config.onInit
    config.onInit = async (payload) => {
      registerPayable(payload, mergedPayableCollections)

      // Wire non-blocking Multisites incident detector observers when Agent mode is active
      if (
        !isMultisitesDisabled &&
        (resolvedMultisitesRole === 'agent' || resolvedMultisitesRole === 'both')
      ) {
        try {
          const [
            {
              setActiveMultisitesAgentPayload,
              notifyMultisitesRateLimitRejection,
              notifyMultisitesCsrfRejection,
            },
            { registerRateLimitRejectionObserver },
            { registerCsrfRejectionObserver },
          ] = await Promise.all([
            import('../multisites/securityDetectorsBridge'),
            import('../core/middleware/rateLimiter'),
            import('../core/middleware/csrf'),
          ])
          setActiveMultisitesAgentPayload(payload)
          registerRateLimitRejectionObserver(({ ip, route }) => {
            notifyMultisitesRateLimitRejection({ ip, route }, payload)
          })
          registerCsrfRejectionObserver(({ ip, origin }) => {
            notifyMultisitesCsrfRejection({ ip, origin }, payload)
          })
        } catch {
          // Non-blocking: ignore if multisites bridge unavailable
        }
      }

      // Automatically heal legacy products list-view column preferences in payload-preferences
      try {
        const productPrefs = await payload.find({
          collection: 'payload-preferences' as any,
          where: { key: { equals: 'collection-products' } },
          depth: 0,
          limit: 100,
          overrideAccess: true,
        })
        for (const pref of productPrefs.docs as any[]) {
          const cols = pref.value?.columns
          if (Array.isArray(cols)) {
            let changed = false
            for (const col of cols) {
              if (
                col &&
                typeof col.accessor === 'string' &&
                /^(?:compareAtPriceIn|priceIn)[A-Z]{3}$/.test(col.accessor) &&
                col.active
              ) {
                col.active = false
                changed = true
              }
            }
            const storeCol = cols.find((c: any) => c.accessor === 'storePrice')

            if (!storeCol) {
              const titleIdx = cols.findIndex((c: any) => c.accessor === 'title')
              if (titleIdx >= 0) {
                cols.splice(titleIdx + 1, 0, { accessor: 'storePrice', active: true })
              } else {
                cols.push({ accessor: 'storePrice', active: true })
              }
              changed = true
            } else if (!storeCol.active) {
              storeCol.active = true
              changed = true
            }

            if (changed) {
              await payload.update({
                collection: 'payload-preferences' as any,
                id: pref.id,
                data: { value: pref.value },
                overrideAccess: true,
              })
            }
          }
        }
      } catch {
        // Non-critical preference normalization error; ignore safely
      }

      // Permanently purge legacy soft-deleted variants once hard-deletion (trash: false) is active
      try {
        const { purgeLegacyTrashedVariants } =
          await import('../ecommerce/utils/syncVariantVisibility')
        await purgeLegacyTrashedVariants(payload)
      } catch {
        // Non-critical: startup cleanup failures must not block app init
      }

      // Seed default page templates on startup (idempotent, non-critical)
      try {
        const { seedDefaultPageTemplates } = await import('../seed/seedDefaultPageTemplates')
        await seedDefaultPageTemplates(payload)
      } catch {
        // Non-critical: seed failures must not crash the app
      }

      // Wire up Marketing plugin's voucher currency configuration with Asaas's multi-currency
      // This enables vouchers to work with Asaas's Website Settings currency conversion modes
      if (options.plugins?.marketing !== false) {
        try {
          const [{ configureVoucherCurrency }, { createAsaasVoucherCurrencyConfig }] =
            await Promise.all([
              import('@bunyaan/payload-marketing'),
              import('../marketing/voucherCurrencyAdapter'),
            ])

          // Get the default currency from options or fall back to 'USD'
          const baseCurrency =
            options.defaultCurrency || process.env.ASAAS_DEFAULT_CURRENCY || 'USD'
          const currencyConfig = createAsaasVoucherCurrencyConfig(payload, baseCurrency)
          configureVoucherCurrency(currencyConfig)

          if (process.env.ASAAS_DEBUG === 'true') {
            console.log('[Asaas] Voucher currency configured:', {
              baseCurrency,
              hasExchangeRatesProvider: !!currencyConfig.getExchangeRates,
            })
          }
        } catch (error) {
          // Non-critical: voucher currency config failures must not crash the app
          // Vouchers will still work but only in base currency
          console.error('[Asaas] Failed to configure voucher currency:', error)
        }
      }

      if (typeof incomingOnInit === 'function') {
        await incomingOnInit(payload)
      }
    }

    // Ensure Payload's total multipart requestSizeLimit scales with fileSize & MAX_UPLOAD_FILESIZE_MB
    config.upload = applyAsaasUploadDefaults(config.upload)

    config = await lifecycleManager.executeAfterConfig(config)

    // Execute onReady hook (plugin is now fully initialized)
    await lifecycleManager.executeOnReady()

    return config
  }

export default asaasPlugin

// ── Sub-systems Re-exports ──────────────────────────────────────────────────
export * from '../licensing'
export * as core from '../core'
export { asaasPaymentsPlugin, asaasPaymentsPlugin as paymentsPlugin } from '../payments'
export {
  productToPayableItem,
  type ProductPayableOptions,
} from '../ecommerce/adapters/productToPayableItem'
export {
  serviceToPayableItem,
  type ServicePayableOptions,
} from '../reservations/adapters/serviceToPayableItem'
export { docToPayableItem } from '../payments/adapters/docToPayableItem'
export type {
  PayableItemType,
  PayableItem,
  ResolvePayableItemArgs,
  PaymentSuccessContext,
  PaymentRefundContext,
  PayableAvailabilityResult,
  PayableCollectionConfig,
  AsaasPayableOptions,
} from '../payments/types/payable'
export { asaasAnalyticsPlugin, asaasAnalyticsPlugin as analyticsPlugin } from '../analytics'
export {
  reservePlugin,
  reservePlugin as asaasReservePlugin,
  createReservePlugin,
  defaultReservePluginOptions,
  type ReservePluginOptions,
  type ReservePluginConfig,
} from '../reservations/reservePlugin'
export {
  collectionActivityPlugin,
  createCollectionActivityPlugin,
  trackDeletionHook,
  type CollectionActivityPluginOptions,
} from '../payload-config/plugins/collectionActivityPlugin'
export {
  getS3FileURL,
  createS3CollectionConfig,
  type S3CollectionOptions,
} from '../payload-config/plugins/payloadOfficial'

export {
  defineSocialCollection,
  defineRelatedItemsCollection,
  createSearchBeforeSync,
  createNotificationHook,
  createGamificationHook,
  type RelatedItemsCollectionConfig,
  type SearchSyncOptions,
  type NotificationHookOptions,
  type GamificationHookOptions,
} from './plugins/helpers'
// ── Custom Payload Schema Fields Re-exports ──────────────────────────────────
export * from './fields'
export * from '../core/media/createAsaasUploadCollection'
export {
  normalizeMediaRootFolder,
  getMediaRootFolder,
  applyMediaRootToPrefix,
  resolveDefaultS3Prefix,
  applyMediaRootToStaticDir,
  withMediaRootStaticDir,
} from '../core/media/mediaRootFolder'
export * from '../core/hooks/ensureUniqueUploadFilename'
export * from '../admin/components/media-preview'
export * from './adminVisibility'
export {
  orderEcommerceCollections,
  DEFAULT_ECOMMERCE_COLLECTION_ORDER,
} from '../ecommerce/collectionOrder'

// Content & Header/Footer Helpers Re-exports
export {
  buildHeaderGlobal,
  isGlobalConfig,
  type HeaderGlobalOptions,
  type HeaderGlobalOption,
} from '../content/globals/header/config'
export {
  buildFooterGlobal,
  type FooterGlobalOptions,
  type FooterGlobalOption,
} from '../content/globals/footer/config'
export {
  revalidateHeader,
  createRevalidateGlobalHook,
} from '../content/globals/header/hooks/revalidateHeader'
export { revalidateFooter } from '../content/globals/footer/hooks/revalidateFooter'
export {
  getHeaderData,
  getFooterData,
  type AsaasHeaderData,
  type AsaasFooterData,
  type GetHeaderDataOptions,
  type GetFooterDataOptions,
} from '../content/helpers'
export { AsaasHeader, AsaasFooter, HeaderClient, FooterClient } from './content'

// ── Block Page Builder Engine & Registry Re-exports ──────────────────────────
export {
  createBlock,
  groupBlocks,
  resolvePageBlocks,
  DEFAULT_BLOCK_GROUPS,
  BLOCK_SLUG_ALIASES,
  getSlugCandidates,
  registerBlockComponent,
  registerBlockComponents,
  findBlockComponent,
  customBlockRegistry,
  type BlockConfigOptions,
  type CreateBlockOptions,
  type ResolvePageBlocksOptions,
  type BlockGroup,
  type BlockOverride,
  type AsaasComponentOverrides,
} from './blocksRegistry'
export {
  RenderBlocks,
  defaultBlockComponents,
  type RenderBlocksProps,
} from '../essentials/RenderBlocks'
export {
  SingleProduct,
  SingleProductBlockConfig,
  SingleProductBlock,
  type SingleProductBlockProps,
} from './ecommerce'
export {
  SingleService,
  SingleServiceBlockConfig,
  SingleServiceBlock,
  type SingleServiceBlockProps,
} from './reservations'
export {
  SinglePost,
  SinglePostBlockConfig,
  SinglePostBlock,
  type SinglePostBlockProps,
} from './content'
export {
  resolveSourcePage,
  type ResolveSourcePageOptions,
} from '../content/services/resolveSourcePage.service'
export {
  resolvePageTemplate,
  type ResolvePageTemplateOptions,
  type ResolvedPageTemplateResult,
} from '../content/services/resolvePageTemplate.service'

// ── Rich Text Editor (Lexical) Subsystem Re-exports ──────────────────────────
export {
  buildLexicalEditor,
  defaultLexical,
  DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS,
  DEFAULT_LEXICAL_BLOCKS,
  DEFAULT_LEXICAL_INLINE_BLOCKS,
  resolveLexicalBlocks,
  resolveLexicalInlineBlocks,
  type RichTextEditorOptions,
} from '../payload-config/plugins/defaultLexical'
export {
  registerRichTextBlockConverter,
  registerRichTextBlockConverters,
  customRichTextConverters,
} from '../content/blocks/richtext/converters'
export { RichTextRenderer } from '../content/blocks/richtext/RichTextRenderer'

// ── Accounts & Forbidden Usernames Security Re-exports ──────────────────────────
export {
  defaultForbiddenUsernames,
  resolveForbiddenUsernames,
  getForbiddenUsernames,
  isForbiddenUsername,
  validateUsername,
  validateUsernameField,
  validateUsernameHook,
  setForbiddenUsernamesOverride,
  resetForbiddenUsernamesOverride,
  type ForbiddenUsernamesOption,
  type ForbiddenUsernamesDetailedOption,
  adminResetPasswordAction,
  setUserPasswordAction,
} from '../accounts'
export { MustResetPasswordGuard } from '../auth'

// ── UI Components & Helpers Re-exports ───────────────────────────────────────
export {
  AsaasButton,
  buttonVariants,
  ImageMedia,
  AsaasIcon,
  SearchBar,
  Pagination,
  PaginationControls,
  PaginationSkeleton,
  PaginationPageRange,
  CategoryFilter,
  SelectFilter,
  MyFavouritesFilter,
  useSearch,
  useDebounce,
  SiteSearch,
  HeaderSearch,
  performSearchAction,
  SearchResultsView,
  SearchResultCard,
  type SearchResultsViewProps,
  type SearchResultCardProps,
  type SiteSearchProps,
  type HeaderSearchProps,
  type PerformSearchParams,
} from '../ui'

// ── Pagination & Filter Subsystem Re-exports ─────────────────────────────────
export {
  PaginatedCollection,
  usePagination,
  fetchPaginated,
  buildCollectionWhereQuery,
  type PaginatedCollectionProps,
  type UsePaginationOptions,
  type UsePaginationReturn,
  type FetchPaginatedOptions,
  type PaginatedResult,
  type CollectionWhereQueryOptions,
  type PaginationItemRenderer,
  type PaginationFilterConfig,
} from './pagination'

// ── Categorization Subsystem Re-exports ──────────────────────────────────────
export {
  categorizationPlugin,
  categoryField,
  categoryFieldWithRoot,
  createRootSlugFilter,
  Categories as CategoriesCollection,
  CategoriesHierarchyView,
  CategorySelectField,
  tagField,
  Tags as TagsCollection,
  TagField,
} from './categorization'

// ── Ecosystem Companion Plugins Re-exports ───────────────────────────────────
export {
  importExportPlugin,
  importExportPluginOptions,
  sentryPlugin,
  sentryPluginOptions,
  Sentry,
  mcpPlugin,
  mcpPluginOptions,
  type ImportExportPluginOptions,
  type ImportExportPluginOverrides,
  type SentryPluginOptions,
  type SentryPluginOverrides,
  type McpPluginOptions,
  type McpPluginOverrides,
} from './plugins'
export { socialPlugin, payloadSocialPlugin } from './social'
export { gamificationPlugin } from './gamifications'
export { frontendEditorPlugin } from './frontendEditor'
export { marketingPlugin, asaasMarketingPlugin } from './marketing'
export { realtimePlugin } from '../notifications'

// ── Testimonials Subsystem Re-exports ─────────────────────────────────────────
export {
  testimonialsPlugin,
  submitTestimonialAction,
  getTestimonialsAction,
  notifyAdminOnTestimonialSubmitted,
  verifyTestimonialEndpoint,
  SubmitTestimonialBlockConfig,
  type SubmitTestimonialResult,
  type TestimonialData,
  type TestimonialFormProps,
  type SubmitTestimonialViewProps,
} from '../testimonials'

// ── Roles & Access Control Re-exports ─────────────────────────────────────────
export {
  Roles,
  BASE_ROLES,
  type BaseRole,
  type RoleOption,
  extendRoles,
  registerRoles,
  getRoles,
  getRegisteredRoles,
  getRoleOptions,
  resetRoles,
  hasRole,
  hasAnyRole,
  hasAllRoles,
  isUserInRole,
  allowRoles,
  allowRoleAccess,
  humanizeRoleLabel,
  canAccessAdmin,
  configureRoleChecks,
  getRoleChecks,
  getAdminAccessRoles,
  canRoleAccessAdmin,
  defineRole,
  defineAuthConfig,
  registerRoleDefinitions,
  getRoleDefinition,
  getRoleDefinitions,
  isRegisteredRole,
  getDefaultRegistrationRole,
  setDefaultRegistrationRole,
  isAuthenticatedUser,
  defaultIsAdmin,
  defaultIsEditor,
  defaultIsMember,
  isAdmin,
  isEditor,
  isMember,
  isAuthenticated,
  type AsaasRoleCheck,
  type AsaasRoleUser,
  type UserWithRole,
  type Role,
  type RoleOperation,
  type GlobalRoleOperation,
  type RoleCollectionPermission,
  type RoleGlobalPermission,
  type RoleInheritance,
  type RoleDefinition,
  type ResolvedRoleDefinition,
  type AuthRolesOption,
  type AsaasAuthConfig,
  type ResolvedRoleChecks,
  type ConfigureRoleChecksOptions,
  applyAccessOverrides,
  applyRolePermissions,
  type CollectionAccessOverride,
  type GlobalAccessOverride,
  type AccessOverridesConfig,
} from '../auth'

// ── Theme Subsystem Re-exports ───────────────────────────────────────────────
export {
  useTheme,
  ThemeProvider,
  HeaderThemeProvider,
  useHeaderTheme,
  ThemeVariables,
  ThemeToggle,
  ThemeSelector,
  InitTheme,
  getThemeData,
  resolveThemeData,
  resolveThemeColors,
  buildThemePalette,
  buildThemeButtons,
  resolveThemeTypography,
  resolveThemeMode,
  palettes,
  registerThemeTemplate,
  registerThemeTemplates,
  getThemeTemplate,
  getThemeTemplates,
  hasThemeTemplate,
  resetThemeTemplates,
  normalizeThemeColors,
  cleanHex,
  type PaletteEntry,
  type ThemeTemplate,
  type ThemeTemplateInput,
  type ThemeSemanticColors,
  type ThemeColorTuple,
  type Theme5ColorTuple,
  type ThemeColorInput,
  type ThemeMode,
  type ThemePalette,
  type ThemeContextType,
  type ButtonVariantName,
  type ButtonVariantStyle,
  type ButtonThemeConfig,
  type ThemeTypography,
  type ResolvedThemeMode,
  buildThemeGlobal,
  buildPresetFontFields,
  ARABIC_PRESET_FONTS,
  LATIN_PRESET_FONTS,
  ALL_PRESET_FONTS,
  registerLocaleFonts,
  getRegisteredLocaleFonts,
  getLocaleFontFamily,
  resetLocaleFonts,
  deriveFamilyFromGoogleUrl,
  type LocaleFontConfig,
  type LocaleFontInput,
  type ThemeGlobalData,
  type ThemeVariablesProps,
  type GetThemeDataOptions,
} from '../theme'

// ── Admin Components & Dashboard Widgets Customization Re-exports ─────────────
export {
  RelationalMediaPreview,
  RelationalMediaPreviewClient,
  relationalMediaPreviewField,
  type RelationalMediaPreviewFieldOptions,
  registerQuickAction,
  registerQuickActions,
  getRegisteredQuickActions,
  resetQuickActions,
  registerQuickStat,
  registerQuickStats,
  getRegisteredQuickStats,
  resetQuickStats,
  resolveLocalizedLabel,
  type QuickActionItem,
  type QuickStatItem,
  type QuickStatDetail,
  type DashboardWidgetCustomizations,
} from '../admin'

// ── Seeding & Platform Initial Data Re-exports ───────────────────────────────
export {
  seedAll,
  runSeedCli,
  seedPages,
  seedMockData,
  seedInitialData,
  seedDemoContent,
  seedProducts,
  seedClinic,
  seedPosts,
  seedMedia,
  seedInitialDataEndpoint,
  type SeedPagesOptions,
  type SeedMockDataOptions,
  type MockSeedResult,
  type SeedAllOptions,
  type MasterSeedResult,
  type SeedResult,
  type DemoSeedResult,
  type SeedProductsOptions,
  type SeedClinicOptions,
  type SeedPostsOptions,
  type SeedMediaOptions,
} from './seed'

// ── Error Classes & Validation (P0 Security) ─────────────────────────────────
export {
  // Error Classes
  AsaasError,
  AsaasConfigurationError,
  AsaasAuthorizationError,
  AsaasValidationError,
  AsaasPaymentError,
  AsaasLicenseError,
  AsaasRateLimitError,
  AsaasErrorCodes,
  // Error Utilities
  getErrorMessage,
  withAsaasErrorHandling,
  isAsaasErrorOfType,
  // Error Types
  type AsaasErrorCode,
  type AsaasErrorContext,
} from '../core/errors'

export {
  // Validation Functions
  validateAsaasOptions,
  assertValidAsaasOptions,
  formatZodErrors,
  createLazyValidator,
  validateOption,
  // Schema & Types
  AsaasPluginOptionsSchema,
  type OptionsValidationResult,
  type AsaasPluginOptionsInput,
  type AsaasPluginOptionsOutput,
} from '../core/validation/optionsSchema'

// ── Rate Limiting Middleware (P0 Security) ───────────────────────────────────
export {
  // Core Rate Limiting
  checkRateLimit,
  consumeRateLimit,
  resetRateLimit,
  configureRateLimiter,
  setRateLimitStore,
  // Rate Limiter Factory
  createRateLimiter,
  RateLimiters,
  // Action & Handler Wrappers
  rateLimitAction,
  rateLimitedHandler,
  withRateLimit,
  // Utilities
  getClientIp,
  defaultKeyGenerator,
  getRateLimitHeaders,
  // Store Implementations
  InMemoryRateLimitStore,
  // Types
  type RateLimitResult,
  type RateLimitOptions,
  type RateLimitStore,
  type RateLimiterConfig,
} from '../core/middleware'

// ── CSRF Protection Middleware (P2 Security) ─────────────────────────────────
export {
  // Configuration
  configureCsrf,
  // Token Generation
  generateCsrfToken,
  generateCsrfTokenCookie,
  // Token Validation
  validateCsrfToken,
  requireCsrfToken,
  checkCsrfToken,
  // Request Helpers
  getCsrfTokenFromRequest,
  validateOrigin,
  // Action & Handler Wrappers
  csrfProtectedAction,
  csrfProtectedHandler,
  withCsrf,
  // Form Helpers
  getCsrfTokenForForm,
  createCsrfFetchOptions,
  // Types
  type CsrfTokenPayload,
  type CsrfValidationResult,
  type CsrfOptions,
  type CsrfConfig,
} from '../core/middleware'

// ── License Enforcement (P0 Security) ────────────────────────────────────────
export {
  // License Guards for Server Actions
  requireProFeature,
  withQuotaEnforcement,
  // Types
  type LicenseEnforcementMode,
  type LicenseEnforcementOptions,
} from '../licensing/LicenseManager'

// ── Lifecycle Hooks (P1) ─────────────────────────────────────────────────────
export {
  LifecycleManager,
  getLifecycleManager,
  resetLifecycleManager,
  composeHooks,
  envHook,
  withTiming,
  once,
  type LifecycleHooks,
  type LifecycleContext,
  type LifecyclePhase,
  type OnInitHook,
  type BeforeConfigHook,
  type AfterConfigHook,
  type OnReadyHook,
  type OnErrorHook,
} from '../core/lifecycle'

// ── Typed Action Results (P1) ────────────────────────────────────────────────
export {
  // Result Factory Functions
  success,
  failure,
  validationFailure,
  notFound,
  unauthorized,
  forbidden,
  rateLimited,
  // Result Transformation
  mapResult,
  mapResultAsync,
  chainResults,
  combineResults,
  // Error Handling Wrappers
  tryCatch,
  withErrorHandling,
  // Type Guards
  isSuccess,
  isFailure,
  hasErrorCode,
  hasFieldErrors,
  // Extraction Utilities
  unwrap,
  unwrapOr,
  unwrapOrElse,
  // Types
  type ActionResult,
  type ActionSuccess,
  type ActionFailure,
  type ActionResultWithLoading,
  type ActionPaginatedData,
  type PaginatedActionResult,
} from '../core/actions'

// ── Input Sanitization (P1) ──────────────────────────────────────────────────
export {
  // HTML Sanitization
  escapeHtml,
  unescapeHtml,
  sanitizeHtml,
  stripHtml,
  // String Sanitization
  sanitizeString,
  sanitizeSlug,
  sanitizeFilename,
  // Object Sanitization
  sanitizeObject,
  // SQL Escaping
  escapeSql,
  // Email & URL
  sanitizeEmail,
  sanitizeUrl,
  // Number Sanitization
  sanitizeInteger,
  sanitizeFloat,
  // Types
  type SanitizeHtmlOptions,
  type SanitizeStringOptions,
  type SanitizeObjectOptions,
} from '../core/sanitize'

// ── Debug Mode & Logging (P2) ────────────────────────────────────────────────
export {
  // Logger Factory
  createLogger,
  AsaasLogger,
  // Configuration
  configureDebug,
  getDebugConfig,
  isDebugEnabled,
  // Log Management
  getLogEntries,
  clearLogEntries,
  exportLogs,
  // Pre-configured Loggers
  coreLogger,
  configLogger,
  authLogger,
  paymentsLogger,
  licenseLogger,
  rateLimitLogger,
  lifecycleLogger,
  // Debug Utilities
  logConfigSummary,
  logInitializationTiming,
  getDebugPanelData,
  withDebugLogging,
  debugAssert,
  // Types
  type LogLevel,
  type LogEntry,
  type DebugOptions,
  type DebugConfig,
} from '../core/debug'

// ── Plugin Composition Helpers (P2) ──────────────────────────────────────────
export {
  // Deep Merge
  deepMergeOptions,
  mergeOptions,
  // Preset System
  registerPreset,
  getPreset,
  getPresets,
  clearPresets,
  resolvePreset,
  applyPresets,
  // Builder Pattern
  createOptionsBuilder,
  // Collection & Global Extension
  extendCollection,
  extendGlobal,
  extendBlock,
  // Plugin Composition
  composePlugins,
  conditionalPlugin,
  envBasedPlugin,
  // Configuration Factories
  createConfigFactory,
  defineFeatures,
  // Validation
  createValidator,
  // Types
  type DeepPartial,
  type OptionsMerger,
  type Preset,
  type OptionsBuilder,
  type PluginOptions,
  type RequireKeys,
  type OptionalKeys,
} from '../core/compose'

// ── Localization & Internationalization (i18n) ──────────────────────────────
export {
  registerLocales,
  getSupportedLocales,
  getLocaleConfig,
  getLocaleLabel,
  isRtlLocale,
  getLanguageSelectOptions,
  normalizeLocaleConfig,
  normalizeToLocaleCode,
  switchLocale,
  resetLocales,
  DEFAULT_LOCALES,
  RTL_LOCALES,
  type LocaleConfig,
} from '../core/utils/localeRegistry'
export { registerTranslations, getTranslations } from '../essentials/i18n'
export {
  getPayloadLocalization,
  mergePayloadLocalization,
  getPayloadI18n,
  mergePayloadI18n,
  payloadLocalization,
  payloadI18n,
  type CustomLocalizationOptions,
} from '../payload-config/localization.config'

// ── Storefront Currency & Context ───────────────────────────────────────────
export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from '../essentials/providers/Currency.provider'
export {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '../payments/currency/resolveItemPrice'
export {
  resolvePrice,
  type CurrencyConversionMode,
  type PriceUnavailableReason,
  type ResolvePriceInput,
  type ResolvePriceResult,
} from '../payments/currency/resolvePrice'
