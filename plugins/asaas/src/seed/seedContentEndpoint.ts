import type { Endpoint } from 'payload'
import { getRoleChecks } from '@/core'
import { seedClinic } from './seedClinic'
import { seedPosts } from './seedPosts'
import { seedProducts } from './seedProducts'

export type SeedContentTarget = 'products' | 'services' | 'posts'

const ALLOWED_TARGETS = new Set<SeedContentTarget>(['products', 'services', 'posts'])

/**
 * Strictly non-destructive endpoint backing the Admin Panel content seed buttons
 * inside Website Settings -> Website Status.
 *
 * Only accepts `target: 'products' | 'services' | 'posts'` and always invokes
 * the underlying seeder with `override: false`, ignoring any override/delete flags
 * from query or body so existing documents are never updated, deleted, or replaced.
 */
export const seedContentEndpoint: Omit<Endpoint, 'root'> = {
  path: '/asaas/seed-content',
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

      let bodyData: Record<string, unknown> = {}
      try {
        if (typeof req.json === 'function') {
          const parsed = await req.json()
          if (parsed && typeof parsed === 'object') {
            bodyData = parsed as Record<string, unknown>
          }
        }
      } catch {}

      const rawTarget =
        typeof bodyData.target === 'string'
          ? bodyData.target
          : typeof req.query?.target === 'string'
            ? req.query.target
            : ''
      const target = rawTarget.trim().toLowerCase() as SeedContentTarget

      if (!ALLOWED_TARGETS.has(target)) {
        return Response.json(
          {
            success: false,
            created: [],
            skipped: [],
            errors: ['Invalid target. Expected one of: products, services, posts.'],
            message: 'Invalid target. Expected one of: products, services, posts.',
          },
          { status: 400 },
        )
      }

      const result =
        target === 'products'
          ? await seedProducts(req.payload, { override: false, silent: false })
          : target === 'services'
            ? await seedClinic(req.payload, {
                override: false,
                includeBookings: false,
                silent: false,
              })
            : await seedPosts(req.payload, { count: 30, override: false, silent: false })

      return Response.json({ target, ...result }, { status: 200 })
    } catch (err: any) {
      req.payload?.logger?.error?.(`Error during non-destructive content seed: ${err?.message}`)
      const message = err?.message || 'Failed to seed content'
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
