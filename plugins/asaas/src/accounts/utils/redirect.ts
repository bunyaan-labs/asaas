'use client'

import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { extractSafeRedirectFromSearch, isSafeInternalRedirectPath } from '@/auth/redirectSafety'
import { DEFAULT_REDIRECT_AFTER_LOGIN } from '../constants'

/**
 * Safely extracts a redirect target from browser window search params without
 * triggering Next.js `<Suspense>` de-opt requirements.
 */
function getBrowserQueryRedirect(): string | null {
  if (typeof window !== 'undefined') {
    const q = extractSafeRedirectFromSearch(window.location.search, '')
    if (q) return q
  }
  return null
}

/**
 * Pure function to resolve redirect path given CMS settings and an optional override.
 */
export function resolveRedirectAfterLogin(
  settings?: { accountSlug?: string | null } | null,
  explicitRedirect?: string,
): string {
  const safeExplicit = isSafeInternalRedirectPath(explicitRedirect, '')
  if (safeExplicit) {
    return safeExplicit
  }

  const queryRedirect = getBrowserQueryRedirect()
  if (queryRedirect) {
    return queryRedirect
  }

  if (settings?.accountSlug) {
    const slug = settings.accountSlug.replace(/^\/+/, '')
    if (slug) {
      return `/${slug}`
    }
  }

  return DEFAULT_REDIRECT_AFTER_LOGIN
}

/**
 * React hook to get the post-login/post-registration redirect URL.
 *
 * Priority order:
 * 1. Explicit override passed to the hook or component (`explicitRedirect`).
 * 2. URL search parameters (`?redirect=/...` or `?redirectTo=/...`).
 * 3. Dynamic CMS setting configured in database (`settings.accountSlug`).
 * 4. Hardcoded fallback default (`/account`).
 *
 * @param explicitRedirect - Optional explicit redirect path to prioritize.
 * @returns The resolved redirect URL path.
 */
export function useRedirectAfterLogin(explicitRedirect?: string): string {
  const settings = useOptionalAppSettings()
  return resolveRedirectAfterLogin(settings, explicitRedirect)
}
