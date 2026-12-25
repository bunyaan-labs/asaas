import type { Block, CollectionConfig, Field, GlobalConfig } from 'payload'
import {
  resolvePageBlocks,
  type ResolvePageBlocksOptions,
  type BlockConfigOptions,
} from './blocksRegistry'
import { Roles } from '../auth/roles'
import { getRoleChecks, type ResolvedRoleChecks, type AsaasRoleUser } from '../auth/roleChecks'

/**
 * Predicate to decide if a collection, global, or block slug should be hidden.
 * Supports:
 *  - Array of slugs: `['products', 'orders']`
 *  - Boolean mapping: `{ products: true, orders: false }`
 *  - Predicate function: `(slug, user?) => slug.startsWith('social-')`
 */
export type HidePredicate =
  string[] | Record<string, boolean> | ((slug: string, user?: any) => boolean)

/**
 * Role-based admin visibility configuration for a single role.
 */
export interface RoleAdminVisibilityOptions {
  /**
   * Optional custom matcher function to determine if a user has this role.
   * If omitted, the role is matched by name (case-insensitively, supporting kebab/snake/camel case),
   * or via Asaas's base role predicates (`isAdmin`, `isEditor`, `isMember`).
   */
  match?: (user: any) => boolean

  /**
   * Collections to hide from the admin panel for this role.
   * Can be an array of slugs, a boolean mapping, or a predicate function.
   * Example: `['orders', 'shipping-zones']`
   */
  hideCollections?: HidePredicate

  /**
   * Collections to show for this role (allowlist).
   * When specified, any collection NOT matching this predicate will be hidden from this role.
   * Example: `['posts', 'media', 'faqs']`
   */
  showCollections?: HidePredicate

  /**
   * Globals to hide from the admin panel for this role.
   * Can be an array of slugs, a boolean mapping, or a predicate function.
   * Example: `['payment-settings', 'analytics']`
   */
  hideGlobals?: HidePredicate

  /**
   * Globals to show for this role (allowlist).
   * When specified, any global NOT matching this predicate will be hidden from this role.
   */
  showGlobals?: HidePredicate
}

/**
 * Mapping of role names to visibility settings.
 * Accepts either:
 * - A HidePredicate directly (shorthand for hideCollections)
 * - A RoleAdminVisibilityOptions object
 *
 * Keys can be `'admin'`, `'editor'`, `'member'`, or any custom role (e.g. `'support_agent'`, `'moderator'`).
 */
export type RoleVisibilityMap = {
  admin?: HidePredicate | RoleAdminVisibilityOptions
  editor?: HidePredicate | RoleAdminVisibilityOptions
  member?: HidePredicate | RoleAdminVisibilityOptions
  [roleName: string]: HidePredicate | RoleAdminVisibilityOptions | undefined
}

/**
 * Full role-based visibility configuration object.
 */
export interface AdminRoleVisibilityConfig {
  /**
   * Per-role visibility definitions.
   * Keys can be 'admin', 'editor', or any custom role (e.g. 'support_agent', 'moderator').
   */
  roles?: RoleVisibilityMap

  /**
   * Convenience shorthand to hide collections by role.
   * Example: `{ admin: ['social-shares'], editor: ['users', 'orders'], support: ['posts'] }`
   */
  hideCollectionsByRole?: Record<string, HidePredicate>

  /**
   * Convenience shorthand to hide globals by role.
   * Example: `{ editor: ['payment-settings'] }`
   */
  hideGlobalsByRole?: Record<string, HidePredicate>
}

/**
 * Normalized internal representation of role visibility options.
 */
export interface NormalizedRoleVisibility {
  roleName: string
  match?: (user: any) => boolean
  hideCollectionsChecker?: (slug: string, user?: any) => boolean
  showCollectionsChecker?: (slug: string, user?: any) => boolean
  hideGlobalsChecker?: (slug: string, user?: any) => boolean
  showGlobalsChecker?: (slug: string, user?: any) => boolean
}

/**
 * Dynamic evaluator function for role-based entity visibility.
 * Returns true if the entity should be hidden for the given user, false otherwise.
 */
export type RoleVisibilityEvaluator = (
  slug: string,
  user: any,
  entityType: 'collection' | 'global',
) => boolean

export type PageBlocksConfigInput =
  Block[] | ((defaultBlocks: Block[]) => Block[]) | BlockConfigOptions | ResolvePageBlocksOptions

export interface ModuleVisibilityMapping {
  collections: string[]
  globals: string[]
  blocks: string[]
  widgets: string[]
}

/**
 * Authoritative mapping of subsystem modules and companion plugins to their
 * related collection slugs, global slugs, block slugs, and dashboard widgets.
 */
export const MODULE_VISIBILITY_MAPPINGS: Record<string, ModuleVisibilityMapping> = {
  ecommerce: {
    collections: [
      'products',
      'product-media',
      'productMedia',
      'orders',
      'shipping-zones',
      'shippingZones',
      'variantTypes',
      'variant-types',
      'variantOptions',
      'variant-options',
      'variants',
    ],
    globals: [],
    blocks: [
      'featuredProducts',
      'featured-products',
      'productCategories',
      'product-categories',
      'productPromoBanner',
      'product-promo-banner',
      'singleProductHero',
      'single-product-hero',
      'singleProduct',
      'single-product',
      'product',
      'checkout',
      'cart',
    ],
    widgets: ['revenue-stats'],
  },
  reservations: {
    collections: [
      'reservations',
      'services',
      'resources',
      'schedules',
      'service-media',
      'serviceMedia',
    ],
    globals: [],
    blocks: [
      'services-grid',
      'servicesGrid',
      'booking-wizard',
      'bookingWizard',
      'featured-service',
      'featuredService',
      'singleService',
      'single-service',
      'service',
    ],
    widgets: [],
  },
  payments: {
    collections: [
      'transactions',
      'refunds',
      'subscriptions',
      'stripe-connected-accounts',
      'mollie-connected-accounts',
    ],
    globals: ['payment-settings', 'paymentSettings'],
    blocks: [],
    widgets: [],
  },
  analytics: {
    collections: [
      'active-sessions',
      'activeSessions',
      'device-analytics',
      'deviceAnalytics',
      'browser-analytics',
      'browserAnalytics',
    ],
    globals: ['analytics'],
    blocks: [],
    widgets: [
      'quick-stats',
      'home-page-views',
      'home-page-views-by-country',
      'home-page-views-by-device',
      'home-page-views-by-browser',
      'live-visitors',
    ],
  },
  content: {
    collections: ['posts', 'post-media', 'postMedia', 'faqs', 'richtext-media', 'richtextMedia'],
    globals: [],
    blocks: [
      'heroCarousel',
      'hero-carousel',
      'heroVideo',
      'hero-video',
      'imageText',
      'image-text',
      'ctaBanner',
      'cta-banner',
      'faq',
      'featureCardsGrid',
      'feature-cards-grid',
      'logoCards',
      'logo-cards',
      'richTextEditor',
      'richtext-block',
      'richtext',
      'maintenance',
      'singlePost',
      'single-post',
      'post',
    ],
    widgets: [],
  },
  marketing: {
    collections: [
      'newsletters',
      'subscribers',
      'announcements',
      'coupons',
      'contact-media',
      'contactMedia',
    ],
    globals: [],
    blocks: [
      'adsenseBlock',
      'adsense',
      'adsense-block',
      'subscriptionBlock',
      'subscription',
      'subscription-block',
    ],
    widgets: [],
  },
  gamification: {
    collections: [
      'badges',
      'badge-media',
      'badgeMedia',
      'user-badge-progress',
      'userBadgeProgress',
      'user-activity-logs',
      'userActivityLogs',
      'icon-media',
      'iconMedia',
    ],
    globals: [],
    blocks: [],
    widgets: [],
  },
  social: {
    collections: [
      'social-likes',
      'social-dislikes',
      'social-favourites',
      'social-ratings',
      'social-reviews',
      'social-review-replies',
      'social-shares',
      'review-media',
      'reviewMedia',
    ],
    globals: [],
    blocks: [],
    widgets: [],
  },
  formBuilder: {
    collections: ['forms', 'form-submissions'],
    globals: [],
    blocks: ['formBlock', 'form'],
    widgets: [],
  },
  categorization: {
    collections: ['categories'],
    globals: [],
    blocks: [],
    widgets: [],
  },
  theme: {
    collections: [],
    globals: ['theme'],
    blocks: [],
    widgets: [],
  },
  multisites: {
    collections: [
      'multisites-sites',
      'multisites-health-checks',
      'multisites-events',
      'multisites-security-incidents',
      'multisites-audit-logs',
    ],
    globals: ['multisites-hub-settings', 'multisites-agent-settings'],
    blocks: [],
    widgets: ['multisites-network-overview'],
  },
  livekit: {
    collections: ['live-rooms', 'live-recordings', 'live-sessions', 'live-audit-logs'],
    globals: ['livekit-settings'],
    blocks: ['liveRoomBlock'],
    widgets: [],
  },
}

/**
 * Creates a unified slug-checker function from one or more HidePredicates.
 */
export function createHideChecker(
  ...predicates: (HidePredicate | undefined)[]
): (slug: string, user?: any) => boolean {
  return (slug: string, user?: any): boolean => {
    if (!slug) return false
    const camel = slug.replace(/-([a-z])/g, (_, g) => g.toUpperCase())
    const kebab = slug.replace(/([A-Z])/g, '-$1').toLowerCase()
    const variants = Array.from(new Set([slug, camel, kebab]))

    for (const pred of predicates) {
      if (!pred) continue
      if (Array.isArray(pred)) {
        if (variants.some((v) => pred.includes(v))) return true
      } else if (typeof pred === 'function') {
        if (pred(slug, user)) return true
      } else if (typeof pred === 'object') {
        if (variants.some((v) => pred[v] === true)) return true
      }
    }
    return false
  }
}

/**
 * Extracts a user object from arguments passed to Payload's `admin.hidden` function.
 * Supports `{ user }`, `{ req: { user } }`, or direct user object.
 */
export function resolveUser(args: any): AsaasRoleUser | null {
  if (!args) return null
  if (typeof args === 'object') {
    if ('user' in args && args.user) return args.user
    if ('req' in args && args.req?.user) return args.req.user
    return args
  }
  return null
}

/**
 * Normalizes role names by converting to lower case and stripping underscores, hyphens, and whitespace.
 * e.g. `'support_agent'`, `'support-agent'`, `'supportAgent'` all resolve to `'supportagent'`.
 */
export function normalizeRoleName(role: string): string {
  if (!role || typeof role !== 'string') return ''
  return role
    .trim()
    .toLowerCase()
    .replace(/[-_\s]+/g, '')
}

/**
 * Checks if a given user matches a normalized role definition.
 */
export function isRoleMatch(
  normalizedRole: NormalizedRoleVisibility,
  user: any,
  roleChecks?: ResolvedRoleChecks,
): boolean {
  if (!user || typeof user !== 'object') return false

  // 1. Explicit matcher callback
  if (typeof normalizedRole.match === 'function') {
    try {
      return Boolean(normalizedRole.match(user))
    } catch {
      return false
    }
  }

  const roleName = normalizedRole.roleName
  const normalizedTarget = normalizeRoleName(roleName)
  const checks = roleChecks || getRoleChecks()

  // 2. Built-in base role checks (admin, editor, member)
  if (normalizedTarget === normalizeRoleName(Roles.Admin) && checks.isAdmin(user)) {
    return true
  }
  if (normalizedTarget === normalizeRoleName(Roles.Editor) && checks.isEditor(user)) {
    return true
  }
  if (normalizedTarget === normalizeRoleName(Roles.Member) && checks.isMember(user)) {
    return true
  }

  // 3. Match single user.role property
  if (typeof user.role === 'string') {
    if (
      user.role.toLowerCase() === roleName.toLowerCase() ||
      normalizeRoleName(user.role) === normalizedTarget
    ) {
      return true
    }
  }

  // 4. Match any element in user.roles array
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (typeof r === 'string') {
        if (
          r.toLowerCase() === roleName.toLowerCase() ||
          normalizeRoleName(r) === normalizedTarget
        ) {
          return true
        }
      }
    }
  }

  return false
}

/**
 * Normalizes an AdminRoleVisibilityConfig or RoleVisibilityMap into an array of NormalizedRoleVisibility.
 */
export function normalizeRoleVisibilityConfig(
  config?: AdminRoleVisibilityConfig | RoleVisibilityMap,
): NormalizedRoleVisibility[] {
  if (!config || typeof config !== 'object') return []

  const roleMap = new Map<string, NormalizedRoleVisibility>()

  const getOrCreate = (roleName: string): NormalizedRoleVisibility => {
    const key = normalizeRoleName(roleName)
    if (!roleMap.has(key)) {
      roleMap.set(key, { roleName: roleName.trim() })
    }
    return roleMap.get(key)!
  }

  const applyRoleOptions = (roleName: string, opts: HidePredicate | RoleAdminVisibilityOptions) => {
    if (!opts) return
    const entry = getOrCreate(roleName)

    // Direct HidePredicate (string[], function, or Record<string, boolean>)
    if (
      Array.isArray(opts) ||
      typeof opts === 'function' ||
      (typeof opts === 'object' &&
        !(
          'hideCollections' in opts ||
          'showCollections' in opts ||
          'hideGlobals' in opts ||
          'showGlobals' in opts ||
          'match' in opts
        ))
    ) {
      const existing = entry.hideCollectionsChecker
      const newChecker = createHideChecker(opts as HidePredicate)
      entry.hideCollectionsChecker = existing
        ? (slug, user) => existing(slug, user) || newChecker(slug, user)
        : newChecker
      return
    }

    const fullOpts = opts as RoleAdminVisibilityOptions
    if (typeof fullOpts.match === 'function') {
      entry.match = fullOpts.match
    }
    if (fullOpts.hideCollections) {
      const existing = entry.hideCollectionsChecker
      const newChecker = createHideChecker(fullOpts.hideCollections)
      entry.hideCollectionsChecker = existing
        ? (slug, user) => existing(slug, user) || newChecker(slug, user)
        : newChecker
    }
    if (fullOpts.showCollections) {
      const existing = entry.showCollectionsChecker
      const newChecker = createHideChecker(fullOpts.showCollections)
      entry.showCollectionsChecker = existing
        ? (slug, user) => existing(slug, user) || newChecker(slug, user)
        : newChecker
    }
    if (fullOpts.hideGlobals) {
      const existing = entry.hideGlobalsChecker
      const newChecker = createHideChecker(fullOpts.hideGlobals)
      entry.hideGlobalsChecker = existing
        ? (slug, user) => existing(slug, user) || newChecker(slug, user)
        : newChecker
    }
    if (fullOpts.showGlobals) {
      const existing = entry.showGlobalsChecker
      const newChecker = createHideChecker(fullOpts.showGlobals)
      entry.showGlobalsChecker = existing
        ? (slug, user) => existing(slug, user) || newChecker(slug, user)
        : newChecker
    }
  }

  if ('roles' in config || 'hideCollectionsByRole' in config || 'hideGlobalsByRole' in config) {
    const fullConfig = config as AdminRoleVisibilityConfig
    if (fullConfig.roles) {
      for (const [roleName, roleOpts] of Object.entries(fullConfig.roles)) {
        if (roleOpts) applyRoleOptions(roleName, roleOpts)
      }
    }
    if (fullConfig.hideCollectionsByRole) {
      for (const [roleName, predicate] of Object.entries(fullConfig.hideCollectionsByRole)) {
        if (predicate) {
          const entry = getOrCreate(roleName)
          const existing = entry.hideCollectionsChecker
          const newChecker = createHideChecker(predicate)
          entry.hideCollectionsChecker = existing
            ? (slug, user) => existing(slug, user) || newChecker(slug, user)
            : newChecker
        }
      }
    }
    if (fullConfig.hideGlobalsByRole) {
      for (const [roleName, predicate] of Object.entries(fullConfig.hideGlobalsByRole)) {
        if (predicate) {
          const entry = getOrCreate(roleName)
          const existing = entry.hideGlobalsChecker
          const newChecker = createHideChecker(predicate)
          entry.hideGlobalsChecker = existing
            ? (slug, user) => existing(slug, user) || newChecker(slug, user)
            : newChecker
        }
      }
    }
  } else {
    for (const [roleName, roleOpts] of Object.entries(config)) {
      if (roleOpts) applyRoleOptions(roleName, roleOpts as any)
    }
  }

  return Array.from(roleMap.values())
}

/**
 * Extracts and consolidates all role visibility options from plugin options.
 */
export function extractRoleVisibilityConfig(options: any): AdminRoleVisibilityConfig {
  if (!options || typeof options !== 'object') {
    return {}
  }

  const result: AdminRoleVisibilityConfig = {
    roles: {},
    hideCollectionsByRole: {},
    hideGlobalsByRole: {},
  }

  // 1. Direct adminVisibility
  if (options.adminVisibility && typeof options.adminVisibility === 'object') {
    if (options.adminVisibility.roles) {
      result.roles = { ...result.roles, ...options.adminVisibility.roles }
    }
    if (options.adminVisibility.hideCollectionsByRole) {
      result.hideCollectionsByRole = {
        ...result.hideCollectionsByRole,
        ...options.adminVisibility.hideCollectionsByRole,
      }
    }
    if (options.adminVisibility.hideGlobalsByRole) {
      result.hideGlobalsByRole = {
        ...result.hideGlobalsByRole,
        ...options.adminVisibility.hideGlobalsByRole,
      }
    }
  }

  // 2. Under options.admin
  if (options.admin && typeof options.admin === 'object') {
    if (options.admin.roles) {
      result.roles = { ...result.roles, ...options.admin.roles }
    }
    if (options.admin.hideCollectionsByRole) {
      result.hideCollectionsByRole = {
        ...result.hideCollectionsByRole,
        ...options.admin.hideCollectionsByRole,
      }
    }
    if (options.admin.hideCollectionsForRole) {
      result.hideCollectionsByRole = {
        ...result.hideCollectionsByRole,
        ...options.admin.hideCollectionsForRole,
      }
    }
    if (options.admin.hideGlobalsByRole) {
      result.hideGlobalsByRole = {
        ...result.hideGlobalsByRole,
        ...options.admin.hideGlobalsByRole,
      }
    }
    if (options.admin.hideGlobalsForRole) {
      result.hideGlobalsByRole = {
        ...result.hideGlobalsByRole,
        ...options.admin.hideGlobalsForRole,
      }
    }
  }

  // 3. Top-level shorthands
  if (options.hideCollectionsByRole) {
    result.hideCollectionsByRole = {
      ...result.hideCollectionsByRole,
      ...options.hideCollectionsByRole,
    }
  }
  if (options.hideCollectionsForRole) {
    result.hideCollectionsByRole = {
      ...result.hideCollectionsByRole,
      ...options.hideCollectionsForRole,
    }
  }
  if (options.hideCollectionsFor) {
    result.hideCollectionsByRole = {
      ...result.hideCollectionsByRole,
      ...options.hideCollectionsFor,
    }
  }
  if (options.hideGlobalsByRole) {
    result.hideGlobalsByRole = {
      ...result.hideGlobalsByRole,
      ...options.hideGlobalsByRole,
    }
  }
  if (options.hideGlobalsForRole) {
    result.hideGlobalsByRole = {
      ...result.hideGlobalsByRole,
      ...options.hideGlobalsForRole,
    }
  }
  if (options.roles && typeof options.roles === 'object' && !Array.isArray(options.roles)) {
    const filteredRoles: Record<string, any> = {}
    for (const [roleKey, roleVal] of Object.entries(options.roles)) {
      if (
        roleVal &&
        typeof roleVal === 'object' &&
        !Array.isArray(roleVal) &&
        ('hideCollections' in roleVal ||
          'showCollections' in roleVal ||
          'hideGlobals' in roleVal ||
          'showGlobals' in roleVal ||
          'match' in roleVal ||
          'roles' in roleVal)
      ) {
        filteredRoles[roleKey] = roleVal
      }
    }
    if (Object.keys(filteredRoles).length > 0) {
      result.roles = { ...result.roles, ...filteredRoles }
    }
  }

  return result
}

/**
 * Creates a role visibility evaluator function.
 */
export function createRoleVisibilityEvaluator(
  normalizedRoles: NormalizedRoleVisibility[],
  roleChecks?: ResolvedRoleChecks,
): RoleVisibilityEvaluator {
  return (slug: string, user: any, entityType: 'collection' | 'global'): boolean => {
    if (!slug || !user) return false

    const matchingRoles = normalizedRoles.filter((r) => isRoleMatch(r, user, roleChecks))
    if (matchingRoles.length === 0) return false

    for (const role of matchingRoles) {
      if (entityType === 'collection') {
        // Hide rule: hidden if matched
        if (role.hideCollectionsChecker && role.hideCollectionsChecker(slug, user)) {
          return true
        }
        // Allowlist rule: hidden if NOT matched
        if (role.showCollectionsChecker && !role.showCollectionsChecker(slug, user)) {
          return true
        }
      } else if (entityType === 'global') {
        // Hide rule: hidden if matched
        if (role.hideGlobalsChecker && role.hideGlobalsChecker(slug, user)) {
          return true
        }
        // Allowlist rule: hidden if NOT matched
        if (role.showGlobalsChecker && !role.showGlobalsChecker(slug, user)) {
          return true
        }
      }
    }

    return false
  }
}

/**
 * Recursively filters blocks from any `type: 'blocks'` fields within an array of fields.
 */
export function filterBlocksInFields(
  fields: Field[],
  shouldHideBlock: (slug: string) => boolean,
  pageBlocksOverride?: PageBlocksConfigInput,
): Field[] {
  if (!Array.isArray(fields)) return fields

  return fields.map((field) => {
    if (field.type === 'blocks') {
      let blocks = field.blocks || []

      // Apply pageBlocks resolution on top-level `layout` fields (pages & page-templates)
      if (field.name === 'layout') {
        const resolveOpts: ResolvePageBlocksOptions = pageBlocksOverride
          ? typeof pageBlocksOverride === 'object' &&
            !Array.isArray(pageBlocksOverride) &&
            !('slug' in (pageBlocksOverride as any))
            ? {
                ...(pageBlocksOverride as any as ResolvePageBlocksOptions),
                shouldHideBlock,
              }
            : {
                pageBlocks: pageBlocksOverride as any,
                shouldHideBlock,
              }
          : { shouldHideBlock }

        blocks = resolvePageBlocks(blocks, resolveOpts)
      } else {
        blocks = blocks.filter((block) => !shouldHideBlock(block.slug))
      }

      return {
        ...field,
        blocks,
      }
    }

    if (field.type === 'tabs' && Array.isArray(field.tabs)) {
      return {
        ...field,
        tabs: field.tabs.map((tab) => ({
          ...tab,
          fields: filterBlocksInFields(tab.fields || [], shouldHideBlock, pageBlocksOverride),
        })),
      }
    }

    if (
      (field.type === 'group' || field.type === 'array' || field.type === 'collapsible') &&
      Array.isArray(field.fields)
    ) {
      return {
        ...field,
        fields: filterBlocksInFields(field.fields, shouldHideBlock, pageBlocksOverride),
      }
    }

    if (field.type === 'row' && Array.isArray(field.fields)) {
      return {
        ...field,
        fields: filterBlocksInFields(field.fields, shouldHideBlock, pageBlocksOverride),
      }
    }

    return field
  })
}

/**
 * Applies collection-level and block-level admin visibility settings:
 * 1. Sets `admin.hidden = true` for all collections matching `shouldHideCollection` statically.
 * 2. If roleVisibilityEvaluator is provided, configures dynamic `admin.hidden({ user })` per-role.
 * 3. Filters out any blocks matching `shouldHideBlock` from block fields (e.g. `pages.layout`).
 * 4. Resolves custom blocks and group categorizations via `resolvePageBlocks`.
 */
export function applyAdminVisibilityToCollections(
  collections: CollectionConfig[],
  shouldHideCollection: (slug: string, user?: any) => boolean,
  shouldHideBlock: (slug: string) => boolean,
  pageBlocksOverride?: PageBlocksConfigInput,
  roleVisibilityEvaluator?: RoleVisibilityEvaluator,
): CollectionConfig[] {
  if (!Array.isArray(collections)) return collections

  return collections.map((col) => {
    let updatedCol = { ...col }

    const isGloballyStaticHidden = shouldHideCollection(col.slug)
    const existingHidden = updatedCol.admin?.hidden

    if (isGloballyStaticHidden) {
      updatedCol.admin = {
        ...(updatedCol.admin || {}),
        hidden: true,
      }
    } else if (roleVisibilityEvaluator || typeof existingHidden === 'function') {
      if (existingHidden !== true) {
        updatedCol.admin = {
          ...(updatedCol.admin || {}),
          hidden: (args: any) => {
            if (typeof existingHidden === 'function') {
              try {
                if (existingHidden(args) === true) return true
              } catch {
                // proceed
              }
            }
            const user = resolveUser(args)
            if (shouldHideCollection(col.slug, user)) {
              return true
            }
            if (roleVisibilityEvaluator && roleVisibilityEvaluator(col.slug, user, 'collection')) {
              return true
            }
            return false
          },
        }
      }
    }

    if (Array.isArray(updatedCol.fields)) {
      updatedCol.fields = filterBlocksInFields(
        updatedCol.fields,
        shouldHideBlock,
        col.slug === 'pages' || col.slug === 'page-templates' ? pageBlocksOverride : undefined,
      )
    }

    return updatedCol
  })
}

/**
 * Sets `admin.hidden = true` or dynamic `admin.hidden({ user })` on globals matching visibility rules.
 */
export function applyAdminVisibilityToGlobals(
  globals: GlobalConfig[],
  shouldHideGlobal: (slug: string, user?: any) => boolean,
  roleVisibilityEvaluator?: RoleVisibilityEvaluator,
): GlobalConfig[] {
  if (!Array.isArray(globals)) return globals

  return globals.map((glob) => {
    let updatedGlob = { ...glob }

    const isGloballyStaticHidden = shouldHideGlobal(glob.slug)
    const existingHidden = updatedGlob.admin?.hidden

    if (isGloballyStaticHidden) {
      updatedGlob.admin = {
        ...(updatedGlob.admin || {}),
        hidden: true,
      }
    } else if (roleVisibilityEvaluator || typeof existingHidden === 'function') {
      if (existingHidden !== true) {
        updatedGlob.admin = {
          ...(updatedGlob.admin || {}),
          hidden: (args: any) => {
            if (typeof existingHidden === 'function') {
              try {
                if (existingHidden(args) === true) return true
              } catch {
                // proceed
              }
            }
            const user = resolveUser(args)
            if (shouldHideGlobal(glob.slug, user)) {
              return true
            }
            if (roleVisibilityEvaluator && roleVisibilityEvaluator(glob.slug, user, 'global')) {
              return true
            }
            return false
          },
        }
      }
    }

    return updatedGlob
  })
}

/**
 * Filters out admin dashboard widgets belonging to disabled or hidden modules.
 */
export function applyAdminVisibilityToDashboard(
  dashboard: any,
  shouldHideWidget: (slug: string) => boolean,
): any {
  if (!dashboard) return dashboard
  const updated = { ...dashboard }

  if (Array.isArray(updated.widgets)) {
    updated.widgets = updated.widgets.filter((w: any) => !shouldHideWidget(w.slug))
  }

  if (typeof updated.defaultLayout === 'function') {
    const origLayoutFn = updated.defaultLayout
    updated.defaultLayout = (...args: any[]) => {
      const layout = origLayoutFn(...args)
      if (layout && typeof layout.then === 'function') {
        return layout.then((items: any) =>
          Array.isArray(items)
            ? items.filter((item: any) => !shouldHideWidget(item.widgetSlug))
            : items,
        )
      }
      if (Array.isArray(layout)) {
        return layout.filter((item: any) => !shouldHideWidget(item.widgetSlug))
      }
      return layout
    }
  } else if (Array.isArray(updated.defaultLayout)) {
    updated.defaultLayout = updated.defaultLayout.filter(
      (item: any) => !shouldHideWidget(item.widgetSlug),
    )
  }

  return updated
}
