import type { Endpoint, PayloadRequest } from 'payload'
import { resolveUserTwoFactorContext } from './resolveRequestUser'
import { resolveTwoFactorPathsFromSettings } from '../twoFactorPaths'

/**
 * GET /api/two-factor-status
 * Returns whether the current user is signed in, their evaluated 2FA policy
 * (`allowedForUser`, `requiredForUser`, `twoFactorEnabled`, `needsSetup`),
 * and role flags (`isAdmin`, `isEditor`, `isStaff`).
 */
export const twoFactorStatusEndpoint: Omit<Endpoint, 'root'> = {
  path: '/two-factor-status',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    try {
      const { currentUser, policy, ssoBypass } = await resolveUserTwoFactorContext(req)
      const signedIn = Boolean(currentUser?.id)

      let twoFactorPath = '/two-factor'
      let setupPath = '/two-factor/setup'
      if (req.payload && typeof req.payload.findGlobal === 'function') {
        try {
          const settings = (await req.payload.findGlobal({
            slug: 'settings' as any,
            depth: 0,
            overrideAccess: true,
          })) as any
          const resolvedPaths = resolveTwoFactorPathsFromSettings(settings)
          twoFactorPath = resolvedPaths.twoFactorPath
          setupPath = resolvedPaths.twoFactorSetupPath
        } catch {
          // settings global optional in isolated test environments
        }
      }

      return Response.json(
        {
          signedIn,
          userId: signedIn ? String(currentUser!.id) : null,
          role: typeof currentUser?.role === 'string' ? currentUser.role : null,
          isAdmin: policy.isAdmin,
          isEditor: policy.isEditor,
          isModerator: policy.isModerator,
          isStaff: policy.isStaff,
          canAccessAdminPanel: policy.canAccessAdminPanel,
          memberTwoFactorMode: policy.memberTwoFactorMode,
          forceAdminPanelTwoFactor: policy.forceAdminPanelTwoFactor,
          allowedForUser: policy.allowedForUser,
          requiredForUser: policy.requiredForUser,
          twoFactorEnabled: policy.twoFactorEnabled,
          needsSetup: signedIn ? policy.needsSetup : false,
          ssoBypass: signedIn ? ssoBypass : false,
          reason: policy.reason,
          twoFactorPath,
          setupPath,
        },
        {
          headers: { 'Cache-Control': 'no-store' },
        },
      )
    } catch (err: any) {
      return Response.json(
        {
          signedIn: false,
          needsSetup: false,
          error: err?.message || 'Failed to inspect two-factor status',
        },
        {
          status: 500,
          headers: { 'Cache-Control': 'no-store' },
        },
      )
    }
  },
}
