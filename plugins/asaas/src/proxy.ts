import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { isAdmin } from './auth/roleChecks'
import { resolvePayloadCookiePrefix } from './auth/cookiePrefix'
import {
  DEFAULT_TWO_FACTOR_PATH,
  DEFAULT_TWO_FACTOR_SETUP_PATH,
  buildTwoFactorSetupRedirectPath,
  isTwoFactorAdminExemptPath,
  isTwoFactorFrontendExemptPath,
  matchesPathPrefix,
} from './auth/twoFactorPaths'

/**
 * Edge-safe middleware for downstream apps — maintained by the Asaas plugin,
 * not by the host application. Import it in your `src/proxy.ts` (Next.js
 * proxy/middleware file) with a single line:
 *
 * ```ts
 * // src/proxy.ts
 * import { asaasProxy } from '@bunyaan/asaas/proxy'

export const proxy = asaasProxy

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
 * ```
 *
 * What it handles (all managed from the Asaas admin panel, no app code):
 * - **Maintenance mode** — reads the `/api/maintenance-status` endpoint of the
 *   Asaas settings global. While enabled, every route is blocked for
 *   non-admin visitors (the configured maintenance page and admin-role users
 *   pass through), regardless of any other middleware a developer composes.
 * - **Admin panel pass-through** — `/admin` always bypasses the proxy logic.
 * - **Thumbnail rewrites** — plugin admin thumbnails are transparently
 *   rewritten to the Payload API endpoint.
 * - **Internal/asset pass-through** — `_next/*`, `/api/*` and files are never
 *   intercepted.
 *
 * ## Composing with other middleware
 *
 * Apps that also need their own proxy logic (i18n rewrites, session refresh,
 * ...) must NOT re-declare `proxy`/`config` themselves — use
 * `withAsaasProxy` instead:
 *
 * ```ts
 * // src/proxy.ts
 * import { withAsaasProxy, asaasProxyConfig } from '@bunyaan/asaas/proxy'
 *
 * export const proxy = withAsaasProxy(intlMiddleware)
 * export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
 * ```
 *
 * Ordering guarantees:
 * - The Asaas gate (maintenance, admin pass-through, internals) runs **first**,
 *   so an enabled maintenance window blocks every other middleware concern.
 * - When the site is open, the app handler runs and its `Response` wins
 *   (e.g. locale rewrites); returning nothing continues with
 *   `NextResponse.next()`.
 *
 * Because all exports are `asaas`-prefixed (`asaasProxy`,
 * `asaasProxyConfig`, `withAsaasProxy`), they cannot collide with app code.
 * Re-declaring `export const proxy` alongside the one-line re-export above
 * fails loudly at compile time (duplicate export) instead of silently
 * dropping one of the handlers.
 */

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Calls the dedicated maintenance-status API endpoint of the Asaas plugin to
 * check whether the website is currently closed for maintenance and get the
 * visitor's role.
 *
 * Falls back to `false` (site open) on any error — a broken DB must never
 * accidentally lock all visitors out.
 */
interface SystemStatusResult {
  maintenance: boolean
  maintenancePage?: string
  role: string
  isAdmin?: boolean
  signedIn?: boolean
  mustResetPassword?: boolean
  needsTwoFactorSetup?: boolean
  canAccessAdminPanel?: boolean
  twoFactorPath?: string
  twoFactorSetupPath?: string
  authExemptSlugs?: string[]
}

const ALWAYS_ALLOWED_API_PREFIXES = [
  '/api/auth/',
  '/api/auth-roles/',
  '/api/two-factor-status',
  '/api/two-factor/',
  '/api/maintenance-status',
  '/api/health',
  '/api/admin/thumbnails',
  '/api/users/me',
  '/api/users/refresh-token',
  '/api/users/logout',
  '/api/analytics/',
  '/api/media/',
  '/api/preview',
  '/api/exit-preview',
]

const PUBLIC_READONLY_API_PREFIXES = [
  '/api/pages',
  '/api/posts',
  '/api/products',
  '/api/services',
  '/api/categories',
  '/api/globals',
  '/api/search',
]

function shouldCheckApiTwoFactorGate(pathname: string, method: string): boolean {
  if (ALWAYS_ALLOWED_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) {
    return false
  }
  const upperMethod = method.toUpperCase()
  if (
    (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'OPTIONS') &&
    PUBLIC_READONLY_API_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
  ) {
    return false
  }
  return true
}

function buildTwoFactorSetupRedirectUrl(
  request: NextRequest,
  setupPath = DEFAULT_TWO_FACTOR_SETUP_PATH,
  twoFactorPath = DEFAULT_TWO_FACTOR_PATH,
): URL {
  const path = buildTwoFactorSetupRedirectPath({
    currentPath: request.nextUrl.pathname,
    currentSearch: request.nextUrl.search || '',
    setupPath,
    twoFactorPath,
  })
  return new URL(path, request.url)
}

function resolveInternalPort(request: NextRequest): string {
  if (process.env.PORT && process.env.PORT.trim()) {
    return process.env.PORT.trim()
  }

  const reqHost = request.nextUrl?.hostname?.toLowerCase()
  const reqPort = request.nextUrl?.port
  if (
    reqPort &&
    (reqHost === 'localhost' || reqHost === '127.0.0.1' || reqHost === '[::1]' || reqHost === '::1')
  ) {
    return reqPort
  }

  const configuredUrl = process.env.NEXT_PUBLIC_SERVER_URL || process.env.BETTER_AUTH_URL
  if (configuredUrl) {
    try {
      const parsed = new URL(configuredUrl)
      const host = parsed.hostname.toLowerCase()
      if (
        parsed.port &&
        (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1')
      ) {
        return parsed.port
      }
    } catch {
      // ignore invalid URL
    }
  }

  return '3030'
}

async function getSystemStatus(
  request: NextRequest,
): Promise<SystemStatusResult> {
  try {
    const resolvedPrefix = resolvePayloadCookiePrefix({
      envPrefix: process.env.PAYLOAD_COOKIE_PREFIX,
      serverUrl:
        process.env.NEXT_PUBLIC_SERVER_URL ||
        process.env.BETTER_AUTH_URL ||
        request.nextUrl?.origin,
    })
    const payloadToken =
      (resolvedPrefix ? request.cookies.get(`${resolvedPrefix}-token`)?.value : undefined) ||
      request.cookies.get('payload-hub-token')?.value ||
      request.cookies.get('payload-token')?.value
    const headers: HeadersInit = {
      cookie: request.headers.get('cookie') || '',
    }

    // Explicitly pass Authorization header. Payload CMS typically expects "JWT <token>"
    if (payloadToken) {
      headers['Authorization'] = `JWT ${payloadToken}`
    }

    const port = resolveInternalPort(request)
    const internalUrl = `http://127.0.0.1:${port}/api/maintenance-status`
    const res = await fetch(internalUrl, {
      cache: 'no-store',
      headers,
    })
    if (!res.ok) {
      return {
        maintenance: false,
        maintenancePage: undefined,
        role: 'guest',
        signedIn: false,
        mustResetPassword: false,
        needsTwoFactorSetup: false,
        twoFactorPath: '/two-factor',
        twoFactorSetupPath: '/two-factor/setup',
        authExemptSlugs: [],
      }
    }
    const data = await res.json()

    return {
      maintenance: data?.maintenance === true && !!data?.maintenancePage,
      maintenancePage: data?.maintenancePage,
      role: data?.userRole || 'guest',
      isAdmin: typeof data?.isAdmin === 'boolean' ? data.isAdmin : undefined,
      signedIn: data?.signedIn === true,
      mustResetPassword: data?.mustResetPassword === true,
      needsTwoFactorSetup: data?.needsTwoFactorSetup === true,
      canAccessAdminPanel:
        typeof data?.canAccessAdminPanel === 'boolean' ? data.canAccessAdminPanel : undefined,
      twoFactorPath: typeof data?.twoFactorPath === 'string' ? data.twoFactorPath : '/two-factor',
      twoFactorSetupPath:
        typeof data?.twoFactorSetupPath === 'string'
          ? data.twoFactorSetupPath
          : '/two-factor/setup',
      authExemptSlugs: Array.isArray(data?.authExemptSlugs) ? data.authExemptSlugs : [],
    }
  } catch (err) {
    console.error('[asaas:proxy] Failed to get system status:', err)
    return {
      maintenance: false,
      maintenancePage: undefined,
      role: 'guest',
      signedIn: false,
      mustResetPassword: false,
      needsTwoFactorSetup: false,
      twoFactorPath: '/two-factor',
      twoFactorSetupPath: '/two-factor/setup',
      authExemptSlugs: [],
    }
  }
}

/** A host-supplied middleware handler (may return nothing to continue). */
export type AsaasProxyAppHandler = (
  request: NextRequest,
) => Promise<Response | void | null> | Response | void | null

// ─── Proxy ───────────────────────────────────────────────────────────────────

async function handleAsaas(
  request: NextRequest,
  appHandler?: AsaasProxyAppHandler,
): Promise<Response> {
  const { pathname } = request.nextUrl

  // 1. Transparently rewrite plugin admin thumbnails to the Payload API endpoint
  if (pathname.startsWith('/admin/thumbnails/')) {
    return NextResponse.rewrite(new URL(`/api${pathname}`, request.url))
  }

  // 1b. Transparently rewrite /next/preview and /next/exit-preview to Payload API endpoints
  if (pathname === '/next/preview' || pathname.startsWith('/next/preview')) {
    const search = request.nextUrl.search
    return NextResponse.rewrite(new URL(`/api/preview${search}`, request.url))
  }
  if (pathname === '/next/exit-preview' || pathname.startsWith('/next/exit-preview')) {
    const search = request.nextUrl.search
    return NextResponse.rewrite(new URL(`/api/exit-preview${search}`, request.url))
  }

  // 2. Always pass through admin pages (Payload admin UI + its own auth) —
  //    app middleware never intercepts the admin panel.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (
      !isTwoFactorAdminExemptPath(pathname) &&
      !pathname.includes('.') &&
      Boolean(request.headers.get('cookie'))
    ) {
      const status = await getSystemStatus(request)
      if (status.signedIn && status.needsTwoFactorSetup) {
        const setupTarget =
          status.canAccessAdminPanel === false ? status.twoFactorSetupPath : '/admin/account'
        return NextResponse.redirect(
          buildTwoFactorSetupRedirectUrl(
            request,
            setupTarget,
            status.twoFactorPath,
          ),
        )
      }
    }
    return NextResponse.next()
  }

  // 3. Always pass through Next.js internals and static assets;
  //    enforce mandatory 2FA setup on protected `/api/*` requests for signed-in un-enrolled users
  if (pathname === '/_next' || pathname.startsWith('/_next/') || pathname.includes('.')) {
    return NextResponse.next()
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    if (
      Boolean(request.headers.get('cookie')) &&
      shouldCheckApiTwoFactorGate(pathname, request.method || 'GET')
    ) {
      const apiStatus = await getSystemStatus(request)
      if (apiStatus.signedIn && apiStatus.needsTwoFactorSetup) {
        return NextResponse.json(
          {
            error: 'Two-factor authentication setup is required before performing this action.',
            code: 'TWO_FACTOR_SETUP_REQUIRED',
            setupPath: apiStatus.twoFactorSetupPath || DEFAULT_TWO_FACTOR_SETUP_PATH,
          },
          {
            status: 403,
            headers: { 'Cache-Control': 'no-store' },
          },
        )
      }
    }
    return NextResponse.next()
  }

  // 4. Check system status (maintenance mode & forced password reset)
  const {
    maintenance,
    maintenancePage,
    role,
    isAdmin: serverIsAdmin,
    signedIn,
    mustResetPassword,
    needsTwoFactorSetup,
    twoFactorPath = '/two-factor',
    twoFactorSetupPath = '/two-factor/setup',
    authExemptSlugs,
  } = await getSystemStatus(request)

  // 4a. Forced password reset gate — users with mustResetPassword cannot skip /password-reset
  if (mustResetPassword && pathname !== '/password-reset') {
    return NextResponse.redirect(new URL('/password-reset', request.url))
  }

  // 4b. Mandatory two-factor enrollment gate — force dynamic twoFactorSetupPath before accessing app pages
  if (
    signedIn &&
    needsTwoFactorSetup &&
    !isTwoFactorFrontendExemptPath(pathname, [
      twoFactorPath,
      twoFactorSetupPath,
      ...(authExemptSlugs || []),
    ]) &&
    !(maintenance && maintenancePage && pathname === `/${maintenancePage}`)
  ) {
    return NextResponse.redirect(
      buildTwoFactorSetupRedirectUrl(request, twoFactorSetupPath, twoFactorPath),
    )
  }

  // 4c. Maintenance gate — runs before any app-supplied middleware logic so an
  //    enabled maintenance window blocks every other concern. Only admin-role
  //    users bypass and preview the live website.
  const effectiveIsAdmin =
    typeof serverIsAdmin === 'boolean' ? serverIsAdmin : isAdmin(role)
  if (maintenance && !effectiveIsAdmin) {
    // Keep maintenance page and 2FA routes reachable (prevents blocking admin/staff 2FA login)
    if (
      pathname === `/${maintenancePage}` ||
      matchesPathPrefix(pathname, twoFactorPath) ||
      matchesPathPrefix(pathname, twoFactorSetupPath) ||
      matchesPathPrefix(pathname, '/two-factor')
    ) {
      return NextResponse.next()
    }
    return NextResponse.redirect(new URL(`/${maintenancePage || ''}`, request.url))
  }

  // 5. Site is open (or visitor is an admin) — give the app-supplied
  //    middleware a chance to act; its Response wins when present.
  if (appHandler) {
    const result = await appHandler(request)
    if (result instanceof Response) return result
  }

  return NextResponse.next()
}

/**
 * The full Asaas proxy handler. See the module doc above.
 */
export function asaasProxy(request: NextRequest): Promise<Response> {
  return handleAsaas(request)
}

/**
 * Composes the Asaas proxy with optional app-specific middleware logic
 * (i18n rewrites, session refresh, ...).
 *
 * The Asaas gate always runs first: admin pass-through, internals/assets and
 * an enabled maintenance window are decided before the app handler executes.
 * When the site is open, the app handler runs and its `Response` wins;
 * returning nothing continues with `NextResponse.next()`.
 */
export function withAsaasProxy(appHandler?: AsaasProxyAppHandler) {
  return (request: NextRequest): Promise<Response> => handleAsaas(request, appHandler)
}

/** Default matcher for the Asaas proxy — excludes Next.js static assets. */
export const asaasProxyConfig = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
