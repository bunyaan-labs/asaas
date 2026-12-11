import type { Access } from 'payload'
import type { SanitizedSocialConfig } from '../types'

/**
 * Access control helper: allows the operation if the user is an admin
 * OR if the document's `user` field matches `req.user.id`.
 * Unauthenticated users are always denied.
 */
export const isOwnerOrAdmin = (config: SanitizedSocialConfig): Access => async ({ req }) => {
  if (!req.user) {
    return false
  }

  // Check for admin role via config callback
  const isAdmin = await config.isAdmin({ req })

  if (isAdmin) {
    return true
  }

  // Otherwise, only own interactions
  return {
    user: { equals: req.user.id },
  }
}
