import type { PayloadRequest } from 'payload'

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

/**
 * Default built-in role predicates.
 * Exported so the plugin factory can embed them into `config.custom` when
 * the host does not provide custom predicates — avoids any module-level
 * mutable state.
 */
export const defaultIsAdmin: AsaasRoleCheck = (user) => hasRole(user, 'admin')
export const defaultIsEditor: AsaasRoleCheck = (user) => hasRole(user, 'editor')

/**
 * Retrieves the resolved role checks from `req.payload.config.custom.frontendEditor`.
 * Falls back to built-in defaults when config is not present (e.g. in tests).
 *
 * This is the recommended way for endpoints to access role checks.
 * It is safe for serverless and multi-tenant environments because it reads
 * from the immutable request-scoped Payload config rather than module-level state.
 */
export function getRoleChecksFromRequest(req: PayloadRequest): ResolvedRoleChecks {
  const feConfig = req.payload.config.custom?.frontendEditor as
    | { roleChecks?: { isAdmin?: AsaasRoleCheck; isEditor?: AsaasRoleCheck } }
    | undefined
  return {
    isAdmin: feConfig?.roleChecks?.isAdmin ?? defaultIsAdmin,
    isEditor: feConfig?.roleChecks?.isEditor ?? defaultIsEditor,
  }
}

// ── Legacy module-level API (kept for backward compatibility) ────────────────
// These functions are retained so existing code that calls configureRoleChecks()
// or getRoleChecks() outside of a request context keeps working.
// New code should prefer getRoleChecksFromRequest(req).
//
// They are intentionally NOT re-exported from the package's main index.ts
// so they do not appear in published type definitions or autocomplete.

let _legacyResolved: ResolvedRoleChecks = {
  isAdmin: defaultIsAdmin,
  isEditor: defaultIsEditor,
}

/**
 * @deprecated Configure role checks through `frontendEditorPlugin({ isAdmin, isEditor })`
 * instead. The plugin stores role checks in `config.custom` and endpoints use
 * `getRoleChecksFromRequest()` to access them safely.
 *
 * @internal This function is not part of the public API and will be removed in v2.0.
 */
export function configureRoleChecks(options: {
  isAdmin?: AsaasRoleCheck
  isEditor?: AsaasRoleCheck
}): void {
  _legacyResolved = {
    isAdmin: options.isAdmin ?? defaultIsAdmin,
    isEditor: options.isEditor ?? defaultIsEditor,
  }
}

/**
 * @deprecated Use `getRoleChecksFromRequest(req)` inside endpoints instead.
 *
 * @internal This function is not part of the public API and will be removed in v2.0.
 */
export function getRoleChecks(): ResolvedRoleChecks {
  return _legacyResolved
}
