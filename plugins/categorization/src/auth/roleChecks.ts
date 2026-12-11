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

let resolved: ResolvedRoleChecks = {
  isAdmin: defaultIsAdmin,
  isEditor: defaultIsEditor,
}

/**
 * Called once by the categorization plugin with the host-provided role
 * predicates (`options.isAdmin` / `options.isEditor`). Omitted predicates
 * fall back to the built-in role check.
 */
export function configureRoleChecks(options: {
  isAdmin?: AsaasRoleCheck
  isEditor?: AsaasRoleCheck
}): void {
  resolved = {
    isAdmin: options.isAdmin ?? defaultIsAdmin,
    isEditor: options.isEditor ?? defaultIsEditor,
  }
}

/** Role predicates resolved from plugin options — use everywhere roles are checked. */
export function getRoleChecks(): ResolvedRoleChecks {
  return resolved
}

// ── Shared Access helpers (payload collection configs) ──────────────────────
// These delegate to the configured predicates so host-supplied `isAdmin` /
// `isEditor` functions drive every categorization collection gate.

export const anyone: Access = () => true

export const adminOrEditor: Access = ({ req }) =>
  getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)
