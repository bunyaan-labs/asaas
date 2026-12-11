import { extractSafeRedirectFromSearch } from './redirectSafety'

export const DEFAULT_TWO_FACTOR_PATH = '/two-factor'
export const DEFAULT_TWO_FACTOR_SETUP_PATH = '/two-factor/setup'

export const ADMIN_TWO_FACTOR_EXEMPT_PREFIXES = [
  '/admin/login',
  '/admin/logout',
  '/admin/forgot',
  '/admin/reset',
  '/admin/create-first-user',
  '/admin/account',
] as const

export const FRONTEND_TWO_FACTOR_EXEMPT_PREFIXES = [
  '/two-factor',
  '/login',
  '/register',
  '/forgot-password',
  '/password-reset',
] as const

export function normalizeSlugPath(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim().replace(/^\/+/, '').replace(/\/+$/, '')
  return trimmed ? `/${trimmed}` : fallback
}

export function matchesPathPrefix(pathname: string, prefix: string): boolean {
  const normalized = prefix.startsWith('/') ? prefix : `/${prefix}`
  return pathname === normalized || pathname.startsWith(`${normalized}/`)
}

export function isTwoFactorAdminExemptPath(pathname: string): boolean {
  return ADMIN_TWO_FACTOR_EXEMPT_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
}

export function isTwoFactorFrontendExemptPath(
  pathname: string,
  extraSlugs?: Array<string | null | undefined>,
): boolean {
  if (FRONTEND_TWO_FACTOR_EXEMPT_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))) {
    return true
  }
  if (Array.isArray(extraSlugs)) {
    return extraSlugs.some(
      (slug) => typeof slug === 'string' && slug.trim() && matchesPathPrefix(pathname, slug.trim()),
    )
  }
  return false
}

export function resolveTwoFactorPathsFromSettings(
  settings: Record<string, any> | null | undefined,
): {
  twoFactorPath: string
  twoFactorSetupPath: string
  authExemptSlugs: string[]
} {
  const twoFactorPath = normalizeSlugPath(settings?.twoFactorSlug, DEFAULT_TWO_FACTOR_PATH)
  const twoFactorSetupPath = normalizeSlugPath(
    settings?.twoFactorSetupSlug,
    DEFAULT_TWO_FACTOR_SETUP_PATH,
  )

  const authExemptSlugs = [
    settings?.loginSlug,
    settings?.registerSlug,
    settings?.forgotPasswordSlug,
    settings?.passwordResetSlug,
    twoFactorPath,
    twoFactorSetupPath,
  ]
    .map((s) => (typeof s === 'string' ? s.trim().replace(/^\/+|\/+$/g, '') : ''))
    .filter((s) => s.length > 0)
    .map((s) => `/${s}`)

  return { twoFactorPath, twoFactorSetupPath, authExemptSlugs }
}

/**
 * Builds an internal redirect path (e.g. `/two-factor/setup?redirect=%2Faccount`)
 * preserving the original frontend destination when not already on a 2FA route.
 */
export function buildTwoFactorSetupRedirectPath({
  currentPath,
  currentSearch = '',
  setupPath = DEFAULT_TWO_FACTOR_SETUP_PATH,
  twoFactorPath = DEFAULT_TWO_FACTOR_PATH,
}: {
  currentPath: string
  currentSearch?: string
  setupPath?: string
  twoFactorPath?: string
}): string {
  const normalizedSetup = normalizeSlugPath(setupPath, DEFAULT_TWO_FACTOR_SETUP_PATH)
  const normalizedTwoFactor = normalizeSlugPath(twoFactorPath, DEFAULT_TWO_FACTOR_PATH)
  const normalizedSearch = currentSearch
    ? currentSearch.startsWith('?')
      ? currentSearch
      : `?${currentSearch}`
    : ''
  const target = `${currentPath}${normalizedSearch}`

  if (
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !matchesPathPrefix(currentPath, normalizedSetup) &&
    !matchesPathPrefix(currentPath, normalizedTwoFactor) &&
    !matchesPathPrefix(currentPath, DEFAULT_TWO_FACTOR_PATH)
  ) {
    return `${normalizedSetup}?redirect=${encodeURIComponent(target)}`
  }

  return normalizedSetup
}

/**
 * Determines where Better Auth's client `onTwoFactorRedirect` hook should navigate
 * after a password sign-in returns `{ twoFactorRedirect: true }`.
 *
 * Returns `null` when signing in inside the Payload Admin Panel (`/admin/...` or any
 * view exposing `[data-asaas-admin-login="true"]`), allowing the Admin Panel's inline
 * 2FA challenge inside `LoginForm` to handle verification without touching Frontend routes.
 */
export function resolveClientTwoFactorRedirectUrl({
  pathname,
  search = '',
  adminLoginActive = false,
  adminRoute = '/admin',
  twoFactorPath = DEFAULT_TWO_FACTOR_PATH,
  defaultFrontendRedirect = '',
}: {
  pathname: string
  search?: string
  adminLoginActive?: boolean
  adminRoute?: string
  twoFactorPath?: string
  defaultFrontendRedirect?: string
}): string | null {
  const normalizedPath = pathname || '/'
  if (
    adminLoginActive ||
    matchesPathPrefix(normalizedPath, adminRoute) ||
    isTwoFactorAdminExemptPath(normalizedPath)
  ) {
    return null
  }

  const safeRedirect = extractSafeRedirectFromSearch(search, defaultFrontendRedirect)
  const twoFactorBase =
    typeof twoFactorPath === 'string' && twoFactorPath.startsWith('/')
      ? twoFactorPath
      : DEFAULT_TWO_FACTOR_PATH

  return safeRedirect
    ? `${twoFactorBase}?redirect=${encodeURIComponent(safeRedirect)}`
    : twoFactorBase
}
