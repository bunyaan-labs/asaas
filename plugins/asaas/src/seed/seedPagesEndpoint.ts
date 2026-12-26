import type { Endpoint } from 'payload'
import { getRoleChecks } from '@/core'
import { seedPages } from './seedPages'

/**
 * Strictly non-destructive endpoint backing the Admin Panel "Seed Pages" button
 * inside Website Settings -> Page Slugs.
 *
 * Always runs `seedPages` with `override: false` and `overwriteLayouts: false`,
 * ignoring any query/body flags so existing pages, custom layouts, settings,
 * header navigation, and page templates cannot be overwritten from the admin UI.
 */
export const seedPagesEndpoint: Omit<Endpoint, 'root'> = {
  path: '/asaas/seed-pages',
  method: 'post',
  handler: async (req: any) => {
    try {
      const user = req.user
      const roleChecks = getRoleChecks()
      const isAuthorized = roleChecks.isAdmin(user) || roleChecks.isEditor(user)

      if (!isAuthorized) {
        return Response.json(
          { success: false, message: 'Unauthorized. Admin or Editor permissions required.' },
          { status: 403 },
        )
      }

      const result = await seedPages(req.payload, {
        override: false,
        overwriteLayouts: false,
        silent: false,
      })

      return Response.json(result, { status: 200 })
    } catch (err: any) {
      req.payload?.logger?.error?.(`Error during non-destructive page seed: ${err?.message}`)
      const message = err?.message || 'Failed to seed pages'
      return Response.json(
        {
          success: false,
          created: [],
          skipped: [],
          errors: [message],
          message,
        },
        { status: 500 },
      )
    }
  },
}
