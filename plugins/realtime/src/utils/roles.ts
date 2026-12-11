export type IsAdminCheck = (user: unknown) => boolean

/**
 * Extracts normalized lowercase role strings from a Payload user document.
 */
export function getUserRoles(user: unknown): string[] {
  if (!user || typeof user !== 'object') return []
  const record = user as Record<string, unknown>
  const collected = new Set<string>()

  if (typeof record.role === 'string' && record.role.trim()) {
    collected.add(record.role.trim().toLowerCase())
  }

  if (Array.isArray(record.roles)) {
    for (const item of record.roles) {
      if (typeof item === 'string' && item.trim()) {
        collected.add(item.trim().toLowerCase())
      }
    }
  }

  return Array.from(collected)
}

/**
 * Default standalone fallback check: returns `true` when the user holds the
 * specified admin role (default `'admin'`), without assuming host-specific
 * roles such as `'editor'`.
 */
export function isAdminUser(user: unknown, adminRole = 'admin'): boolean {
  const target = (adminRole || 'admin').trim().toLowerCase()
  return getUserRoles(user).includes(target)
}

/**
 * Builds the default `isAdmin` predicate for standalone deployments when no
 * custom `isAdmin` callback is passed to `realtimePlugin()`.
 */
export function createDefaultIsAdmin(adminRole = 'admin'): IsAdminCheck {
  return (user: unknown) => isAdminUser(user, adminRole)
}

/**
 * Evaluates admin access for a Payload request or mock request object.
 * Prefers the runtime `isAdmin` predicate attached to `payload.config.custom`,
 * falling back to `fallbackCheck` when executed in standalone or test contexts.
 */
export function isRequestAdmin(
  req: { user?: unknown; payload?: any } | undefined,
  fallbackCheck: IsAdminCheck = createDefaultIsAdmin(),
): boolean {
  if (!req?.user) return false
  const runtimeIsAdmin = req?.payload?.config?.custom?.notificationsPluginOptions?.isAdmin
  const predicate: IsAdminCheck = typeof runtimeIsAdmin === 'function' ? runtimeIsAdmin : fallbackCheck
  return Boolean(predicate(req.user))
}
