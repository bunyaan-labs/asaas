import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { resolveUserTwoFactorContext } from './endpoints/resolveRequestUser'
import {
  buildTwoFactorSetupRedirectPath,
  isTwoFactorFrontendExemptPath,
  resolveTwoFactorPathsFromSettings,
} from './twoFactorPaths'

function serializeSearchParams(
  raw?: Record<string, string | string[] | undefined>,
): string {
  if (!raw || typeof raw !== 'object') return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string') params.append(key, item)
      }
    } else if (typeof value === 'string') {
      params.set(key, value)
    }
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

/**
 * Server-side SSR enforcement of mandatory two-factor enrollment on frontend pages.
 * Acts as a fail-closed safety net alongside `asaasProxy` so un-enrolled users
 * cannot bypass `/two-factor/setup` if middleware failed open or was customized.
 */
export async function enforceFrontendTwoFactorSetup({
  url,
  searchParams,
  isDraftMode = false,
}: {
  url: string
  searchParams?:
    | Promise<Record<string, string | string[] | undefined>>
    | Record<string, string | string[] | undefined>
  isDraftMode?: boolean
}): Promise<void> {
  if (isDraftMode) return

  const currentPath = url.startsWith('/') ? url : `/${url}`
  if (currentPath === '/admin' || currentPath.startsWith('/admin/')) return

  let headerList: Headers
  try {
    headerList = await headers()
  } catch {
    return
  }

  // Zero DB overhead for unauthenticated visitors without session cookies
  if (!headerList.get('cookie')) return

  let settings: Record<string, any> | null = null
  try {
    settings = (await appSettingsCache()) as any
  } catch {
    settings = null
  }

  const { twoFactorPath, twoFactorSetupPath, authExemptSlugs } =
    resolveTwoFactorPathsFromSettings(settings)

  if (
    isTwoFactorFrontendExemptPath(currentPath, [
      twoFactorPath,
      twoFactorSetupPath,
      ...authExemptSlugs,
    ])
  ) {
    return
  }

  const maintenanceSlug =
    typeof settings?.maintenancePage === 'string'
      ? settings.maintenancePage.trim().replace(/^\/+|\/+$/g, '')
      : ''
  if (settings?.maintenanceMode && maintenanceSlug && currentPath === `/${maintenanceSlug}`) {
    return
  }

  let redirectTarget: string | null = null
  try {
    const payload = await getPayload({ config: configPromise })
    const authRes =
      typeof payload.auth === 'function'
        ? await payload.auth({ headers: headerList }).catch(() => null)
        : null
    const { currentUser, policy } = await resolveUserTwoFactorContext({
      payload,
      headers: headerList,
      user: authRes?.user ?? null,
    } as any)

    if (!currentUser?.id || currentUser.mustResetPassword || !policy.needsSetup) {
      return
    }

    const resolvedParams = searchParams ? await Promise.resolve(searchParams) : undefined
    redirectTarget = buildTwoFactorSetupRedirectPath({
      currentPath,
      currentSearch: serializeSearchParams(resolvedParams),
      setupPath: twoFactorSetupPath,
      twoFactorPath,
    })
  } catch {
    // Non-fatal in static generation / build contexts where DB/headers are unavailable
  }

  if (redirectTarget) {
    redirect(redirectTarget)
  }
}
