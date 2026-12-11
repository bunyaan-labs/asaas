import type { Payload } from 'payload'
import type { PluginOptions } from '../types'
import type { EventRegistry } from '../registry/eventRegistry'
import { createDefaultIsAdmin, isAdminUser, type IsAdminCheck } from './roles'
import { ADMIN_USERS_PAGE_SIZE, NOTIFICATION_PREFERENCES_LIMIT } from '../constants/limits'

// ─────────────────────────────────────────────────────────────────────────────
// Shape stored in config.custom.notificationsPluginOptions
// ─────────────────────────────────────────────────────────────────────────────

export interface NotificationsPluginConfig {
  /** Slug of the users collection for notification preferences relationship. */
  usersCollection: string
  /** Slug of the notification settings global. */
  settingsGlobal: string
  /** Resolved admin role check predicate (host callback or standalone default `'admin'`). */
  isAdmin: IsAdminCheck
  /** True when the host explicitly provided a custom `isAdmin` callback. */
  hasCustomIsAdmin: boolean
  /** Fallback role slug checked when no custom `isAdmin` callback is supplied. */
  defaultAdminRole: string
  /** SaaS gateway URL override. */
  saasGatewayUrl?: string
  /** Admin group label override. */
  adminGroup?: { en: string; ar: string } | string
  /** Email template override (path or renderer function). */
  emailTemplate?: string | ((data: any) => string)
  /** Custom notification copy dictionary per locale. */
  emailContent?: Record<string, import('../templates/defaultContent').EmailContentMap>
  /** Multi-channel notification templates provided in plugin options. */
  templates?: PluginOptions['templates']
  /** Optional host site info resolver for email compilation. */
  siteInfoResolver?: PluginOptions['siteInfoResolver']
  /** Web Push VAPID & subscription collection settings. */
  push?: PluginOptions['push']
  /** Inbound & outbound webhook signing configuration. */
  webhooks?: PluginOptions['webhooks']
  /** Endpoint configuration. */
  endpoints: Required<NonNullable<PluginOptions['endpoints']>>
  /** Channel enable/disable flags. */
  channels: Required<NonNullable<PluginOptions['channels']>>
  /** Optional admin date display configuration. */
  dateDisplay: {
    defaultLocale: string
    defaultFormat: string
    preferenceKey: string
  }
  /** Event registry reference (stored at init time). */
  eventRegistry?: EventRegistry
}

const DEFAULT_CONFIG: NotificationsPluginConfig = {
  usersCollection: 'users',
  settingsGlobal: 'notification-settings',
  isAdmin: createDefaultIsAdmin('admin'),
  hasCustomIsAdmin: false,
  defaultAdminRole: 'admin',
  endpoints: {
    prefix: '/ws',
    connections: true,
    auth: true,
    channels: true,
    webhooks: true,
    adminAlert: true,
  },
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
  dateDisplay: {
    defaultLocale: 'auto',
    defaultFormat: 'auto',
    preferenceKey: 'admin-date-display',
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Readers — safe to call from any server context (no module-level state)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the full notifications plugin configuration stored in
 * `payload.config.custom.notificationsPluginOptions`.
 *
 * Falls back to safe defaults when called outside a configured plugin context.
 */
export function getNotificationsConfig(payload?: Payload): NotificationsPluginConfig {
  const stored = (payload?.config?.custom as any)?.notificationsPluginOptions
  if (!stored) return DEFAULT_CONFIG
  return { ...DEFAULT_CONFIG, ...stored }
}

/**
 * Returns the slug of the users collection configured for this plugin instance.
 *
 * @example
 * ```ts
 * const usersSlug = getUsersCollectionFromPayload(payload)
 * // → 'users' (default) or 'members' (custom)
 * ```
 */
export function getUsersCollectionFromPayload(payload: Payload): string {
  return getNotificationsConfig(payload).usersCollection
}

/**
 * Returns the slug of the notification settings global.
 *
 * @example
 * ```ts
 * const settingsSlug = getSettingsGlobalFromPayload(payload)
 * // → 'notification-settings' (default) or custom slug
 * ```
 */
export function getSettingsGlobalFromPayload(payload: Payload): string {
  return getNotificationsConfig(payload).settingsGlobal
}

/**
 * Returns the event registry instance stored at plugin init time.
 * Falls back to the module-level singleton for backward compatibility.
 */
export function getEventRegistryFromPayload(payload: Payload): EventRegistry | null {
  const config = getNotificationsConfig(payload)
  return config.eventRegistry ?? null
}

/**
 * Returns the effective admin group label for this plugin's collections/globals.
 */
export function getAdminGroupFromPayload(payload: Payload): { en: string; ar: string } | string {
  const config = getNotificationsConfig(payload)
  return config.adminGroup ?? { en: 'Notifications', ar: 'الإشعارات' }
}

/**
 * Checks whether a collection in Payload has a given field name,
 * traversing nested rows, tabs, groups, and blocks.
 */
export function collectionHasField(
  payload: Payload,
  collectionSlug: string,
  fieldName: string,
): boolean {
  try {
    const coll = (payload.collections as any)?.[collectionSlug]
    const fields =
      coll?.config?.fields ||
      (payload.config as any)?.collections?.find((c: any) => c.slug === collectionSlug)?.fields ||
      []
    const checkFields = (list: any[]): boolean => {
      if (!Array.isArray(list)) return false
      for (const f of list) {
        if (!f) continue
        if (f.name === fieldName) return true
        if (Array.isArray(f.fields) && checkFields(f.fields)) return true
        if (Array.isArray(f.tabs)) {
          for (const tab of f.tabs) {
            if (Array.isArray(tab.fields) && checkFields(tab.fields)) return true
          }
        }
        if (Array.isArray(f.blocks)) {
          for (const block of f.blocks) {
            if (Array.isArray(block.fields) && checkFields(block.fields)) return true
          }
        }
      }
      return false
    }
    return checkFields(fields)
  } catch {
    return false
  }
}

/**
 * Returns the configured `isAdmin` predicate from `payload.config.custom`,
 * falling back to the standalone default (`'admin'` role check).
 */
export function getIsAdminFromPayload(payload?: Payload): IsAdminCheck {
  return getNotificationsConfig(payload).isAdmin
}

function buildRoleVariants(roleSlug: string): string[] {
  const clean = roleSlug.trim() || 'admin'
  return Array.from(
    new Set([
      clean,
      clean.toLowerCase(),
      clean.toUpperCase(),
      clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase(),
    ]),
  )
}

function hasExplicitRoleFields(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object') return false
  const record = doc as Record<string, unknown>
  return record.role !== undefined || record.roles !== undefined
}

/**
 * Resolves admin user documents from the configured `usersCollection`.
 *
 * - When a host-supplied `isAdmin` callback is configured (without an explicit
 *   `explicitAdminRole` override), fetches candidate users and evaluates the
 *   callback directly so arbitrary custom roles or user flags are supported.
 * - Otherwise queries `role` / `roles` against `explicitAdminRole` (or
 *   `defaultAdminRole`, defaulting to `'admin'`).
 */
export async function resolveAdminUsers(
  payload: Payload,
  explicitAdminRole?: string,
): Promise<any[]> {
  const config = getNotificationsConfig(payload)
  const usersCollection = config.usersCollection || 'users'

  if (!explicitAdminRole && config.hasCustomIsAdmin) {
    const matched: any[] = []
    let page = 1
    const maxPages = 10

    while (page <= maxPages) {
      const res = await payload.find({
        collection: usersCollection as any,
        where: {},
        limit: ADMIN_USERS_PAGE_SIZE,
        page,
        depth: 0,
        overrideAccess: true,
      })
      for (const doc of res.docs || []) {
        if (config.isAdmin(doc)) {
          matched.push(doc)
        }
      }
      if (!res.hasNextPage) break
      page += 1
    }

    return matched
  }

  const targetRole = explicitAdminRole || config.defaultAdminRole || 'admin'
  const variants = buildRoleVariants(targetRole)
  const hasRoles = collectionHasField(payload, usersCollection, 'roles')
  const hasRole = collectionHasField(payload, usersCollection, 'role') || !hasRoles

  const orConditions: any[] = []
  if (hasRole) {
    orConditions.push({ role: { in: variants } })
  }
  if (hasRoles) {
    for (const variant of variants) {
      orConditions.push({ roles: { contains: variant } })
    }
  }

  const res = await payload.find({
    collection: usersCollection as any,
    where: orConditions.length > 0 ? { or: orConditions } : {},
    limit: NOTIFICATION_PREFERENCES_LIMIT,
    depth: 0,
    overrideAccess: true,
  })

  return (res.docs || []).filter((doc) =>
    hasExplicitRoleFields(doc) ? isAdminUser(doc, targetRole) : true,
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Builder — called once inside the plugin factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds the resolved plugin configuration from raw `PluginOptions`.
 * Merges all options with defaults — called once in the plugin factory.
 */
export function buildNotificationsConfig(
  options: PluginOptions,
  registry: EventRegistry,
): NotificationsPluginConfig {
  const hasCustomIsAdmin = typeof options.isAdmin === 'function'
  const defaultAdminRole = options.alerts?.adminRole || 'admin'
  const isAdmin = hasCustomIsAdmin
    ? (options.isAdmin as IsAdminCheck)
    : createDefaultIsAdmin(defaultAdminRole)

  return {
    usersCollection: options.usersCollection ?? 'users',
    settingsGlobal: options.settingsGlobal ?? 'notification-settings',
    isAdmin,
    hasCustomIsAdmin,
    defaultAdminRole,
    saasGatewayUrl: options.saasGatewayUrl,
    adminGroup: options.adminGroup,
    emailTemplate: options.emailTemplate,
    emailContent: options.emailContent,
    templates: options.templates,
    siteInfoResolver: options.siteInfoResolver,
    push: options.push,
    webhooks: options.webhooks,
    endpoints: {
      prefix: options.endpoints?.prefix ?? '/ws',
      connections: options.endpoints?.connections ?? true,
      auth: options.endpoints?.auth ?? true,
      channels: options.endpoints?.channels ?? true,
      webhooks: options.endpoints?.webhooks ?? true,
      adminAlert: options.endpoints?.adminAlert ?? true,
    },
    channels: {
      email: options.channels?.email ?? true,
      sms: options.channels?.sms ?? true,
      realtime: options.channels?.realtime ?? true,
      push: options.channels?.push ?? options.push?.enabled !== false,
      whatsapp: options.channels?.whatsapp ?? true,
      telegram: options.channels?.telegram ?? true,
      apprise: options.channels?.apprise ?? true,
      database: options.channels?.database ?? true,
      alert: options.channels?.alert ?? options.alerts?.enabled !== false,
    },
    dateDisplay: {
      defaultLocale: options.dateDisplay?.defaultLocale ?? 'auto',
      defaultFormat: options.dateDisplay?.defaultFormat ?? 'auto',
      preferenceKey: options.dateDisplay?.preferenceKey ?? 'admin-date-display',
    },
    eventRegistry: registry,
  }
}
