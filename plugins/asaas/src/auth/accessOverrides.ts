import type { Config, CollectionConfig, GlobalConfig } from 'payload'
import {
  hasRole,
  type GlobalRoleOperation,
  type ResolvedRoleDefinition,
  type RoleCollectionPermission,
  type RoleGlobalPermission,
  type RoleOperation,
} from './roles'

/**
 * Access override definition for a single collection.
 *
 * Can be:
 * - A partial access object: `{ create: ..., read: ..., update: ..., delete: ..., admin: ... }`
 * - A transform function: `(defaultAccess) => ({ ...defaultAccess, update: customPredicate })`
 */
export type CollectionAccessOverride =
  | Partial<CollectionConfig['access']>
  | ((defaultAccess?: CollectionConfig['access']) => CollectionConfig['access'])

/**
 * Access override definition for a single global.
 *
 * Can be:
 * - A partial access object: `{ read: ..., update: ... }`
 * - A transform function: `(defaultAccess) => ({ ...defaultAccess, update: customPredicate })`
 */
export type GlobalAccessOverride =
  | Partial<GlobalConfig['access']>
  | ((defaultAccess?: GlobalConfig['access']) => GlobalConfig['access'])

/**
 * Configuration mapping collection and global slugs to access overrides.
 */
export interface AccessOverridesConfig {
  /**
   * Access overrides for collections by slug.
   * Works on any core Asaas collection (e.g. 'users', 'posts', 'pages', 'faqs', 'profiles')
   * or underlying plugin collection (e.g. 'categories', 'orders', 'products', 'reservations',
   * 'badges', 'newsletters', 'social-likes', 'social-reviews', 'shipping-zones').
   */
  collections?: Record<string, CollectionAccessOverride>

  /**
   * Access overrides for globals by slug.
   * Works on any core Asaas global (e.g. 'website-settings', 'payment-settings', 'header', 'footer', 'auth-settings').
   */
  globals?: Record<string, GlobalAccessOverride>
}

/**
 * Applies collection and global access overrides onto a Payload configuration.
 *
 * Executed after all core collections and companion plugins are loaded, ensuring
 * that developers can customize, extend, or replace access control rules for ANY collection or global.
 */
export function applyAccessOverrides(
  config: Config,
  overrides?: AccessOverridesConfig,
): Config {
  if (!overrides) return config

  // 1. Apply collection access overrides
  if (overrides.collections && config.collections && Array.isArray(config.collections)) {
    const colOverrides = overrides.collections
    for (const col of config.collections) {
      const override = colOverrides[col.slug]
      if (override) {
        if (typeof override === 'function') {
          col.access = override(col.access)
        } else if (typeof override === 'object' && override !== null) {
          col.access = {
            ...(col.access || {}),
            ...override,
          }
        }
      }
    }
  }

  // 2. Apply global access overrides
  if (overrides.globals && config.globals && Array.isArray(config.globals)) {
    const globOverrides = overrides.globals
    for (const glob of config.globals) {
      const override = globOverrides[glob.slug]
      if (override) {
        if (typeof override === 'function') {
          glob.access = override(glob.access)
        } else if (typeof override === 'object' && override !== null) {
          glob.access = {
            ...(glob.access || {}),
            ...override,
          }
        }
      }
    }
  }

  return config
}

const COLLECTION_OPS: RoleOperation[] = [
  'create',
  'read',
  'update',
  'delete',
  'admin',
  'readVersions',
  'unlock',
]

const GLOBAL_OPS: GlobalRoleOperation[] = ['read', 'update', 'readVersions']

function resolveCollectionOpMatrix(
  perm: RoleCollectionPermission | undefined,
  allowAdminImplicit: boolean,
  isUsersAdminOp: boolean,
): Partial<Record<RoleOperation, boolean>> {
  if (perm === undefined) return {}
  if (perm === true) {
    const out: Partial<Record<RoleOperation, boolean>> = {
      create: true,
      read: true,
      update: true,
      delete: true,
      readVersions: true,
      unlock: true,
    }
    if (allowAdminImplicit && !isUsersAdminOp) {
      out.admin = true
    }
    return out
  }
  if (perm === false) {
    const out: Partial<Record<RoleOperation, boolean>> = {
      create: false,
      read: false,
      update: false,
      delete: false,
      readVersions: false,
      unlock: false,
    }
    if (!isUsersAdminOp) {
      out.admin = false
    }
    return out
  }
  if (perm === 'read-only') {
    const out: Partial<Record<RoleOperation, boolean>> = {
      read: true,
      create: false,
      update: false,
      delete: false,
      readVersions: true,
      unlock: false,
    }
    if (allowAdminImplicit && !isUsersAdminOp) {
      out.admin = true
    }
    return out
  }
  if (Array.isArray(perm)) {
    const out: Partial<Record<RoleOperation, boolean>> = {}
    for (const op of perm) {
      if (COLLECTION_OPS.includes(op)) {
        out[op] = true
      }
    }
    if (allowAdminImplicit && !isUsersAdminOp && out.read === true && out.admin === undefined) {
      out.admin = true
    }
    return out
  }
  if (typeof perm === 'object') {
    const out: Partial<Record<RoleOperation, boolean>> = {}
    for (const op of COLLECTION_OPS) {
      if (typeof perm[op] === 'boolean') {
        out[op] = perm[op]
      }
    }
    if (allowAdminImplicit && !isUsersAdminOp && out.read === true && out.admin === undefined) {
      out.admin = true
    }
    return out
  }
  return {}
}

function resolveGlobalOpMatrix(
  perm: RoleGlobalPermission | undefined,
): Partial<Record<GlobalRoleOperation, boolean>> {
  if (perm === undefined) return {}
  if (perm === true) {
    return { read: true, update: true, readVersions: true }
  }
  if (perm === false) {
    return { read: false, update: false, readVersions: false }
  }
  if (perm === 'read-only') {
    return { read: true, update: false, readVersions: true }
  }
  if (Array.isArray(perm)) {
    const out: Partial<Record<GlobalRoleOperation, boolean>> = {}
    for (const op of perm) {
      if (GLOBAL_OPS.includes(op)) {
        out[op] = true
      }
    }
    return out
  }
  if (typeof perm === 'object') {
    const out: Partial<Record<GlobalRoleOperation, boolean>> = {}
    for (const op of GLOBAL_OPS) {
      if (typeof perm[op] === 'boolean') {
        out[op] = perm[op]
      }
    }
    return out
  }
  return {}
}

function getEffectiveRoleCollectionOpDecision(
  def: ResolvedRoleDefinition,
  slug: string,
  op: RoleOperation,
): boolean | undefined {
  const wildcardMatrix = resolveCollectionOpMatrix(
    def.collections?.['*'],
    def.adminAccess,
    slug === 'users',
  )
  const slugMatrix = resolveCollectionOpMatrix(
    def.collections?.[slug],
    def.adminAccess,
    slug === 'users',
  )
  if (typeof slugMatrix[op] === 'boolean') return slugMatrix[op]
  if (typeof wildcardMatrix[op] === 'boolean') return wildcardMatrix[op]
  return undefined
}

function getEffectiveRoleGlobalOpDecision(
  def: ResolvedRoleDefinition,
  slug: string,
  op: GlobalRoleOperation,
): boolean | undefined {
  const wildcardMatrix = resolveGlobalOpMatrix(def.globals?.['*'])
  const slugMatrix = resolveGlobalOpMatrix(def.globals?.[slug])
  if (typeof slugMatrix[op] === 'boolean') return slugMatrix[op]
  if (typeof wildcardMatrix[op] === 'boolean') return wildcardMatrix[op]
  return undefined
}

function evaluateUserRoleDecision(
  user: any,
  defs: ResolvedRoleDefinition[],
  getDecision: (def: ResolvedRoleDefinition) => boolean | undefined,
): boolean | undefined {
  if (!user || typeof user !== 'object') return undefined
  let matchedExplicitFalse = false
  for (const def of defs) {
    if (!hasRole(user, def.value)) continue
    const decision = getDecision(def)
    if (decision === true) return true
    if (decision === false) matchedExplicitFalse = true
  }
  return matchedExplicitFalse ? false : undefined
}

/**
 * Applies per-role collection and global permission overrides declared via
 * `RoleDefinition.collections` and `RoleDefinition.globals` onto the Payload config.
 *
 * Executed before explicit `accessOverrides` so role matrices layer cleanly beneath
 * direct function overrides.
 */
export function applyRolePermissions(
  config: Config,
  roleDefinitions?: Record<string, ResolvedRoleDefinition>,
): Config {
  if (!roleDefinitions) return config
  const defs = Object.values(roleDefinitions).filter(
    (d) =>
      Object.keys(d.collections || {}).length > 0 ||
      Object.keys(d.globals || {}).length > 0,
  )
  if (defs.length === 0) return config

  // 1. Wrap collections that have any role-level permission rules
  if (Array.isArray(config.collections)) {
    for (const col of config.collections) {
      const hasAnyRuleForCollection = defs.some(
        (d) => col.slug in (d.collections || {}) || '*' in (d.collections || {}),
      )
      if (!hasAnyRuleForCollection) continue

      const existingAccess: Record<string, any> = { ...(col.access || {}) }
      const wrappedAccess: Record<string, any> = { ...existingAccess }

      for (const op of COLLECTION_OPS) {
        const hasOpRule = defs.some(
          (d) => getEffectiveRoleCollectionOpDecision(d, col.slug, op) !== undefined,
        )
        if (!hasOpRule) continue

        const baseFn = existingAccess[op]
        wrappedAccess[op] = (args: any) => {
          const user = args?.req?.user
          const decision = evaluateUserRoleDecision(user, defs, (d) =>
            getEffectiveRoleCollectionOpDecision(d, col.slug, op),
          )
          if (decision !== undefined) {
            return decision
          }
          if (typeof baseFn === 'function') {
            return baseFn(args)
          }
          if (typeof baseFn === 'boolean') {
            return baseFn
          }
          return Boolean(user)
        }
      }

      col.access = wrappedAccess as CollectionConfig['access']

      // Reconcile admin sidebar visibility for admin-panel roles explicitly granted or denied
      if (col.slug !== 'users') {
        const prevHidden = col.admin?.hidden
        const hasHiddenAffectingRule = defs.some(
          (d) =>
            d.adminAccess &&
            (getEffectiveRoleCollectionOpDecision(d, col.slug, 'read') !== undefined ||
              getEffectiveRoleCollectionOpDecision(d, col.slug, 'admin') !== undefined),
        )
        if (hasHiddenAffectingRule) {
          col.admin = {
            ...(col.admin || {}),
            hidden: (args: any) => {
              const user = args?.user
              if (user) {
                const adminDecision = evaluateUserRoleDecision(user, defs, (d) =>
                  d.adminAccess
                    ? getEffectiveRoleCollectionOpDecision(d, col.slug, 'admin')
                    : undefined,
                )
                if (adminDecision === true) return false
                if (adminDecision === false) return true

                const readDecision = evaluateUserRoleDecision(user, defs, (d) =>
                  d.adminAccess
                    ? getEffectiveRoleCollectionOpDecision(d, col.slug, 'read')
                    : undefined,
                )
                if (readDecision === true) return false
                if (readDecision === false) return true
              }
              if (typeof prevHidden === 'function') return prevHidden(args)
              return Boolean(prevHidden)
            },
          }
        }
      }
    }
  }

  // 2. Wrap globals that have any role-level permission rules
  if (Array.isArray(config.globals)) {
    for (const glob of config.globals) {
      const hasAnyRuleForGlobal = defs.some(
        (d) => glob.slug in (d.globals || {}) || '*' in (d.globals || {}),
      )
      if (!hasAnyRuleForGlobal) continue

      const existingAccess: Record<string, any> = { ...(glob.access || {}) }
      const wrappedAccess: Record<string, any> = { ...existingAccess }

      for (const op of GLOBAL_OPS) {
        const hasOpRule = defs.some(
          (d) => getEffectiveRoleGlobalOpDecision(d, glob.slug, op) !== undefined,
        )
        if (!hasOpRule) continue

        const baseFn = existingAccess[op]
        wrappedAccess[op] = (args: any) => {
          const user = args?.req?.user
          const decision = evaluateUserRoleDecision(user, defs, (d) =>
            getEffectiveRoleGlobalOpDecision(d, glob.slug, op),
          )
          if (decision !== undefined) {
            return decision
          }
          if (typeof baseFn === 'function') {
            return baseFn(args)
          }
          if (typeof baseFn === 'boolean') {
            return baseFn
          }
          return Boolean(user)
        }
      }

      glob.access = wrappedAccess as GlobalConfig['access']

      const prevHidden = glob.admin?.hidden
      const hasHiddenAffectingRule = defs.some(
        (d) => d.adminAccess && getEffectiveRoleGlobalOpDecision(d, glob.slug, 'read') !== undefined,
      )
      if (hasHiddenAffectingRule) {
        glob.admin = {
          ...(glob.admin || {}),
          hidden: (args: any) => {
            const user = args?.user
            if (user) {
              const readDecision = evaluateUserRoleDecision(user, defs, (d) =>
                d.adminAccess ? getEffectiveRoleGlobalOpDecision(d, glob.slug, 'read') : undefined,
              )
              if (readDecision === true) return false
              if (readDecision === false) return true
            }
            if (typeof prevHidden === 'function') return prevHidden(args)
            return Boolean(prevHidden)
          },
        }
      }
    }
  }

  return config
}
