import {
  BASE_ROLES,
  Roles,
  hasRole as checkHasRole,
  hasAnyRole as checkHasAnyRole,
  getRegisteredRoles,
  getRoleDefinition,
  getRoleDefinitions,
  getDefaultRegistrationRole,
  registerRoles,
  setDefaultRegistrationRole,
  type AuthRolesOption,
  type AsaasAuthConfig,
  type RoleOption,
} from './roles'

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

export type UserWithRole = AsaasRoleUser

/**
 * Predicate provided by the host application through plugin options
 * (`isAdmin` / `isEditor` / `isMember`). Return true when the user holds the privilege level.
 */
export type AsaasRoleCheck = (user: AsaasRoleUser | null | undefined) => boolean

export interface ResolvedRoleChecks {
  /** True when the user may administer the platform (defaults to `role === Roles.Admin`). */
  isAdmin: AsaasRoleCheck
  /** True when the user may edit content (defaults to `role === Roles.Editor`). */
  isEditor: AsaasRoleCheck
  /** True when the user is a member/customer (defaults to `role === Roles.Member`). Member users are NOT allowed to access the admin panel. */
  isMember: AsaasRoleCheck
  /** Evaluates whether a user can access the Payload admin panel. */
  canAccessAdmin: AsaasRoleCheck
  /** Checks if a user has a specific role or any role from a list. */
  hasRole: (user: AsaasRoleUser | null | undefined, role: string | string[]) => boolean
  /** Checks if a user holds any of the specified roles. */
  hasAnyRole: (user: AsaasRoleUser | null | undefined, roles: string[]) => boolean
  /** Returns a snapshot dictionary of all registered roles. */
  registeredRoles: () => Record<string, string>
}

/** Helper to verify if an object represents an authenticated user */
export const isAuthenticatedUser = (user: AsaasRoleUser | null | undefined): boolean => {
  if (!user || typeof user !== 'object') return false
  if (user.id !== undefined && user.id !== null && user.id !== '') return true
  if (user.role !== undefined && user.role !== null && user.role !== '') return true
  if ('email' in user && Boolean((user as any).email)) return true
  return Object.keys(user).length > 0
}

/** Built-in role check: matches a single `role` value or any entry of a `roles` array. */
const hasRole = (user: AsaasRoleUser | null | undefined, role: string): boolean => {
  return checkHasRole(user, role)
}

function getUserRoleValues(user: AsaasRoleUser | null | undefined): string[] {
  if (!user || typeof user !== 'object') return []
  const values: string[] = []
  if (typeof user.role === 'string' && user.role.trim()) {
    values.push(user.role.trim().toLowerCase())
  }
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (typeof r === 'string' && r.trim()) {
        values.push(r.trim().toLowerCase())
      }
    }
  }
  return values
}

function roleInheritsFrom(roleValue: string, targetBaseRole: string): boolean {
  const visited = new Set<string>()
  let current: string | undefined = roleValue.trim().toLowerCase()

  for (let depth = 0; depth < 6 && current; depth++) {
    if (visited.has(current)) break
    visited.add(current)

    const def = getRoleDefinition(current)
    if (!def) {
      return current === targetBaseRole
    }

    const inherits = typeof def.inherits === 'string' ? def.inherits.trim().toLowerCase() : ''
    if (current === targetBaseRole) {
      // Built-in role inherits itself unless explicitly changed (e.g. inherits: 'none' or 'member')
      return inherits === targetBaseRole || inherits === ''
    }
    if (inherits === 'none' || !inherits) {
      return false
    }
    if (inherits === targetBaseRole) {
      return true
    }
    current = inherits
  }

  return false
}

function hasInheritedBaseRole(user: AsaasRoleUser | null | undefined, targetBaseRole: string): boolean {
  const roleValues = getUserRoleValues(user)
  return roleValues.some((rv) => roleInheritsFrom(rv, targetBaseRole))
}

function hasExplicitAdminAccessDenied(user: AsaasRoleUser | null | undefined): boolean {
  const roleValues = getUserRoleValues(user)
  if (roleValues.length === 0) return false
  // If user holds ANY role that explicitly grants admin access, do not deny
  const hasAnyExplicitGrant = roleValues.some((rv) => {
    if (configuredAdminRoles.includes(rv)) return true
    const def = getRoleDefinition(rv)
    return def?.adminAccess === true
  })
  if (hasAnyExplicitGrant) return false
  return roleValues.some((rv) => getRoleDefinition(rv)?.adminAccess === false)
}

const createDefaultMemberCheck = (
  adminCheck: AsaasRoleCheck,
  editorCheck: AsaasRoleCheck,
): AsaasRoleCheck => {
  return (user) => {
    if (!isAuthenticatedUser(user)) return false
    if (hasRole(user, Roles.Member) || hasInheritedBaseRole(user, BASE_ROLES.Member)) {
      if (!checkHasAnyRole(user, configuredAdminRoles) && !hasRole(user, 'moderator')) {
        return true
      }
    }
    if (hasRole(user, 'moderator') || checkHasAnyRole(user, configuredAdminRoles)) {
      return false
    }
    // Check if every user role has inherits: 'none'
    const roleValues = getUserRoleValues(user)
    if (
      roleValues.length > 0 &&
      roleValues.every((rv) => {
        const def = getRoleDefinition(rv)
        return def?.inherits === 'none'
      })
    ) {
      return false
    }
    // In Asaas, any authenticated user that is not staff/moderator/admin is treated as Member by default
    return !adminCheck(user) && !editorCheck(user)
  }
}

export const defaultIsAdmin: AsaasRoleCheck = (user) =>
  hasInheritedBaseRole(user, BASE_ROLES.Admin)
export const defaultIsEditor: AsaasRoleCheck = (user) =>
  hasInheritedBaseRole(user, BASE_ROLES.Editor)
export const defaultIsMember: AsaasRoleCheck = createDefaultMemberCheck(defaultIsAdmin, defaultIsEditor)

let configuredAdminRoles: string[] = [Roles.Admin, Roles.Editor]
let customCanAccessAdminPredicate: AsaasRoleCheck | undefined = undefined

/**
 * Evaluates whether a user can access the Payload admin panel.
 *
 * Rules:
 * 1. Unauthenticated visitors are rejected (return false).
 * 2. If a custom `canAccessAdmin` predicate is configured, it is evaluated.
 * 3. Any user holding an authorized admin role (defaults to `admin` and `editor`, plus any
 *    developer-configured `adminAccess: true` or `canAccessAdminRoles` role) is granted access.
 * 4. Roles whose `adminAccess` is explicitly `false` (even `editor` if overridden) are denied.
 * 5. Regular `Member` users and frontend-only roles are strictly prohibited.
 */
export const canAccessAdmin: AsaasRoleCheck = (user) => {
  if (!user || !isAuthenticatedUser(user)) return false

  if (typeof customCanAccessAdminPredicate === 'function') {
    return Boolean(customCanAccessAdminPredicate(user))
  }

  // Check authorized admin roles from resolved role definitions + configured list
  if (checkHasAnyRole(user, configuredAdminRoles)) {
    return true
  }

  // Respect explicit adminAccess: false on edited built-in or custom roles
  if (hasExplicitAdminAccessDenied(user)) {
    return false
  }

  if (Boolean(resolved.isAdmin(user) || resolved.isEditor(user))) {
    return true
  }

  // Prohibit members who lack explicit admin authorization
  if (resolved.isMember(user)) {
    return false
  }

  return false
}

let resolved: ResolvedRoleChecks = {
  isAdmin: defaultIsAdmin,
  isEditor: defaultIsEditor,
  isMember: defaultIsMember,
  canAccessAdmin: canAccessAdmin,
  hasRole: (user, role) => checkHasRole(user, role),
  hasAnyRole: (user, roles) => checkHasAnyRole(user, roles),
  registeredRoles: () => getRegisteredRoles(),
}

export interface ConfigureRoleChecksOptions {
  isAdmin?: AsaasRoleCheck
  isEditor?: AsaasRoleCheck
  isMember?: AsaasRoleCheck
  canAccessAdmin?: AsaasRoleCheck
  canAccessAdminRoles?: string[]
  adminRoles?: string[]
  roles?: AuthRolesOption
  defaultRegistrationRole?: string
  defaultRole?: string
  auth?: AsaasAuthConfig
}

/**
 * Called once by the Asaas plugin with the host-provided role predicates and configurations.
 *
 * Developers can extend the existing Asaas roles, define frontend-only or admin-panel roles,
 * override built-in roles (`admin`, `editor`, `moderator`, `member`), and set the default
 * registration role.
 */
export function configureRoleChecks(options: ConfigureRoleChecksOptions = {}): void {
  const effectiveRoles = options.auth?.roles ?? options.roles
  if (effectiveRoles) {
    registerRoles(effectiveRoles)
  }

  const effectiveDefaultRole =
    options.auth?.defaultRegistrationRole ??
    options.auth?.defaultRole ??
    options.defaultRegistrationRole ??
    options.defaultRole
  if (effectiveDefaultRole !== undefined) {
    setDefaultRegistrationRole(effectiveDefaultRole)
  }

  const adminCheck = options.isAdmin ?? defaultIsAdmin
  const editorCheck = options.isEditor ?? defaultIsEditor
  const memberCheck =
    options.isMember ?? createDefaultMemberCheck(adminCheck, editorCheck)

  customCanAccessAdminPredicate = options.auth?.canAccessAdmin ?? options.canAccessAdmin

  const extraAdminRoles = options.canAccessAdminRoles || options.adminRoles || []
  const roleDefs = getRoleDefinitions()
  const adminRoleSet = new Set<string>()

  for (const [normalizedRole, def] of Object.entries(roleDefs)) {
    if (def.adminAccess === true) {
      adminRoleSet.add(normalizedRole)
    }
  }

  for (const r of extraAdminRoles) {
    const clean = r.toLowerCase().trim()
    if (!clean) continue
    // Honor canAccessAdminRoles unless adminAccess: false was explicitly declared on the role definition
    const def = roleDefs[clean]
    if (!(def?.explicitAdminAccess && def.adminAccess === false)) {
      adminRoleSet.add(clean)
    }
  }

  configuredAdminRoles = Array.from(adminRoleSet)

  resolved = {
    isAdmin: adminCheck,
    isEditor: editorCheck,
    isMember: memberCheck,
    canAccessAdmin: canAccessAdmin,
    hasRole: (user, role) => checkHasRole(user, role),
    hasAnyRole: (user, roles) => checkHasAnyRole(user, roles),
    registeredRoles: () => getRegisteredRoles(),
  }
}

/** Returns the list of all role values permitted to sign in to the Admin Panel (`/admin`). */
export function getAdminAccessRoles(): string[] {
  return [...configuredAdminRoles]
}

/** Evaluates whether a given role string grants Admin Panel access under current configuration. */
export function canRoleAccessAdmin(role: string | null | undefined): boolean {
  if (!role || typeof role !== 'string') return false
  return canAccessAdmin({ role: role.trim() })
}

/** Re-export for convenience so callers can read default role alongside checks. */
export { getDefaultRegistrationRole }

/** Role predicates resolved from plugin options — use everywhere roles are checked. */
export function getRoleChecks(): ResolvedRoleChecks {
  return resolved
}

/**
 * Checks if a user object or role string has administrative privileges.
 * Automatically respects any custom `isAdmin` predicate or role inheritance configured in the Asaas plugin.
 */
export const isAdmin = (userOrRole: AsaasRoleUser | string | null | undefined): boolean => {
  if (!userOrRole) return false
  if (typeof userOrRole === 'string') return Boolean(resolved.isAdmin({ role: userOrRole }))
  return Boolean(resolved.isAdmin(userOrRole))
}

/**
 * Checks if a user object or role string has editor or administrative privileges.
 * Automatically respects any custom `isEditor` or `isAdmin` predicate or role inheritance configured in the Asaas plugin.
 */
export const isEditor = (userOrRole: AsaasRoleUser | string | null | undefined): boolean => {
  if (!userOrRole) return false
  if (typeof userOrRole === 'string') {
    const syntheticUser = { role: userOrRole }
    return Boolean(resolved.isEditor(syntheticUser) || resolved.isAdmin(syntheticUser))
  }
  return Boolean(resolved.isEditor(userOrRole) || resolved.isAdmin(userOrRole))
}

/**
 * Checks if a user object represents an authenticated user.
 */
export const isAuthenticated = (user: AsaasRoleUser | null | undefined): boolean => {
  return isAuthenticatedUser(user)
}

/**
 * Checks if a user object or role string has member privileges.
 * In Asaas, any authenticated user that is not staff, moderator, or admin is treated as Member by default.
 * Note: Member users are strictly NOT allowed to access the admin panel.
 */
export const isMember = (userOrRole: AsaasRoleUser | string | null | undefined): boolean => {
  if (!userOrRole) return false
  if (typeof userOrRole === 'string') return Boolean(resolved.isMember({ role: userOrRole }))
  return Boolean(resolved.isMember(userOrRole))
}
