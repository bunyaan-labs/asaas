/**
 * Request-safe accessors for resolved gamification plugin options.
 *
 * Prefer these over the module-level `getGamificationOptions()` / `getSharesCollectionSlug()`
 * functions when you have access to a `Payload` instance or a `PayloadRequest`. The config
 * stored on `payload.config.custom` is set once at build-time and is safe in serverless /
 * multi-tenant environments where module-level state may be shared across requests.
 *
 * @module
 */

import type { Payload } from 'payload'
import type { ResolvedGamificationOptions } from '../options'
import type { ResolvedRoleChecks } from '../auth/roleChecks'
import { defaultGamificationOptions } from '../options'

/** Shape stored under `payload.config.custom.gamificationPlugin`. */
export interface GamificationCustomConfig {
  options: ResolvedGamificationOptions
  usersCollection: string
  roleChecks: ResolvedRoleChecks
}

function buildDefaultRoleChecks(): ResolvedRoleChecks {
  const hasRole = (user: { role?: unknown; roles?: unknown } | null | undefined, role: string) => {
    if (!user) return false
    if (typeof user.role === 'string' && user.role === role) return true
    if (Array.isArray(user.roles)) return user.roles.some((r) => r === role)
    return false
  }
  return {
    isAdmin: (user) => hasRole(user, 'admin'),
    isEditor: (user) => hasRole(user, 'editor'),
  }
}

const DEFAULT_CUSTOM_CONFIG: GamificationCustomConfig = {
  options: defaultGamificationOptions,
  usersCollection: 'users',
  roleChecks: buildDefaultRoleChecks(),
}

/**
 * Returns the gamification config stored in `payload.config.custom.gamificationPlugin`.
 *
 * Falls back to `defaultGamificationOptions` when the plugin was not initialised
 * (e.g. in tests or when `disabled: true`).
 */
export function getGamificationConfigFromPayload(payload: Payload): GamificationCustomConfig {
  return (
    (payload.config.custom?.gamificationPlugin as GamificationCustomConfig | undefined) ??
    DEFAULT_CUSTOM_CONFIG
  )
}

/**
 * Returns the resolved role-check predicates stored in
 * `payload.config.custom.gamificationPlugin.roleChecks`.
 *
 * Use this in collection access controls and endpoints instead of the
 * module-level `getRoleChecks()` to be safe in serverless environments.
 */
export function getRoleChecksFromPayload(payload: Payload): ResolvedRoleChecks {
  return getGamificationConfigFromPayload(payload).roleChecks
}

/**
 * Convenience shortcut — returns just the `sharesCollectionSlug` from the
 * stored config, falling back to the default value.
 */
export function getSharesCollectionSlugFromPayload(payload: Payload): string {
  return (
    getGamificationConfigFromPayload(payload).options.sharesCollectionSlug ??
    defaultGamificationOptions.sharesCollectionSlug
  )
}

/**
 * Convenience shortcut — returns just the `usersCollection` slug from the
 * stored config, falling back to `'users'`.
 */
export function getUsersCollectionSlugFromPayload(payload: Payload): string {
  return getGamificationConfigFromPayload(payload).usersCollection
}
