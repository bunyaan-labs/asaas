import type { Access } from 'payload'
import { getRoleChecksFromPayload } from '../utils/config'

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

// ── Legacy module-level state (deprecated) ──────────────────────────────────
// These are kept for backward compatibility but should not be used in new code.
// In serverless environments, module-level state can leak across requests.

let _resolved: ResolvedRoleChecks = {
  isAdmin: defaultIsAdmin,
  isEditor: defaultIsEditor,
}

/**
 * Called once by the marketing plugin with the host-provided role predicates
 * (`options.isAdmin` / `options.isEditor`). Omitted predicates fall back to
 * the built-in role check.
 *
 * @deprecated This function stores state at the module level which is unsafe
 * in serverless environments. The plugin factory now stores resolved config
 * in `config.custom.marketingPlugin`. Use `getRoleChecksFromPayload(payload)`
 * from `'@bunyaan/payload-marketing/utils/config'` instead.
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
 * Role predicates resolved from plugin options — use everywhere roles are checked.
 *
 * @deprecated This function reads from module-level state which is unsafe
 * in serverless environments. Use `getRoleChecksFromPayload(req.payload)`
 * from `'@bunyaan/payload-marketing/utils/config'` instead.
 */
export function getRoleChecks(): ResolvedRoleChecks {
  return _resolved
}

// ── Shared Access helpers (payload collection configs) ──────────────────────
// These delegate to the configured predicates so host-supplied `isAdmin` /
// `isEditor` functions drive every marketing collection / endpoint gate.
//
// Note: These access functions now use the request-safe approach by reading
// from `req.payload.config.custom` via `getRoleChecksFromPayload()`.

export const anyone: Access = () => true

export const authenticated: Access = ({ req }) => Boolean(req.user)

export const onlyAdmin: Access = ({ req }) => {
  const { isAdmin } = getRoleChecksFromPayload(req.payload)
  return isAdmin(req.user)
}

export const adminOrEditor: Access = ({ req }) => {
  const { isAdmin, isEditor } = getRoleChecksFromPayload(req.payload)
  return isAdmin(req.user) || isEditor(req.user)
}

export const ownerOrAdmin: Access = ({ req }) => {
  if (!req.user) return false
  const { isAdmin } = getRoleChecksFromPayload(req.payload)
  if (isAdmin(req.user)) return true
  return {
    user: {
      equals: req.user.id,
    },
  }
}
