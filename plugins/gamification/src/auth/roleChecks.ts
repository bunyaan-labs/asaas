import type { Access } from 'payload'

/**
 * Minimal shape of an authenticated user required for role decisions.
 * Deliberately loose (`unknown` members) so Payload's `UntypedUser`, generated
 * `User` interfaces and any custom user shape are assignable; `hasRole`
 * narrows at runtime. The optional `id` keeps the type from being a "weak
 * type" so user objects without explicit `role` members stay assignable.
 */
export interface AsaasRoleUser {
  id?: number | string
  role?: unknown
  roles?: unknown
}

/**
 * Predicate provided by the host application through plugin options
 * (`isAdmin` / `isEditor`). Return true when the user holds the privilege level.
 */
export type AsaasRoleCheck = (user: AsaasRoleUser | null | undefined) => boolean

export interface ResolvedRoleChecks {
  /** True when the user may administer the platform (defaults to `role === 'admin'`). */
  isAdmin: AsaasRoleCheck
  /** True when the user may edit content (defaults to `role === 'editor'`). */
  isEditor: AsaasRoleCheck
}

/** Built-in role check: matches a single `role` value or any entry of a `roles` array. */
const hasRole = (user: AsaasRoleUser | null | undefined, role: string): boolean => {
  if (!user) return false
  if (typeof user.role === 'string' && user.role === role) return true
  if (Array.isArray(user.roles)) {
    return (user.roles as unknown[]).some((candidate) => candidate === role)
  }
  return false
}

const defaultIsAdmin: AsaasRoleCheck = (user) => hasRole(user, 'admin')
const defaultIsEditor: AsaasRoleCheck = (user) => hasRole(user, 'editor')

/**
 * @internal Module-level fallback — written once by the plugin factory at
 * config-build time. Do NOT read this directly in request handlers; use
 * `getRoleChecksFromPayload(payload)` from `./utils/config` instead, which
 * reads from `payload.config.custom` and is safe for serverless /
 * multi-tenant environments.
 */
let _resolved: ResolvedRoleChecks = {
  isAdmin: defaultIsAdmin,
  isEditor: defaultIsEditor,
}

/**
 * @internal Called once by the plugin factory with the host-provided role
 * predicates (`options.isAdmin` / `options.isEditor`). Omitted predicates
 * fall back to the built-in role check.
 *
 * Prefer storing role checks in `config.custom.gamificationPlugin` and
 * reading them back via `getRoleChecksFromPayload`.
 */
export function configureRoleChecks(options: {
  isAdmin?: AsaasRoleCheck
  isEditor?: AsaasRoleCheck
}): ResolvedRoleChecks {
  _resolved = {
    isAdmin: options.isAdmin ?? defaultIsAdmin,
    isEditor: options.isEditor ?? defaultIsEditor,
  }
  return _resolved
}

/**
 * Role predicates resolved from plugin options.
 *
 * @deprecated In request handlers, prefer reading role checks from
 * `payload.config.custom.gamificationPlugin` via `getRoleChecksFromPayload`
 * (exported from `'@bunyaan/payload-gamifications'`). This module-level
 * getter is shared across requests and may be stale in multi-tenant deploys.
 *
 * Access controls on collections / endpoints that fire inside a request
 * already receive `req`, so they can safely call
 * `getRoleChecksFromPayload(req.payload)` instead.
 */
export function getRoleChecks(): ResolvedRoleChecks {
  return _resolved
}

// ── Shared Access helpers (payload collection configs) ──────────────────────
// These delegate to the configured predicates so host-supplied `isAdmin` /
// `isEditor` functions drive every gamification collection / endpoint gate.

export const anyone: Access = () => true

export const onlyAdmin: Access = ({ req }) => getRoleChecks().isAdmin(req.user)

export const adminOrEditor: Access = ({ req }) =>
  getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)
