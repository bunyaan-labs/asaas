'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from '../client'
import { useOptionalAuthSettings } from '../AuthSettings.provider'
import { fetchClientTwoFactorStatus } from '../twoFactorClientHelpers'
import {
  buildTwoFactorSetupRedirectPath,
  isTwoFactorFrontendExemptPath,
  resolveTwoFactorPathsFromSettings,
} from '../twoFactorPaths'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'

export interface TwoFactorSetupGuardEvalArgs {
  userId?: string | null
  mustResetPassword?: boolean
  pathname: string
  currentSearch?: string
  authSettings?: {
    memberTwoFactorMode?: string | null
    forceAdminPanelTwoFactor?: boolean | null
  } | null
  appSettings?: Record<string, any> | null
  pageUrls?: {
    twoFactor?: string | null
    twoFactorSetup?: string | null
    signIn?: string | null
  } | null
}

/**
 * Pure async evaluator used by `<TwoFactorSetupGuard />` to determine whether
 * a signed-in visitor must be redirected to the 2FA setup route.
 */
export async function resolveTwoFactorSetupGuardTarget({
  userId,
  mustResetPassword,
  pathname,
  currentSearch = '',
  authSettings,
  appSettings,
  pageUrls,
}: TwoFactorSetupGuardEvalArgs): Promise<string | null> {
  if (!userId || mustResetPassword) return null
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null

  // Skip client status fetches when neither member nor admin-panel 2FA is forced
  const policyCouldRequireSetup =
    authSettings == null ||
    authSettings.memberTwoFactorMode === 'required' ||
    authSettings.forceAdminPanelTwoFactor === true
  if (!policyCouldRequireSetup) return null

  const { twoFactorPath, twoFactorSetupPath, authExemptSlugs } =
    resolveTwoFactorPathsFromSettings(appSettings as any)

  const mergedExempt = Array.from(
    new Set([
      ...authExemptSlugs,
      twoFactorPath,
      twoFactorSetupPath,
      pageUrls?.twoFactor,
      pageUrls?.twoFactorSetup,
      pageUrls?.signIn,
    ]),
  )

  if (isTwoFactorFrontendExemptPath(pathname, mergedExempt)) return null

  const maintenanceSlug =
    typeof appSettings?.maintenancePage === 'string'
      ? appSettings.maintenancePage.trim().replace(/^\/+|\/+$/g, '')
      : ''
  if (appSettings?.maintenanceMode && maintenanceSlug && pathname === `/${maintenanceSlug}`) {
    return null
  }

  const status = await fetchClientTwoFactorStatus()
  if (!status?.signedIn || !status?.needsSetup) return null

  const effectiveTwoFactorPath = status.twoFactorPath || twoFactorPath
  const effectiveSetupPath = status.setupPath || twoFactorSetupPath
  if (
    isTwoFactorFrontendExemptPath(pathname, [
      ...mergedExempt,
      effectiveTwoFactorPath,
      effectiveSetupPath,
    ])
  ) {
    return null
  }

  return buildTwoFactorSetupRedirectPath({
    currentPath: pathname,
    currentSearch,
    setupPath: effectiveSetupPath,
    twoFactorPath: effectiveTwoFactorPath,
  })
}

/**
 * Client-side layout safety guard ensuring signed-in users whose policy
 * requires 2FA setup (`needsSetup === true`) cannot stay on non-exempt
 * frontend routes even if edge middleware was skipped or failed open.
 */
export function TwoFactorSetupGuard() {
  const { data: session } = useSession()
  const pathname = usePathname() || '/'
  const router = useRouter()
  const authSettings = useOptionalAuthSettings()
  const appSettings = useOptionalAppSettings()
  const pageUrls = useOptionalPageUrls()

  const userId = (session?.user as { id?: string } | undefined)?.id
  const mustResetPassword = Boolean(
    (session?.user as { mustResetPassword?: boolean } | undefined)?.mustResetPassword,
  )

  useEffect(() => {
    let cancelled = false
    const currentSearch =
      typeof window !== 'undefined' ? window.location.search || '' : ''

    void resolveTwoFactorSetupGuardTarget({
      userId,
      mustResetPassword,
      pathname,
      currentSearch,
      authSettings,
      appSettings,
      pageUrls,
    }).then((target) => {
      if (!cancelled && target) {
        router.replace(target)
      }
    })

    return () => {
      cancelled = true
    }
  }, [
    userId,
    mustResetPassword,
    pathname,
    authSettings,
    appSettings,
    pageUrls,
    router,
  ])

  return null
}

export default TwoFactorSetupGuard
