import type { Endpoint } from 'payload'
import { seedAll } from './seedAll'
import { seedInitialData } from './seedInitialData'
import { seedDemoContent } from './seedDemoContent'
import { seedProducts } from './seedProducts'
import { seedClinic } from './seedClinic'
import { seedPosts } from './seedPosts'
import { seedMedia } from './seedMedia'
import { seedWebsite } from './seedWebsite'
import { getRoleChecks } from '@/core'

export const seedInitialDataEndpoint: Omit<Endpoint, 'root'> = {
  path: '/asaas/seed',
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

      let bodyData: any = {}
      try {
        if (typeof req.json === 'function') {
          bodyData = await req.json()
        }
      } catch {}

      const override =
        req.query?.override === 'true' ||
        req.query?.overwriteLayouts === 'true' ||
        Boolean(bodyData?.override || bodyData?.overwriteLayouts)

      const isAll =
        req.query?.all === 'true' ||
        Boolean(bodyData?.all) ||
        (!req.query?.pages && !bodyData?.pages &&
         !req.query?.products && !bodyData?.products &&
         !req.query?.clinic && !bodyData?.clinic &&
         !req.query?.posts && !bodyData?.posts &&
         !req.query?.media && !bodyData?.media &&
         !req.query?.website && !bodyData?.website)

      if (isAll) {
        const result = await seedAll(req.payload, { silent: false, override })
        return Response.json(result, { status: 200 })
      }

      // Selective seeding
      const results: Record<string, any> = {}

      if (req.query?.website === 'true' || bodyData?.website) {
        results.website = await seedWebsite(req.payload, { override })
      }
      if (req.query?.pages === 'true' || bodyData?.pages) {
        results.pages = await seedInitialData(req.payload, { override })
      }
      if (req.query?.demo === 'true' || bodyData?.demo) {
        results.demo = await seedDemoContent(req.payload, { override })
      }
      if (req.query?.media === 'true' || bodyData?.media) {
        await seedMedia(req.payload, { override })
        results.media = true
      }
      if (req.query?.products === 'true' || bodyData?.products) {
        await seedProducts(req.payload, { override })
        results.products = true
      }
      if (req.query?.clinic === 'true' || bodyData?.clinic) {
        await seedClinic(req.payload, { override })
        results.clinic = true
      }
      if (req.query?.posts === 'true' || bodyData?.posts) {
        await seedPosts(req.payload, {
          count: Number(bodyData?.postsCount || req.query?.count || 30),
          override,
        })
        results.posts = true
      }

      return Response.json(
        {
          success: true,
          ...results,
          message: 'Selective seeding completed successfully.',
        },
        { status: 200 },
      )
    } catch (err: any) {
      req.payload.logger.error(`Error during initial database seed: ${err.message}`)
      return Response.json(
        { success: false, message: err.message || 'Failed to seed initial data' },
        { status: 500 },
      )
    }
  },
}
