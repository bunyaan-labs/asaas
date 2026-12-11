/**
 * Base built-in roles provided by Asaas.
 *
 * Developers are intended to use and extend these existing base roles rather than
 * creating disconnected admin, editor, or member equivalents.
 */
export const BASE_ROLES = {
  Admin: 'admin',
  Editor: 'editor',
  Member: 'member',
} as const

export type BaseRole = (typeof BASE_ROLES)[keyof typeof BASE_ROLES]

export interface RoleOption {
  label: string | Record<string, string>
  value: string
}

export type RoleOperation =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'admin'
  | 'readVersions'
  | 'unlock'

export type GlobalRoleOperation = 'read' | 'update' | 'readVersions'

export type RoleCollectionPermission =
  | boolean
  | 'read-only'
  | RoleOperation[]
  | Partial<Record<RoleOperation, boolean>>

export type RoleGlobalPermission =
  | boolean
  | 'read-only'
  | GlobalRoleOperation[]
  | Partial<Record<GlobalRoleOperation, boolean>>

export type RoleInheritance = 'admin' | 'editor' | 'member' | 'none' | (string & {})

export interface RoleDefinition {
  label?: string | Record<string, string>
  description?: string | Record<string, string>
  /**
   * Whether users with this role can sign in to and access the Payload Admin Panel (`/admin`).
   * Defaults to `false` for newly created roles (frontend-only), and preserves existing defaults
   * (`admin: true`, `editor: true`, `member: false`) when modifying built-in roles unless overridden.
   */
  adminAccess?: boolean
  /**
   * Base role whose default Asaas collection and global permissions this role inherits.
   * Defaults to `'member'` for new roles. Pass `'none'` for no inherited permissions.
   */
  inherits?: RoleInheritance
  /**
   * Per-collection permission overrides (keyed by collection slug, or `'*'` for all collections).
   */
  collections?: Record<string, RoleCollectionPermission>
  /**
   * Per-global permission overrides (keyed by global slug, or `'*'` for all globals).
   */
  globals?: Record<string, RoleGlobalPermission>
  /**
   * Optional 2FA policy override for this role.
   */
  twoFactor?: 'required' | 'optional' | 'exempt' | boolean
  /**
   * Optional display order hint.
   */
  sortOrder?: number
}

export interface ResolvedRoleDefinition {
  value: string
  label: string | Record<string, string>
  description?: string | Record<string, string>
  adminAccess: boolean
  inherits: RoleInheritance
  collections: Record<string, RoleCollectionPermission>
  globals: Record<string, RoleGlobalPermission>
  twoFactor?: 'required' | 'optional' | 'exempt' | boolean
  sortOrder?: number
  isBuiltIn: boolean
  explicitAdminAccess?: boolean
}

export type AuthRolesOption =
  | Record<string, RoleDefinition | string>
  | Array<string | RoleOption | ({ value: string } & RoleDefinition)>

export interface AsaasAuthConfig {
  /**
   * Default role assigned to newly registered users when no Register block override applies.
   */
  defaultRegistrationRole?: string
  /**
   * Alias for `defaultRegistrationRole`.
   */
  defaultRole?: string
  /**
   * Role definitions or extensions: add frontend-only roles, add admin-panel roles,
   * or override built-in Asaas roles (`admin`, `editor`, `member`, `moderator`).
   */
  roles?: AuthRolesOption
  /**
   * Optional custom predicate controlling Admin Panel (`/admin`) access.
   */
  canAccessAdmin?: (user: any) => boolean
}

function createDefaultRoleDefinitions(): Map<string, ResolvedRoleDefinition> {
  return new Map([
    [
      BASE_ROLES.Admin,
      {
        value: BASE_ROLES.Admin,
        label: { en: 'Admin', ar: 'مدير' },
        adminAccess: true,
        inherits: BASE_ROLES.Admin,
        collections: {},
        globals: {},
        isBuiltIn: true,
      },
    ],
    [
      BASE_ROLES.Editor,
      {
        value: BASE_ROLES.Editor,
        label: { en: 'Editor', ar: 'محرر' },
        adminAccess: true,
        inherits: BASE_ROLES.Editor,
        collections: {},
        globals: {},
        isBuiltIn: true,
      },
    ],
    [
      BASE_ROLES.Member,
      {
        value: BASE_ROLES.Member,
        label: { en: 'Member', ar: 'عضو' },
        adminAccess: false,
        inherits: BASE_ROLES.Member,
        collections: {},
        globals: {},
        isBuiltIn: true,
      },
    ],
  ])
}

/**
 * Mutable registry of all active roles.
 * Initialized with the three core base roles and extended by developers.
 */
const registeredRoles: Record<string, string> = {
  ...BASE_ROLES,
}

const registeredRoleOptions: Map<string, RoleOption> = new Map([
  [BASE_ROLES.Admin, { label: { en: 'Admin', ar: 'مدير' }, value: BASE_ROLES.Admin }],
  [BASE_ROLES.Editor, { label: { en: 'Editor', ar: 'محرر' }, value: BASE_ROLES.Editor }],
  [BASE_ROLES.Member, { label: { en: 'Member', ar: 'عضو' }, value: BASE_ROLES.Member }],
])

const registeredRoleDefinitions: Map<string, ResolvedRoleDefinition> = createDefaultRoleDefinitions()

let defaultRegistrationRole: string = BASE_ROLES.Member

/**
 * The Asaas Roles registry object.
 * Contains base roles (Admin, Editor, Member) and any developer-extended roles.
 */
export const Roles: Record<string, string> & typeof BASE_ROLES = registeredRoles as any

export type Roles = typeof BASE_ROLES[keyof typeof BASE_ROLES] | string
export type Role = Roles

/**
 * Humanizes a role key or value into a display title.
 * Example: 'customer_support' -> 'Customer Support', 'super-admin' -> 'Super Admin'
 */
export function humanizeRoleLabel(roleName: string): string {
  if (!roleName) return ''
  return roleName
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

/**
 * Converts a string role into a PascalCase key for object indexing.
 * Example: 'customer_support' -> 'CustomerSupport', 'doctor' -> 'Doctor'
 */
function toPascalCaseKey(str: string): string {
  if (!str) return ''
  return str
    .replace(/[_-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
}

/**
 * Extends the existing Asaas roles with custom developer roles.
 *
 * Preserves existing Asaas base roles (Admin, Editor, Member) and builds on top of them.
 * Returns the augmented roles object with full TypeScript type inference.
 *
 * Example:
 * ```ts
 * export const AppRoles = extendRoles({
 *   Doctor: 'doctor',
 *   Nurse: 'nurse',
 *   Manager: 'manager',
 * })
 *
 * console.log(AppRoles.Admin)  // 'admin'
 * console.log(AppRoles.Doctor) // 'doctor'
 * ```
 */
export function extendRoles<T extends Record<string, string>>(
  customRoles: T,
  options?: {
    labels?: Partial<Record<keyof T, string | Record<string, string>>>
  },
): typeof BASE_ROLES & T {
  for (const [key, val] of Object.entries(customRoles)) {
    if (typeof val === 'string' && val.trim()) {
      const cleanVal = val.trim()
      const cleanKey = key.trim()
      registeredRoles[cleanKey] = cleanVal
      ;(Roles as any)[cleanKey] = cleanVal

      const customLabel = options?.labels?.[key as keyof T]
      const label = customLabel || humanizeRoleLabel(cleanKey || cleanVal)
      registeredRoleOptions.set(cleanVal, { label, value: cleanVal })
      const normalizedVal = cleanVal.toLowerCase()
      const existingDef = registeredRoleDefinitions.get(normalizedVal)
      if (!existingDef) {
        registeredRoleDefinitions.set(normalizedVal, {
          value: cleanVal,
          label,
          adminAccess: false,
          inherits: BASE_ROLES.Member,
          collections: {},
          globals: {},
          isBuiltIn: false,
        })
      }
    }
  }

  return Roles as typeof BASE_ROLES & T
}

function isRoleDefinitionObject(val: unknown): val is RoleDefinition {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val))
}

function mergePermissionMaps<T>(
  base: Record<string, T>,
  override: Record<string, T> | undefined,
): Record<string, T> {
  if (!override) return { ...base }
  const next: Record<string, T> = { ...base }
  for (const [slug, perm] of Object.entries(override)) {
    const prevPerm = next[slug]
    if (
      prevPerm &&
      typeof prevPerm === 'object' &&
      !Array.isArray(prevPerm) &&
      perm &&
      typeof perm === 'object' &&
      !Array.isArray(perm)
    ) {
      next[slug] = { ...prevPerm, ...perm }
    } else {
      next[slug] = perm
    }
  }
  return next
}

function upsertRoleDefinition(roleKey: string, def: RoleDefinition): ResolvedRoleDefinition {
  const cleanVal = roleKey.trim()
  const normalized = cleanVal.toLowerCase()
  const key = toPascalCaseKey(cleanVal) || cleanVal
  if (!(normalized in BASE_ROLES) && !(key in BASE_ROLES)) {
    registeredRoles[key] = cleanVal
    ;(Roles as any)[key] = cleanVal
  } else {
    // Keep built-in key canonical while ensuring value is present in Roles
    const matchingBaseEntry = Object.entries(BASE_ROLES).find(([, v]) => v === normalized)
    if (matchingBaseEntry) {
      registeredRoles[matchingBaseEntry[0]] = matchingBaseEntry[1]
    }
  }

  const existingDef = registeredRoleDefinitions.get(normalized)
  const existingOpt = registeredRoleOptions.get(normalized) ?? registeredRoleOptions.get(cleanVal)
  const canonicalValue = existingDef?.value ?? (existingOpt?.value || cleanVal)
  const label = def.label ?? existingDef?.label ?? existingOpt?.label ?? humanizeRoleLabel(canonicalValue)

  const resolved: ResolvedRoleDefinition = {
    value: canonicalValue,
    label,
    description: def.description ?? existingDef?.description,
    adminAccess:
      typeof def.adminAccess === 'boolean'
        ? def.adminAccess
        : existingDef
          ? existingDef.adminAccess
          : false,
    inherits: def.inherits ?? existingDef?.inherits ?? BASE_ROLES.Member,
    collections: mergePermissionMaps(existingDef?.collections ?? {}, def.collections),
    globals: mergePermissionMaps(existingDef?.globals ?? {}, def.globals),
    twoFactor: def.twoFactor !== undefined ? def.twoFactor : existingDef?.twoFactor,
    sortOrder: def.sortOrder !== undefined ? def.sortOrder : existingDef?.sortOrder,
    isBuiltIn: existingDef?.isBuiltIn ?? Object.values(BASE_ROLES).includes(normalized as BaseRole),
    explicitAdminAccess:
      typeof def.adminAccess === 'boolean' ? true : existingDef?.explicitAdminAccess,
  }

  registeredRoleDefinitions.set(normalized, resolved)
  registeredRoleOptions.set(canonicalValue, { label, value: canonicalValue })
  return resolved
}

/**
 * Identity helper with strong TypeScript inference for defining a custom or overridden role.
 */
export function defineRole<T extends RoleDefinition>(definition: T): T {
  return definition
}

/**
 * Identity helper with strong TypeScript inference for defining `asaasPlugin({ auth })`.
 */
export function defineAuthConfig<T extends AsaasAuthConfig>(config: T): T {
  return config
}

/**
 * Registers or updates rich role definitions in the global registry.
 */
export function registerRoleDefinitions(
  definitions: Record<string, RoleDefinition | string> | undefined | null,
): void {
  if (!definitions || typeof definitions !== 'object') return
  for (const [roleKey, rawDef] of Object.entries(definitions)) {
    const cleanKey = roleKey.trim()
    if (!cleanKey) continue
    if (typeof rawDef === 'string') {
      const cleanVal = rawDef.trim() || cleanKey
      registerRoles({ [toPascalCaseKey(cleanKey) || cleanKey]: cleanVal })
    } else if (rawDef && typeof rawDef === 'object') {
      upsertRoleDefinition(cleanKey, rawDef)
    }
  }
}

/**
 * Registers custom roles from an array or dictionary into the Asaas role registry.
 *
 * Supports:
 * - Rich role definition dictionary: `{ vip: { inherits: 'member' }, ops: { adminAccess: true, collections: { orders: 'read-only' } } }`
 * - Object dictionary: `{ Doctor: 'doctor', Nurse: 'nurse' }`
 * - Array of string values: `['doctor', 'nurse', 'manager']`
 * - Array of role options / rich role objects: `[{ label: 'Medical Doctor', value: 'doctor', adminAccess: true }]`
 */
export function registerRoles(roles: AuthRolesOption | undefined | null): void {
  if (!roles) return

  if (Array.isArray(roles)) {
    for (const r of roles) {
      if (typeof r === 'string' && r.trim()) {
        const cleanVal = r.trim()
        upsertRoleDefinition(cleanVal, {})
      } else if (r && typeof r === 'object' && typeof (r as any).value === 'string') {
        const { value, ...rest } = r as { value: string } & RoleDefinition
        const cleanVal = value.trim()
        if (cleanVal) {
          upsertRoleDefinition(cleanVal, rest)
        }
      }
    }
  } else if (typeof roles === 'object') {
    const hasRichDefs = Object.values(roles).some((val) => isRoleDefinitionObject(val))
    if (hasRichDefs) {
      registerRoleDefinitions(roles as Record<string, RoleDefinition | string>)
    } else {
      extendRoles(roles as Record<string, string>)
    }
  }
}

/**
 * Returns the resolved definition for a role (built-in or developer-registered), if any.
 */
export function getRoleDefinition(role: string | null | undefined): ResolvedRoleDefinition | undefined {
  if (!role || typeof role !== 'string') return undefined
  return registeredRoleDefinitions.get(role.trim().toLowerCase())
}

/**
 * Returns a snapshot map (keyed by canonical lowercase role value) of all resolved role definitions.
 */
export function getRoleDefinitions(): Record<string, ResolvedRoleDefinition> {
  const result: Record<string, ResolvedRoleDefinition> = {}
  for (const [key, def] of registeredRoleDefinitions.entries()) {
    result[key] = {
      ...def,
      collections: { ...def.collections },
      globals: { ...def.globals },
    }
  }
  return result
}

/**
 * Checks whether a role value is registered in the active Asaas role registry.
 */
export function isRegisteredRole(role: string | null | undefined): boolean {
  if (!role || typeof role !== 'string') return false
  const normalized = role.trim().toLowerCase()
  if (!normalized) return false
  if (registeredRoleDefinitions.has(normalized)) return true
  for (const val of Object.values(registeredRoles)) {
    if (typeof val === 'string' && val.trim().toLowerCase() === normalized) {
      return true
    }
  }
  for (const opt of registeredRoleOptions.values()) {
    if (opt.value.trim().toLowerCase() === normalized) {
      return true
    }
  }
  return false
}

/**
 * Returns the configured default role assigned to newly registered users.
 */
export function getDefaultRegistrationRole(): string {
  return defaultRegistrationRole || BASE_ROLES.Member
}

/**
 * Updates the global default registration role assigned to newly registered users.
 */
export function setDefaultRegistrationRole(role: string | null | undefined): string {
  if (typeof role === 'string' && role.trim()) {
    const clean = role.trim()
    const def = getRoleDefinition(clean)
    defaultRegistrationRole = def?.value ?? clean
  } else {
    defaultRegistrationRole = BASE_ROLES.Member
  }
  return defaultRegistrationRole
}

/**
 * Retrieves a snapshot dictionary of all registered roles (base + extended).
 */
export function getRegisteredRoles(): Record<string, string> {
  return { ...registeredRoles }
}

/**
 * Alias for `getRegisteredRoles`.
 */
export function getRoles(): Record<string, string> {
  return getRegisteredRoles()
}

/**
 * Returns formatted select field options for Payload CMS schemas (e.g. Users collection).
 * Automatically includes base Asaas roles (Admin, Editor, Member) and all developer-extended roles.
 */
export function getRoleOptions(): RoleOption[] {
  const options = Array.from(registeredRoleOptions.values())
  const defs = registeredRoleDefinitions
  return options.sort((a, b) => {
    const orderA = defs.get(a.value.toLowerCase())?.sortOrder
    const orderB = defs.get(b.value.toLowerCase())?.sortOrder
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB
    if (orderA !== undefined) return -1
    if (orderB !== undefined) return 1
    return 0
  })
}

/**
 * Resets the roles registry back to default base roles.
 * Primarily useful for isolated unit/integration tests.
 */
export function resetRoles(): void {
  for (const key of Object.keys(registeredRoles)) {
    if (!(key in BASE_ROLES)) {
      delete registeredRoles[key]
      delete (Roles as any)[key]
    }
  }
  registeredRoleOptions.clear()
  registeredRoleOptions.set(BASE_ROLES.Admin, { label: { en: 'Admin', ar: 'مدير' }, value: BASE_ROLES.Admin })
  registeredRoleOptions.set(BASE_ROLES.Editor, { label: { en: 'Editor', ar: 'محرر' }, value: BASE_ROLES.Editor })
  registeredRoleOptions.set(BASE_ROLES.Member, { label: { en: 'Member', ar: 'عضو' }, value: BASE_ROLES.Member })

  registeredRoleDefinitions.clear()
  for (const [k, v] of createDefaultRoleDefinitions().entries()) {
    registeredRoleDefinitions.set(k, v)
  }
  defaultRegistrationRole = BASE_ROLES.Member
}

/**
 * Checks if a given user holds a specific role or any role from a list.
 * Inspects both `user.role` (string) and `user.roles` (string array).
 */
export function hasRole(
  user: { role?: unknown; roles?: unknown } | null | undefined,
  role: string | string[],
): boolean {
  if (!user || typeof user !== 'object') return false
  const targetRoles = Array.isArray(role) ? role : [role]
  const normalizedTargets = targetRoles.map((r) => r.toLowerCase().trim())

  // Check single role property
  if (typeof user.role === 'string') {
    if (normalizedTargets.includes(user.role.toLowerCase().trim())) {
      return true
    }
  }

  // Check roles array
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (typeof r === 'string' && normalizedTargets.includes(r.toLowerCase().trim())) {
        return true
      }
    }
  }

  return false
}

/**
 * Checks if a user has any of the given roles.
 * Alias for `hasRole(user, roles)`.
 */
export function hasAnyRole(
  user: { role?: unknown; roles?: unknown } | null | undefined,
  roles: string[],
): boolean {
  return hasRole(user, roles)
}

/**
 * Checks if a user holds all of the specified roles.
 */
export function hasAllRoles(
  user: { role?: unknown; roles?: unknown } | null | undefined,
  roles: string[],
): boolean {
  if (!user || roles.length === 0) return false
  return roles.every((r) => hasRole(user, r))
}

/**
 * Checks if a user has a specific role.
 */
export function isUserInRole(
  user: { role?: unknown; roles?: unknown } | null | undefined,
  role: string,
): boolean {
  return hasRole(user, role)
}

/**
 * Returns a Payload access predicate function that grants access
 * only if the authenticated user holds any of the specified roles.
 *
 * Example:
 * ```ts
 * access: {
 *   create: allowRoles(['admin', 'doctor']),
 *   read: allowRoles(['admin', 'doctor', 'nurse', 'editor']),
 * }
 * ```
 */
export function allowRoles(
  roles: string | string[],
): (args: { req: { user?: any } }) => boolean {
  const targetRoles = Array.isArray(roles) ? roles : [roles]
  return ({ req }) => hasRole(req?.user, targetRoles)
}

/**
 * Convenience helper to create a complete Payload collection access control object
 * from a role matrix mapping operations to allowed roles.
 *
 * Example:
 * ```ts
 * access: allowRoleAccess({
 *   read: ['admin', 'editor', 'doctor'],
 *   create: ['admin', 'doctor'],
 *   update: ['admin', 'doctor'],
 *   delete: ['admin'],
 * })
 * ```
 */
export function allowRoleAccess(matrix: {
  create?: string | string[]
  read?: string | string[]
  update?: string | string[]
  delete?: string | string[]
  admin?: string | string[]
  readVersions?: string | string[]
  unlock?: string | string[]
}): Record<string, (args: { req: { user?: any } }) => boolean> {
  const result: Record<string, (args: { req: { user?: any } }) => boolean> = {}
  for (const [operation, roles] of Object.entries(matrix)) {
    if (roles) {
      result[operation] = allowRoles(roles)
    }
  }
  return result
}
