import { isHubSuperAdmin } from '../../utils/config'

export interface MultisitesServerViewProps {
  initPageResult?: {
    req?: any
    permissions?: any
    visibleEntities?: any
    locale?: any
  }
  req?: any
  payload?: any
  i18n?: any
  permissions?: any
  user?: any
  locale?: any
  params?: any
  searchParams?: any
  viewActions?: any
  visibleEntities?: any
}

export function joinAdminRoute(adminBase: string, subpath: string): string {
  const cleanBase = (adminBase || '').trim().replace(/\/+$/, '')
  const trimmedSub = (subpath || '/').trim()
  const cleanSub = trimmedSub.startsWith('/') ? trimmedSub : `/${trimmedSub}`

  if (!cleanBase) {
    return cleanSub
  }
  if (cleanSub === cleanBase || cleanSub.startsWith(`${cleanBase}/`)) {
    return cleanSub
  }
  if (cleanSub === '/') {
    return cleanBase
  }
  return `${cleanBase}${cleanSub}`
}

/**
 * Resolves the server-side redirect URL for Hub custom admin views when a visitor
 * is unauthenticated (`/admin/login?redirect=...`) or lacks Hub Super Admin privileges
 * (`/admin/unauthorized`). Returns `null` when access is permitted.
 */
export async function resolveAdminViewAuthRedirect(
  props: MultisitesServerViewProps,
  defaultViewPath?: string,
): Promise<string | null> {
  const req = props.initPageResult?.req ?? props.req
  const payload = props.payload ?? req?.payload
  const permissions = props.permissions ?? props.initPageResult?.permissions
  const user = props.user ?? req?.user
  const config = payload?.config

  const adminRoute =
    typeof config?.routes?.admin === 'string' && config.routes.admin.trim()
      ? config.routes.admin.trim()
      : '/admin'
  const loginSubpath =
    typeof config?.admin?.routes?.login === 'string' && config.admin.routes.login.trim()
      ? config.admin.routes.login.trim()
      : '/login'
  const unauthorizedSubpath =
    typeof config?.admin?.routes?.unauthorized === 'string' &&
    config.admin.routes.unauthorized.trim()
      ? config.admin.routes.unauthorized.trim()
      : '/unauthorized'

  const segments = Array.isArray(props.params?.segments) ? props.params.segments : null
  const currentPath =
    segments && segments.length > 0
      ? joinAdminRoute(
          adminRoute,
          `/${segments.map((s: unknown) => encodeURIComponent(String(s))).join('/')}`,
        )
      : joinAdminRoute(adminRoute, defaultViewPath || '/multisites')

  const currentSearch = new URLSearchParams()
  const rawSearchParams = props.searchParams
  if (rawSearchParams && typeof rawSearchParams === 'object' && !Array.isArray(rawSearchParams)) {
    for (const [key, value] of Object.entries(rawSearchParams as Record<string, unknown>)) {
      if (key === 'redirect' || value === undefined || value === null) continue
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) {
            currentSearch.append(key, String(item))
          }
        }
      } else {
        currentSearch.append(key, String(value))
      }
    }
  }
  const currentQs = currentSearch.toString()
  const redirectTargetPath = currentQs ? `${currentPath}?${currentQs}` : currentPath

  if (!user) {
    const loginBase = joinAdminRoute(adminRoute, loginSubpath)
    const qIdx = loginBase.indexOf('?')
    const loginPathOnly = qIdx >= 0 ? loginBase.slice(0, qIdx) : loginBase
    const loginParams = new URLSearchParams(qIdx >= 0 ? loginBase.slice(qIdx + 1) : '')
    loginParams.set('redirect', redirectTargetPath)
    return `${loginPathOnly}?${loginParams.toString()}`
  }

  if (permissions && permissions.canAccessAdmin === false) {
    return joinAdminRoute(adminRoute, unauthorizedSubpath)
  }

  const allowed = await isHubSuperAdmin({
    ...(req ?? {}),
    user,
    payload,
  } as any)

  if (!allowed) {
    return joinAdminRoute(adminRoute, unauthorizedSubpath)
  }

  return null
}
