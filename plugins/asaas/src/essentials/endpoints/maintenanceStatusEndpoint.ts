import type { Endpoint, PayloadRequest } from 'payload'
import { resolveUserTwoFactorContext } from '../../auth/endpoints/resolveRequestUser'
import { resolveTwoFactorPathsFromSettings } from '../../auth/twoFactorPaths'

export const maintenanceStatusEndpoint: Omit<Endpoint, 'root'> = {
  path: '/maintenance-status',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    try {
      const { payload, user } = req

      const settings = (await payload.findGlobal({
        slug: 'settings',
        depth: 1,
        overrideAccess: true,
      })) as any

      const maintenancePage =
        typeof settings?.maintenancePage === 'object' && settings?.maintenancePage !== null
          ? settings.maintenancePage.slug
          : typeof settings?.maintenancePage === 'string'
            ? settings.maintenancePage
            : undefined

      const { currentUser, policy, ssoBypass } = await resolveUserTwoFactorContext(req)
      const effectiveUser = currentUser || (user as any)
      const isSignedIn = Boolean(effectiveUser?.id)
      const effectivePolicy = effectiveUser?.id
        ? policy
        : {
            needsSetup: false,
            twoFactorEnabled: false,
            requiredForUser: false,
          }

      const { twoFactorPath, twoFactorSetupPath, authExemptSlugs } =
        resolveTwoFactorPathsFromSettings(settings)

      return Response.json(
        {
          maintenance: settings?.maintenanceMode === true,
          maintenancePage,
          signedIn: isSignedIn,
          userRole: effectiveUser?.role || 'guest',
          isAdmin: isSignedIn ? Boolean((effectivePolicy as any).isAdmin) : false,
          mustResetPassword: Boolean(effectiveUser?.mustResetPassword),
          needsTwoFactorSetup: isSignedIn ? effectivePolicy.needsSetup : false,
          twoFactorEnabled: isSignedIn ? effectivePolicy.twoFactorEnabled : false,
          requireTwoFactor: isSignedIn ? effectivePolicy.requiredForUser : false,
          memberTwoFactorMode: (effectivePolicy as any).memberTwoFactorMode ?? 'disabled',
          forceAdminPanelTwoFactor: Boolean((effectivePolicy as any).forceAdminPanelTwoFactor),
          canAccessAdminPanel: isSignedIn ? Boolean((effectivePolicy as any).canAccessAdminPanel) : false,
          ssoTwoFactorBypass: isSignedIn ? ssoBypass : false,
          twoFactorPath,
          twoFactorSetupPath,
          authExemptSlugs,
        },
        {
          status: 200,
          headers: {
            'Cache-Control': 'private, no-store',
          },
        },
      )
    } catch (err: any) {
      req.payload?.logger?.error?.(`[maintenance-status] Failed to read settings: ${err?.message || err}`)
      return Response.json({ maintenance: false }, { status: 200 })
    }
  },
}
