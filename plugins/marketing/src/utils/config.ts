/**
 * Request-safe configuration access for the marketing plugin.
 *
 * This module provides helpers to access plugin configuration from the Payload
 * config object rather than module-level state, making it safe for serverless
 * environments where module state can leak across requests.
 *
 * @module utils/config
 */
import type { Payload } from 'payload'
import type { MarketingPluginOptions } from '../types'
import type { ResolvedRoleChecks, AsaasRoleCheck } from '../auth/roleChecks'
import type { MarketingNotifications, ReadEmailTemplate } from './integrations'

/**
 * The full resolved configuration stored in `config.custom.marketingPlugin`.
 * This is populated by the plugin factory at startup and should be accessed
 * via `getMarketingConfig()` in request handlers.
 */
export interface MarketingPluginConfig {
  /** Original plugin options passed by the host application. */
  options: MarketingPluginOptions
  /** Resolved role check predicates (with defaults applied). */
  roleChecks: ResolvedRoleChecks
  /** Slug of the users collection for relationships. */
  usersCollection: string
  /** Slug of the contacts collection for contact form submissions. */
  contactsCollection: string | false
  /** Configured notification integrations. */
  notifications?: MarketingNotifications
  /** Configured email template renderer. */
  readEmailTemplate?: ReadEmailTemplate
}

/** Default role check: matches a single `role` value or any entry of a `roles` array. */
const hasRole = (user: { role?: unknown; roles?: unknown } | null | undefined, role: string): boolean => {
  if (!user) return false
  if (typeof user.role === 'string' && user.role === role) return true
  if (Array.isArray(user.roles)) {
    return (user.roles as unknown[]).some((candidate) => candidate === role)
  }
  return false
}

const defaultIsAdmin: AsaasRoleCheck = (user) => hasRole(user, 'admin')
const defaultIsEditor: AsaasRoleCheck = (user) => hasRole(user, 'editor')

/** Default configuration when plugin config is not found (should not happen in normal use). */
const defaultConfig: MarketingPluginConfig = {
  options: {},
  roleChecks: {
    isAdmin: defaultIsAdmin,
    isEditor: defaultIsEditor,
  },
  usersCollection: 'users',
  contactsCollection: 'contacts',
  notifications: undefined,
  readEmailTemplate: undefined,
}

/**
 * Retrieves the marketing plugin configuration from the Payload config.
 *
 * This is the primary way to access plugin configuration in request handlers,
 * hooks, and access control functions. It reads from `payload.config.custom`
 * which is populated at plugin initialization time.
 *
 * @example
 * ```typescript
 * import { getMarketingConfig } from '@bunyaan/payload-marketing/utils/config'
 *
 * export const myEndpoint: Endpoint = {
 *   path: '/my-endpoint',
 *   method: 'get',
 *   handler: async (req) => {
 *     const { roleChecks, usersCollection } = getMarketingConfig(req.payload)
 *     if (!roleChecks.isAdmin(req.user)) {
 *       return Response.json({ error: 'Unauthorized' }, { status: 403 })
 *     }
 *     // ...
 *   }
 * }
 * ```
 *
 * @param payload - The Payload instance (typically from `req.payload`)
 * @returns The resolved marketing plugin configuration
 */
export function getMarketingConfig(payload: Payload): MarketingPluginConfig {
  const config = payload.config.custom?.marketingPlugin as MarketingPluginConfig | undefined
  return config ?? defaultConfig
}

/**
 * Retrieves the resolved role check predicates from the Payload config.
 *
 * Convenience wrapper around `getMarketingConfig()` for cases where only
 * role checks are needed.
 *
 * @example
 * ```typescript
 * import { getRoleChecksFromPayload } from '@bunyaan/payload-marketing/utils/config'
 *
 * export const onlyAdmin: Access = ({ req }) => {
 *   const { isAdmin } = getRoleChecksFromPayload(req.payload)
 *   return isAdmin(req.user)
 * }
 * ```
 *
 * @param payload - The Payload instance
 * @returns The resolved role check predicates
 */
export function getRoleChecksFromPayload(payload: Payload): ResolvedRoleChecks {
  return getMarketingConfig(payload).roleChecks
}

/**
 * Retrieves the notification integrations from the Payload config.
 *
 * @param payload - The Payload instance
 * @returns The notification service or undefined if not configured
 */
export function getNotificationsFromPayload(payload: Payload): MarketingNotifications | undefined {
  return getMarketingConfig(payload).notifications
}

/**
 * Retrieves the email template renderer from the Payload config.
 *
 * @param payload - The Payload instance
 * @returns The email template renderer or undefined if not configured
 */
export function getReadEmailTemplateFromPayload(payload: Payload): ReadEmailTemplate | undefined {
  return getMarketingConfig(payload).readEmailTemplate
}

/**
 * Retrieves the users collection slug from the Payload config.
 *
 * @param payload - The Payload instance
 * @returns The users collection slug (defaults to 'users')
 */
export function getUsersCollectionFromPayload(payload: Payload): string {
  return getMarketingConfig(payload).usersCollection
}

/**
 * Retrieves the contacts collection slug from the Payload config.
 *
 * @param payload - The Payload instance
 * @returns The contacts collection slug, or false if contacts are disabled
 */
export function getContactsCollectionFromPayload(payload: Payload): string | false {
  return getMarketingConfig(payload).contactsCollection
}

/**
 * Builds the full plugin configuration object from options.
 *
 * This is called by the plugin factory to create the configuration that gets
 * stored in `config.custom.marketingPlugin`. It resolves all defaults and
 * creates the final configuration object.
 *
 * @internal
 * @param options - The plugin options provided by the host application
 * @returns The fully resolved plugin configuration
 */
export function buildMarketingConfig(options: MarketingPluginOptions & {
  usersCollection?: string
  contactsCollection?: string | false
}): MarketingPluginConfig {
  return {
    options,
    roleChecks: {
      isAdmin: options.isAdmin ?? defaultIsAdmin,
      isEditor: options.isEditor ?? defaultIsEditor,
    },
    usersCollection: options.usersCollection ?? 'users',
    contactsCollection: options.contactsCollection ?? 'contacts',
    notifications: options.notifications,
    readEmailTemplate: options.readEmailTemplate,
  }
}
