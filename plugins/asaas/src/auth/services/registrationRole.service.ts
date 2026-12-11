import 'only-server'
import crypto from 'node:crypto'
import { APIError, type CollectionBeforeValidateHook, type Payload } from 'payload'
import { verifyPassword } from 'better-auth/crypto'
import {
  BASE_ROLES,
  getDefaultRegistrationRole,
  getRoleDefinition,
  getRoleOptions,
  isRegisteredRole,
} from '../roles'
import { canAccessAdmin, canRoleAccessAdmin, getAdminAccessRoles } from '../roleChecks'
import {
  getCookieHeaderString,
  parseCookieHeader,
  resolveAuthCookiePrefix,
  resolveAuthSecret,
} from '../twoFactorSsoBypass'

export const RESOLVED_REGISTRATION_ROLE_HEADER = 'x-asaas-resolved-registration-role'
export const REGISTRATION_ROLE_CONTEXT_COOKIE_SUFFIX = 'asaas_reg_ctx'

const CONFIRMATION_TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes
const INTERNAL_ROLE_HEADER_TTL_MS = 60 * 1000 // 60 seconds
const REGISTRATION_CONTEXT_COOKIE_TTL_MS = 15 * 60 * 1000 // 15 minutes

interface AdminRoleConfirmationPayload {
  kind: 'admin-role-confirm'
  uid: string
  role: string
  exp: number
}

interface SignedResolvedRolePayload {
  kind: 'resolved-reg-role'
  role: string
  exp: number
}

interface SignedRegistrationContextPayload {
  kind: 'reg-ctx'
  pid?: string
  bid?: string
  exp: number
}

export interface RoleMetadataEntry {
  value: string
  label: string | Record<string, string>
  description?: string | Record<string, string>
  adminAccess: boolean
  inherits: string
  isDefaultRegistrationRole: boolean
  isBuiltIn: boolean
}

export interface RoleMetadataResult {
  roles: RoleMetadataEntry[]
  defaultRegistrationRole: string
  adminAccessRoles: string[]
}

export interface RegisterBlockLike {
  id?: string | null
  blockType?: string | null
  assignedRole?: string | null
  assignedRoleConfirmed?: boolean | null
  assignedRoleConfirmationToken?: string | null
  [key: string]: unknown
}

function getEffectiveHmacSecret(payload?: any): string {
  const secret = resolveAuthSecret(payload)
  if (secret) return secret
  // Deterministic dev/test fallback when no secret env is configured in unit tests
  return 'asaas-dev-registration-role-hmac-secret'
}

function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function signHmacPayload(data: object, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

function verifyHmacPayload<T extends { exp?: number }>(
  token: string | null | undefined,
  secret: string,
): T | null {
  if (!token || typeof token !== 'string') return null
  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0) return null
  const encoded = token.slice(0, dotIdx)
  const providedSig = token.slice(dotIdx + 1)
  if (!encoded || !providedSig) return null

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url')
  if (!constantTimeEqual(providedSig, expectedSig)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T
    if (!parsed || typeof parsed !== 'object') return null
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null
    return parsed
  } catch {
    return null
  }
}

export function createAdminRoleAssignmentToken(params: {
  payload?: any
  userId: string | number
  role: string
}): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + CONFIRMATION_TOKEN_TTL_MS
  const secret = getEffectiveHmacSecret(params.payload)
  const data: AdminRoleConfirmationPayload = {
    kind: 'admin-role-confirm',
    uid: String(params.userId),
    role: params.role.trim().toLowerCase(),
    exp: expiresAt,
  }
  return {
    token: signHmacPayload(data, secret),
    expiresAt,
  }
}

export function verifyAdminRoleAssignmentToken(params: {
  payload?: any
  token: string | null | undefined
  userId?: string | number | null
  role: string | null | undefined
}): boolean {
  if (!params.token || !params.role) return false
  const secret = getEffectiveHmacSecret(params.payload)
  const decoded = verifyHmacPayload<AdminRoleConfirmationPayload>(params.token, secret)
  if (!decoded || decoded.kind !== 'admin-role-confirm') return false
  if (decoded.role !== params.role.trim().toLowerCase()) return false
  if (params.userId !== undefined && params.userId !== null) {
    if (decoded.uid !== String(params.userId)) return false
  }
  return true
}

export function createSignedResolvedRoleHeader(params: {
  payload?: any
  role: string
}): string {
  const secret = getEffectiveHmacSecret(params.payload)
  const data: SignedResolvedRolePayload = {
    kind: 'resolved-reg-role',
    role: params.role.trim(),
    exp: Date.now() + INTERNAL_ROLE_HEADER_TTL_MS,
  }
  return signHmacPayload(data, secret)
}

export function verifySignedResolvedRoleHeader(params: {
  payload?: any
  headerValue: string | null | undefined
}): string | null {
  if (!params.headerValue) return null
  const secret = getEffectiveHmacSecret(params.payload)
  const decoded = verifyHmacPayload<SignedResolvedRolePayload>(params.headerValue, secret)
  if (!decoded || decoded.kind !== 'resolved-reg-role' || !decoded.role) return null
  return decoded.role
}

export function getRegistrationContextCookieName(payload?: any): string {
  const prefix = resolveAuthCookiePrefix(payload)
  return `${prefix}.${REGISTRATION_ROLE_CONTEXT_COOKIE_SUFFIX}`
}

export function createRegistrationContextCookieValue(params: {
  payload?: any
  registrationPageId?: string
  registrationBlockId?: string
}): string {
  const secret = getEffectiveHmacSecret(params.payload)
  const data: SignedRegistrationContextPayload = {
    kind: 'reg-ctx',
    pid: params.registrationPageId?.trim() || undefined,
    bid: params.registrationBlockId?.trim() || undefined,
    exp: Date.now() + REGISTRATION_CONTEXT_COOKIE_TTL_MS,
  }
  return signHmacPayload(data, secret)
}

export function readRegistrationContextFromRequest(
  req: any,
  payload?: any,
): { registrationPageId?: string; registrationBlockId?: string } | null {
  const cookieHeader = getCookieHeaderString(req)
  if (!cookieHeader) return null
  const cookieName = getRegistrationContextCookieName(payload)
  const pairs = parseCookieHeader(cookieHeader)
  const match = pairs.find(([name]) => name === cookieName)
  if (!match?.[1]) return null

  const secret = getEffectiveHmacSecret(payload)
  const decoded = verifyHmacPayload<SignedRegistrationContextPayload>(match[1], secret)
  if (!decoded || decoded.kind !== 'reg-ctx') return null
  if (!decoded.pid && !decoded.bid) return null
  return {
    registrationPageId: decoded.pid,
    registrationBlockId: decoded.bid,
  }
}

export function buildRegistrationContextSetCookieHeader(params: {
  payload?: any
  registrationPageId?: string
  registrationBlockId?: string
  isSecure?: boolean
}): string {
  const name = getRegistrationContextCookieName(params.payload)
  const value = createRegistrationContextCookieValue(params)
  const maxAge = Math.floor(REGISTRATION_CONTEXT_COOKIE_TTL_MS / 1000)
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ]
  if (params.isSecure) {
    parts.push('Secure')
  }
  return parts.join('; ')
}

export function buildClearRegistrationContextCookieHeader(params: {
  payload?: any
  isSecure?: boolean
}): string {
  const name = getRegistrationContextCookieName(params.payload)
  const parts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (params.isSecure) {
    parts.push('Secure')
  }
  return parts.join('; ')
}

/**
 * Returns role registry metadata enriched with Admin Panel access flags and default role.
 */
export function getRoleMetadataService(): RoleMetadataResult {
  const defaultRole = getDefaultRegistrationRole()
  const adminRoles = getAdminAccessRoles()
  const options = getRoleOptions()

  const roles: RoleMetadataEntry[] = options.map((opt) => {
    const def = getRoleDefinition(opt.value)
    return {
      value: opt.value,
      label: opt.label,
      description: def?.description,
      adminAccess: canRoleAccessAdmin(opt.value),
      inherits: String(def?.inherits ?? BASE_ROLES.Member),
      isDefaultRegistrationRole: opt.value.toLowerCase() === defaultRole.toLowerCase(),
      isBuiltIn: Boolean(def?.isBuiltIn),
    }
  })

  return {
    roles,
    defaultRegistrationRole: defaultRole,
    adminAccessRoles: adminRoles,
  }
}

/**
 * Verifies an admin-panel user's credential password against their Better Auth `accounts`
 * record and returns a short-lived HMAC token authorizing assignment of an admin-access role
 * to a Register block.
 */
export async function confirmAdminRoleAssignmentService(params: {
  payload: Payload
  user: any
  role: string
  password: string
}): Promise<{ success: boolean; token?: string; role?: string; expiresAt?: number; error?: string }> {
  const { payload, user, role, password } = params

  if (!user || !canAccessAdmin(user)) {
    return {
      success: false,
      error: 'Only authenticated Admin Panel users can confirm admin role assignments.',
    }
  }

  const cleanRole = typeof role === 'string' ? role.trim() : ''
  if (!cleanRole || !isRegisteredRole(cleanRole)) {
    return {
      success: false,
      error: 'The selected role is not registered in this application.',
    }
  }

  if (!password || typeof password !== 'string') {
    return {
      success: false,
      error: 'Password is required to confirm assigning an Admin Panel role.',
    }
  }

  const accounts = await payload.find({
    collection: 'accounts' as any,
    where: {
      and: [
        { user: { equals: String(user.id) } },
        { providerId: { equals: 'credential' } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  })

  const credentialAccount = accounts.docs?.[0] as { password?: string } | undefined
  if (!credentialAccount?.password) {
    return {
      success: false,
      error:
        'Your account does not have a credential password set. Please set a password in Account Settings before assigning Admin Panel roles.',
    }
  }

  let isMatch = false
  try {
    isMatch = await verifyPassword({
      hash: credentialAccount.password,
      password,
    })
  } catch {
    isMatch = false
  }

  if (!isMatch) {
    return {
      success: false,
      error: 'Incorrect password. Admin role assignment was not confirmed.',
    }
  }

  const canonicalRole = getRoleDefinition(cleanRole)?.value ?? cleanRole
  const { token, expiresAt } = createAdminRoleAssignmentToken({
    payload,
    userId: user.id,
    role: canonicalRole,
  })

  return {
    success: true,
    token,
    role: canonicalRole,
    expiresAt,
  }
}

/**
 * Recursively collects all `register` blocks inside a Payload document (`layout`, nested blocks, etc.).
 */
export function collectRegisterBlocks(root: unknown, maxDepth = 8): RegisterBlockLike[] {
  const found: RegisterBlockLike[] = []
  const visited = new Set<unknown>()

  function visit(node: unknown, depth: number): void {
    if (!node || typeof node !== 'object' || depth > maxDepth) return
    if (visited.has(node)) return
    visited.add(node)

    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item, depth + 1)
      }
      return
    }

    const record = node as Record<string, unknown>
    if (record.blockType === 'register') {
      found.push(record as RegisterBlockLike)
    }

    for (const val of Object.values(record)) {
      if (val && typeof val === 'object') {
        visit(val, depth + 1)
      }
    }
  }

  visit(root, 0)
  return found
}

function findMatchingOriginalBlock(
  originalBlocks: RegisterBlockLike[],
  currentBlock: RegisterBlockLike,
  index: number,
): RegisterBlockLike | undefined {
  if (currentBlock.id) {
    const byId = originalBlocks.find((b) => b.id && String(b.id) === String(currentBlock.id))
    if (byId) return byId
  }
  return originalBlocks[index]
}

/**
 * Payload `beforeValidate` hook attached to `pages` and `page-templates` to enforce:
 * - Every `register` block's `assignedRole` (when set) must exist in the active role registry.
 * - Any `assignedRole` that can access `/admin` MUST have valid admin password confirmation
 *   before explicit save/publish (`autosave` tolerates pending confirmation by forcing `assignedRoleConfirmed = false`).
 * - Client-supplied `assignedRoleConfirmed` or forged tokens are never trusted.
 */
export const validateRegisterBlockRoleAssignmentsHook: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!data || typeof data !== 'object') return data

  const currentBlocks = collectRegisterBlocks(data.layout ?? data)
  if (currentBlocks.length === 0) return data

  const originalBlocks = originalDoc
    ? collectRegisterBlocks(originalDoc.layout ?? originalDoc)
    : []

  const isAutosave =
    req?.query?.autosave === 'true' ||
    req?.query?.autosave === true ||
    (req as any)?.autosave === true

  for (let i = 0; i < currentBlocks.length; i++) {
    const block = currentBlocks[i]
    const rawAssigned =
      typeof block.assignedRole === 'string' ? block.assignedRole.trim() : ''

    if (!rawAssigned) {
      block.assignedRole = undefined
      block.assignedRoleConfirmed = false
      block.assignedRoleConfirmationToken = undefined
      continue
    }

    if (!isRegisteredRole(rawAssigned)) {
      if (isAutosave) {
        block.assignedRoleConfirmed = false
        block.assignedRoleConfirmationToken = undefined
        continue
      }
      throw new APIError(
        `Register block has an unregistered role "${rawAssigned}".`,
        400,
      )
    }

    const canonicalRole = getRoleDefinition(rawAssigned)?.value ?? rawAssigned
    block.assignedRole = canonicalRole

    const needsAdminConfirmation = canRoleAccessAdmin(canonicalRole)
    if (!needsAdminConfirmation) {
      block.assignedRoleConfirmed = false
      block.assignedRoleConfirmationToken = undefined
      continue
    }

    const origBlock = findMatchingOriginalBlock(originalBlocks, block, i)
    const tokenValid = verifyAdminRoleAssignmentToken({
      payload: req?.payload,
      token:
        typeof block.assignedRoleConfirmationToken === 'string'
          ? block.assignedRoleConfirmationToken
          : undefined,
      userId: req?.user?.id,
      role: canonicalRole,
    })

    const alreadyConfirmedOnSavedDoc =
      Boolean(origBlock) &&
      typeof origBlock?.assignedRole === 'string' &&
      origBlock.assignedRole.trim().toLowerCase() === canonicalRole.toLowerCase() &&
      origBlock.assignedRoleConfirmed === true

    if (tokenValid || alreadyConfirmedOnSavedDoc) {
      block.assignedRoleConfirmed = true
      // Do not persist transient confirmation tokens in the database
      block.assignedRoleConfirmationToken = undefined
      continue
    }

    // Never trust client-supplied assignedRoleConfirmed without token or persisted confirmation
    block.assignedRoleConfirmed = false
    block.assignedRoleConfirmationToken = undefined

    if (!isAutosave) {
      throw new APIError(
        `Assigning the Admin Panel role "${canonicalRole}" to a Register block requires administrator password confirmation.`,
        400,
      )
    }
  }

  return data
}

/**
 * Resolves the trusted registration role for a registration request referencing a Page / Register block.
 * Never trusts role strings from client request payloads.
 */
export async function resolveRegistrationRoleForBlock(params: {
  payload: Payload
  registrationPageId?: string | number | null
  registrationBlockId?: string | null
}): Promise<string> {
  const fallbackRole = getDefaultRegistrationRole()
  const { payload, registrationPageId, registrationBlockId } = params

  if (!payload || !registrationPageId) {
    return fallbackRole
  }

  try {
    const page = await payload.findByID({
      collection: 'pages' as any,
      id: String(registrationPageId),
      depth: 0,
      draft: false,
      overrideAccess: true,
    })

    if (!page) {
      return fallbackRole
    }

    const registerBlocks = collectRegisterBlocks((page as any).layout ?? page)
    if (registerBlocks.length === 0) {
      return fallbackRole
    }

    let targetBlock: RegisterBlockLike | undefined
    if (registrationBlockId && typeof registrationBlockId === 'string') {
      const cleanBlockId = registrationBlockId.trim()
      targetBlock = registerBlocks.find(
        (b) => b.id && String(b.id) === cleanBlockId,
      )
    }
    if (!targetBlock && registerBlocks.length === 1) {
      targetBlock = registerBlocks[0]
    }

    if (!targetBlock || typeof targetBlock.assignedRole !== 'string' || !targetBlock.assignedRole.trim()) {
      return fallbackRole
    }

    const requestedRole = targetBlock.assignedRole.trim()
    if (!isRegisteredRole(requestedRole)) {
      return fallbackRole
    }

    const canonicalRole = getRoleDefinition(requestedRole)?.value ?? requestedRole

    // Defense-in-depth: never assign an admin-access role unless server-side confirmation flag is true
    if (canRoleAccessAdmin(canonicalRole) && targetBlock.assignedRoleConfirmed !== true) {
      return fallbackRole
    }

    return canonicalRole
  } catch {
    return fallbackRole
  }
}

/**
 * Resolves the effective registration role inside Better Auth `user.create.before`
 * along with whether it originated from a trusted signed block context.
 */
export async function resolveRegistrationRoleDetailedFromContext(params: {
  payload?: any
  req?: any
  headers?: Headers | Record<string, string | string[] | undefined> | null
}): Promise<{ role: string; hasExplicitContext: boolean }> {
  const { payload, req, headers } = params
  const fallback = getDefaultRegistrationRole()

  const readHeader = (name: string): string | undefined => {
    const targetHeaders = headers ?? req?.headers
    if (!targetHeaders) return undefined
    if (typeof (targetHeaders as Headers).get === 'function') {
      return (targetHeaders as Headers).get(name) ?? undefined
    }
    const obj = targetHeaders as Record<string, string | string[] | undefined>
    const val = obj[name] ?? obj[name.toLowerCase()]
    return Array.isArray(val) ? val[0] : val
  }

  const signedHeader = readHeader(RESOLVED_REGISTRATION_ROLE_HEADER)
  if (signedHeader) {
    const verifiedRole = verifySignedResolvedRoleHeader({
      payload,
      headerValue: signedHeader,
    })
    if (verifiedRole && isRegisteredRole(verifiedRole)) {
      return {
        role: getRoleDefinition(verifiedRole)?.value ?? verifiedRole,
        hasExplicitContext: true,
      }
    }
  }

  const reqLike = req ?? (headers ? { headers } : undefined)
  if (reqLike && payload) {
    const cookieCtx = readRegistrationContextFromRequest(reqLike, payload)
    if (cookieCtx?.registrationPageId) {
      const resolvedFromBlock = await resolveRegistrationRoleForBlock({
        payload,
        registrationPageId: cookieCtx.registrationPageId,
        registrationBlockId: cookieCtx.registrationBlockId,
      })
      return {
        role: resolvedFromBlock,
        hasExplicitContext: true,
      }
    }
  }

  return {
    role: fallback,
    hasExplicitContext: false,
  }
}

/**
 * Resolves the effective registration role inside Better Auth `user.create.before`
 * from signed internal headers or signed registration context cookies, falling back to
 * `getDefaultRegistrationRole()`.
 */
export async function resolveRegistrationRoleFromContext(params: {
  payload?: any
  req?: any
  headers?: Headers | Record<string, string | string[] | undefined> | null
}): Promise<string> {
  const result = await resolveRegistrationRoleDetailedFromContext(params)
  return result.role
}
