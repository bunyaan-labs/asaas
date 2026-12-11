export {
  Roles,
  BASE_ROLES,
  type BaseRole,
  type Role,
  type RoleOption,
  extendRoles,
  registerRoles,
  getRoles,
  getRegisteredRoles,
  getRoleOptions,
  resetRoles,
  hasRole,
  hasAnyRole,
  hasAllRoles,
  isUserInRole,
  allowRoles,
  allowRoleAccess,
  humanizeRoleLabel,
  defineRole,
  defineAuthConfig,
  registerRoleDefinitions,
  getRoleDefinition,
  getRoleDefinitions,
  isRegisteredRole,
  getDefaultRegistrationRole,
  setDefaultRegistrationRole,
  type RoleOperation,
  type GlobalRoleOperation,
  type RoleCollectionPermission,
  type RoleGlobalPermission,
  type RoleInheritance,
  type RoleDefinition,
  type ResolvedRoleDefinition,
  type AuthRolesOption,
  type AsaasAuthConfig,
} from '../auth/roles'

export {
  canAccessAdmin,
  configureRoleChecks,
  getRoleChecks,
  isAuthenticatedUser,
  defaultIsAdmin,
  defaultIsEditor,
  defaultIsMember,
  isAdmin,
  isEditor,
  isMember,
  isAuthenticated,
  getAdminAccessRoles,
  canRoleAccessAdmin,
  type AsaasRoleCheck,
  type AsaasRoleUser,
  type UserWithRole,
  type ResolvedRoleChecks,
  type ConfigureRoleChecksOptions,
} from '../auth/roleChecks'

export {
  applyAccessOverrides,
  applyRolePermissions,
  type CollectionAccessOverride,
  type GlobalAccessOverride,
  type AccessOverridesConfig,
} from '../auth/accessOverrides'

export { MustResetPasswordGuard } from '../auth/components/MustResetPasswordGuard'
export { TwoFactorSetupGuard } from '../auth/components/TwoFactorSetupGuard'
export {
  isSafeInternalRedirectPath,
  extractSafeRedirectFromSearch,
  normalizeToSafeInternalRedirect,
} from '../auth/redirectSafety'
export {
  DEFAULT_TWO_FACTOR_PATH,
  DEFAULT_TWO_FACTOR_SETUP_PATH,
  normalizeSlugPath,
  matchesPathPrefix,
  isTwoFactorAdminExemptPath,
  isTwoFactorFrontendExemptPath,
  resolveTwoFactorPathsFromSettings,
  buildTwoFactorSetupRedirectPath,
} from '../auth/twoFactorPaths'
export {
  evaluateUserTwoFactorPolicy,
  clearTwoFactorEnrollments,
  isStaffTwoFactorRole,
  isModeratorTwoFactorRole,
  canUserAccessAdminPanel,
  resolveMemberTwoFactorMode,
  resolveForceAdminPanelTwoFactor,
  type MemberTwoFactorMode,
  type EvaluatedTwoFactorPolicy,
  type TwoFactorUserShape,
  type AuthSettingsTwoFactorShape,
} from '../auth/twoFactorPolicy'
export type { PublicAuthSettings } from '../auth/getAuthSettings'
// Note: Server-only auth endpoints (`magicResetEndpoint`, `twoFactorStatusEndpoint`, `twoFactorAdminEndpoints`)
// and Better Auth server plugins (`twoFactorGate`, `twoFactorAccessGuard`, `getAuthSettings`) are exported from `@bunyaan/asaas/server`.
