import type { Payload } from 'payload'
import { getRoleChecks, isAdmin as checkIsAdmin, isEditor as checkIsEditor } from './roleChecks'
import { getRoleDefinition, hasRole as checkRawHasRole } from './roles'

export type MemberTwoFactorMode = 'disabled' | 'optional' | 'required'

export interface TwoFactorUserShape {
  id?: string | number | null
  role?: unknown
  roles?: unknown
  twoFactorEnabled?: boolean | null
}

export interface AuthSettingsTwoFactorShape {
  memberTwoFactorMode?: MemberTwoFactorMode | null
  forceAdminPanelTwoFactor?: boolean | null
  enableTwoFactor?: boolean | null
  requireTwoFactor?: boolean | null
  staffTwoFactor?: {
    enableForAdminsAndEditors?: boolean | null
    requireForAdmins?: boolean | null
    requireForEditors?: boolean | null
  } | null
}

export interface EvaluatedTwoFactorPolicy {
  isAdmin: boolean
  isEditor: boolean
  isModerator: boolean
  isStaff: boolean
  canAccessAdminPanel: boolean
  memberTwoFactorMode: MemberTwoFactorMode
  forceAdminPanelTwoFactor: boolean
  allowedForUser: boolean
  requiredForUser: boolean
  twoFactorEnabled: boolean
  needsSetup: boolean
  reason: 'staff_policy' | 'user_policy' | 'multisites_hub_sso'
}

export function resolveForceAdminPanelTwoFactor(
  authSettings: AuthSettingsTwoFactorShape | null | undefined,
): boolean {
  return Boolean(authSettings?.forceAdminPanelTwoFactor)
}

export function canUserAccessAdminPanel(
  user: TwoFactorUserShape | null | undefined,
): boolean {
  if (!user) return false
  const checks = getRoleChecks()
  if (typeof checks.canAccessAdmin === 'function') {
    return Boolean(checks.canAccessAdmin(user as any))
  }
  return Boolean(checks.isAdmin(user as any) || checks.isEditor(user as any))
}

/**
 * Resolves the effective member multi-factor authentication mode (`disabled` | `optional` | `required`),
 * supporting both the canonical `memberTwoFactorMode` select field and legacy boolean fields.
 */
export function resolveMemberTwoFactorMode(
  authSettings: AuthSettingsTwoFactorShape | null | undefined,
): MemberTwoFactorMode {
  const mode = authSettings?.memberTwoFactorMode
  if (mode === 'disabled' || mode === 'optional' || mode === 'required') {
    return mode
  }
  if (authSettings?.enableTwoFactor) {
    return authSettings?.requireTwoFactor ? 'required' : 'optional'
  }
  return 'disabled'
}

export function isModeratorTwoFactorRole(user: TwoFactorUserShape | null | undefined): boolean {
  if (!user) return false
  const checks = getRoleChecks()
  if (typeof checks.hasRole === 'function' && checks.hasRole(user as any, 'moderator')) {
    return true
  }
  return checkRawHasRole(user as any, 'moderator')
}

export function isStaffTwoFactorRole(user: TwoFactorUserShape | null | undefined): boolean {
  if (!user) return false
  const checks = getRoleChecks()
  if (
    checks.isAdmin(user as any) ||
    checks.isEditor(user as any) ||
    isModeratorTwoFactorRole(user) ||
    canUserAccessAdminPanel(user)
  ) {
    return true
  }
  return false
}

/**
 * Evaluates effective two-factor authentication permissions and requirements for a user.
 *
 * Precedence:
 * 1. Admin-panel & staff rules:
 *    - Any user whose role grants Admin Panel access (`canAccessAdminPanel`) is forced to use 2FA
 *      when `forceAdminPanelTwoFactor` is enabled in `auth-settings` (and Hub SSO stays exempt).
 *    - Admins, Editors, Moderators, and custom admin roles remain exempt from `memberTwoFactorMode`
 *      and manage personal 2FA optionally from their Admin Account page when not forced.
 * 2. Member policy (`memberTwoFactorMode`: 'disabled' | 'optional' | 'required') strictly for members.
 */
export function evaluateUserTwoFactorPolicy({
  user,
  authSettings,
}: {
  user?: TwoFactorUserShape | null
  authSettings?: AuthSettingsTwoFactorShape | null
}): EvaluatedTwoFactorPolicy {
  const memberTwoFactorMode = resolveMemberTwoFactorMode(authSettings)
  const forceAdminPanelTwoFactor = resolveForceAdminPanelTwoFactor(authSettings)

  if (!user) {
    return {
      isAdmin: false,
      isEditor: false,
      isModerator: false,
      isStaff: false,
      canAccessAdminPanel: false,
      memberTwoFactorMode,
      forceAdminPanelTwoFactor,
      allowedForUser: false,
      requiredForUser: false,
      twoFactorEnabled: false,
      needsSetup: false,
      reason: 'user_policy',
    }
  }

  const checks = getRoleChecks()
  const isAdmin = Boolean(user && (checks.isAdmin(user as any) || checkIsAdmin(user as any)))
  const isEditor = Boolean(
    user && !isAdmin && (checks.isEditor(user as any) || checkIsEditor(user as any)),
  )
  const isModerator = Boolean(user && !isAdmin && !isEditor && isModeratorTwoFactorRole(user))
  const canAccessAdminPanel = canUserAccessAdminPanel(user)
  const isStaff = Boolean(
    user &&
      (isAdmin ||
        isEditor ||
        isModerator ||
        canAccessAdminPanel ||
        isStaffTwoFactorRole(user)),
  )

  const primaryRoleValue =
    typeof user?.role === 'string' && user.role.trim() ? user.role.trim() : undefined
  const roleDef = getRoleDefinition(primaryRoleValue)
  if (roleDef?.twoFactor !== undefined) {
    const twoFactorOpt = roleDef.twoFactor
    const enrolled = Boolean(user?.twoFactorEnabled)
    const canAccessAdminPanel = canUserAccessAdminPanel(user)
    if (twoFactorOpt === 'exempt' || twoFactorOpt === false) {
      return {
        isAdmin,
        isEditor,
        isModerator,
        isStaff: Boolean(isAdmin || isEditor || isModerator || canAccessAdminPanel),
        canAccessAdminPanel,
        memberTwoFactorMode,
        forceAdminPanelTwoFactor,
        allowedForUser: false,
        requiredForUser: false,
        twoFactorEnabled: false,
        needsSetup: false,
        reason: canAccessAdminPanel ? 'staff_policy' : 'user_policy',
      }
    }
    if (twoFactorOpt === 'required' || twoFactorOpt === true) {
      return {
        isAdmin,
        isEditor,
        isModerator,
        isStaff: Boolean(isAdmin || isEditor || isModerator || canAccessAdminPanel),
        canAccessAdminPanel,
        memberTwoFactorMode,
        forceAdminPanelTwoFactor,
        allowedForUser: true,
        requiredForUser: true,
        twoFactorEnabled: enrolled,
        needsSetup: !enrolled,
        reason: canAccessAdminPanel ? 'staff_policy' : 'user_policy',
      }
    }
    if (twoFactorOpt === 'optional') {
      return {
        isAdmin,
        isEditor,
        isModerator,
        isStaff: Boolean(isAdmin || isEditor || isModerator || canAccessAdminPanel),
        canAccessAdminPanel,
        memberTwoFactorMode,
        forceAdminPanelTwoFactor,
        allowedForUser: true,
        requiredForUser: false,
        twoFactorEnabled: enrolled,
        needsSetup: false,
        reason: canAccessAdminPanel ? 'staff_policy' : 'user_policy',
      }
    }
  }

  const usersEnabled = memberTwoFactorMode !== 'disabled'
  const usersRequired = memberTwoFactorMode === 'required'

  const staffEnabled = authSettings?.staffTwoFactor?.enableForAdminsAndEditors !== false
  const legacyRoleRequired =
    authSettings?.forceAdminPanelTwoFactor == null &&
    staffEnabled &&
    ((isAdmin && Boolean(authSettings?.staffTwoFactor?.requireForAdmins)) ||
      (isEditor && Boolean(authSettings?.staffTwoFactor?.requireForEditors)))

  const enrolled = Boolean(user?.twoFactorEnabled)

  if (isStaff) {
    const requiredForUser = canAccessAdminPanel
      ? Boolean((staffEnabled && forceAdminPanelTwoFactor) || legacyRoleRequired)
      : false
    const twoFactorEnabled = staffEnabled && enrolled
    return {
      isAdmin,
      isEditor,
      isModerator,
      isStaff: true,
      canAccessAdminPanel,
      memberTwoFactorMode,
      forceAdminPanelTwoFactor,
      allowedForUser: staffEnabled,
      requiredForUser,
      twoFactorEnabled,
      needsSetup: Boolean(user) && requiredForUser && !twoFactorEnabled,
      reason: 'staff_policy',
    }
  }

  const twoFactorEnabled = usersEnabled && enrolled
  return {
    isAdmin: false,
    isEditor: false,
    isModerator: false,
    isStaff: false,
    canAccessAdminPanel: false,
    memberTwoFactorMode,
    forceAdminPanelTwoFactor,
    allowedForUser: usersEnabled,
    requiredForUser: usersRequired,
    twoFactorEnabled,
    needsSetup: Boolean(user) && usersRequired && !twoFactorEnabled,
    reason: 'user_policy',
  }
}

/**
 * Clears `twoFactorEnabled` on matching user documents and removes their `twoFactors` secret records.
 */
export async function clearTwoFactorEnrollments({
  payload,
  scope,
  userIds,
}: {
  payload: Payload
  scope: 'non-staff' | 'staff' | 'specific'
  userIds?: string[]
}): Promise<number> {
  let targetIds: string[] = []

  if (scope === 'specific') {
    targetIds = Array.from(new Set((userIds ?? []).filter(Boolean).map(String)))
  } else {
    const { docs: enrolledUsers } = await payload.find({
      collection: 'users',
      where: { twoFactorEnabled: { equals: true } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })

    for (const u of enrolledUsers as TwoFactorUserShape[]) {
      if (!u?.id) continue
      const isStaff = isStaffTwoFactorRole(u)
      if ((scope === 'non-staff' && !isStaff) || (scope === 'staff' && isStaff)) {
        targetIds.push(String(u.id))
      }
    }
  }

  if (targetIds.length === 0) {
    return 0
  }

  for (const id of targetIds) {
    await payload
      .update({
        collection: 'users',
        id,
        data: { twoFactorEnabled: false } as any,
        depth: 0,
        overrideAccess: true,
      })
      .catch((err) => {
        payload.logger?.error?.(
          `[twoFactorPolicy] Failed to clear twoFactorEnabled for user ${id}: ${err}`,
        )
      })
  }

  try {
    await payload.delete({
      collection: 'twoFactors' as any,
      where: { user: { in: targetIds } },
      overrideAccess: true,
    })
  } catch (err) {
    payload.logger?.error?.(
      `[twoFactorPolicy] Failed to delete twoFactors records for cleared users: ${err}`,
    )
  }

  return targetIds.length
}
