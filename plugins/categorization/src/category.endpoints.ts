/**
 * REST API Endpoints for the Categorization Plugin.
 *
 * These endpoints provide an alternative to Server Actions for non-Next.js deployments
 * or when you prefer REST APIs over Server Actions.
 *
 * Available endpoints (all under /api/categories):
 * - GET    /tree?root=<slug>           - Get category tree
 * - GET    /by-root/:slug              - Get categories by root slug
 * - GET    /by-root/:slug/paginated    - Get paginated categories by root slug
 * - GET    /ancestors/:id              - Get ancestors of a category
 * - GET    /descendants/:slug          - Get all descendant IDs for a root
 * - GET    /:id                        - Get single category by ID
 * - GET    /slug/:slug                 - Get single category by slug
 * - POST   /                           - Create a category
 * - PATCH  /:id                        - Update a category
 * - DELETE /:id                        - Delete a category
 *
 * @module
 */

import type { Endpoint, PayloadRequest } from 'payload'
import {
  getCategoryTree,
  getCategoriesByRootSlug,
  getCategoriesByRootSlugPaginated,
  getCategoryAncestors,
  getAllDescendantCategoryIds,
  getCategoryById,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
} from './category.service'
import { getRoleChecks } from './auth/roleChecks'

/**
 * Helper to check if user is authenticated.
 */
function isAuthenticated(req: PayloadRequest): boolean {
  return !!req.user
}

/**
 * Helper to check if user has admin or editor role.
 */
function canModify(req: PayloadRequest): boolean {
  if (!req.user) return false
  const { isAdmin, isEditor } = getRoleChecks()
  return isAdmin(req.user) || isEditor(req.user)
}

/**
 * Creates REST API endpoints for category management.
 *
 * @param options - Optional configuration for endpoints
 * @returns Array of Payload endpoint configurations
 *
 * @example
 * ```typescript
 * import { categorizationPlugin, createCategoryEndpoints } from '@bunyaan/payload-categorization'
 *
 * export default buildConfig({
 *   plugins: [categorizationPlugin()],
 *   endpoints: createCategoryEndpoints(),
 * })
 * ```
 */
export function createCategoryEndpoints(options?: {
  /** Base path for endpoints. @default '/categories' */
  basePath?: string
  /** Require authentication for read operations. @default false */
  requireAuthForRead?: boolean
}): Endpoint[] {
  const { basePath = '/categories', requireAuthForRead = false } = options || {}

  return [
    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/tree - Get category tree
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/tree`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const url = new URL(req.url || '', 'http://localhost')
          const rootSlug = url.searchParams.get('root') || undefined
          const maxDepthStr = url.searchParams.get('maxDepth')
          const maxDepth = maxDepthStr ? parseInt(maxDepthStr, 10) : undefined
          const sort = url.searchParams.get('sort') || 'title'

          const tree = await getCategoryTree(rootSlug, req.payload, { maxDepth, sort })
          return Response.json({ tree })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get category tree'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/by-root/:slug - Get categories by root slug
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/by-root/:slug`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const slug = req.routeParams?.slug as string
          if (!slug) {
            return Response.json({ error: 'Root slug is required' }, { status: 400 })
          }

          const url = new URL(req.url || '', 'http://localhost')
          const includeRoot = url.searchParams.get('includeRoot') === 'true'
          const depthStr = url.searchParams.get('depth')
          const depth = depthStr ? parseInt(depthStr, 10) : 1
          const sort = url.searchParams.get('sort') || 'title'

          const categories = await getCategoriesByRootSlug(
            slug,
            { includeRoot, depth, sort, paginate: false },
            req.payload,
          )

          return Response.json({ categories })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get categories'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/by-root/:slug/paginated - Get paginated categories by root slug
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/by-root/:slug/paginated`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const slug = req.routeParams?.slug as string
          if (!slug) {
            return Response.json({ error: 'Root slug is required' }, { status: 400 })
          }

          const url = new URL(req.url || '', 'http://localhost')
          const pageStr = url.searchParams.get('page')
          const limitStr = url.searchParams.get('limit')
          const page = pageStr ? parseInt(pageStr, 10) : 1
          const limit = limitStr ? parseInt(limitStr, 10) : 50
          const includeRoot = url.searchParams.get('includeRoot') === 'true'
          const depthStr = url.searchParams.get('depth')
          const depth = depthStr ? parseInt(depthStr, 10) : 1
          const sort = url.searchParams.get('sort') || 'title'

          const result = await getCategoriesByRootSlugPaginated(
            slug,
            { page, limit, includeRoot, depth, sort },
            req.payload,
          )

          return Response.json(result)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get categories'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/ancestors/:id - Get ancestors of a category
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/ancestors/:id`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const id = req.routeParams?.id as string
          if (!id) {
            return Response.json({ error: 'Category ID is required' }, { status: 400 })
          }

          const ancestors = await getCategoryAncestors(id, req.payload)
          return Response.json({ ancestors })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get ancestors'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/descendants/:slug - Get all descendant IDs for a root
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/descendants/:slug`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const slug = req.routeParams?.slug as string
          if (!slug) {
            return Response.json({ error: 'Root slug is required' }, { status: 400 })
          }

          const ids = await getAllDescendantCategoryIds(slug, req.payload)
          return Response.json({ ids })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get descendants'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/slug/:slug - Get single category by slug
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/slug/:slug`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const slug = req.routeParams?.slug as string
          if (!slug) {
            return Response.json({ error: 'Slug is required' }, { status: 400 })
          }

          const url = new URL(req.url || '', 'http://localhost')
          const depthStr = url.searchParams.get('depth')
          const depth = depthStr ? parseInt(depthStr, 10) : 1

          const category = await getCategoryBySlug(slug, depth, req.payload)
          if (!category) {
            return Response.json({ error: 'Category not found' }, { status: 404 })
          }

          return Response.json({ category })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get category'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // GET /categories/:id - Get single category by ID
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/:id`,
      method: 'get',
      handler: async (req) => {
        if (requireAuthForRead && !isAuthenticated(req)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        try {
          const id = req.routeParams?.id as string
          if (!id) {
            return Response.json({ error: 'Category ID is required' }, { status: 400 })
          }

          const url = new URL(req.url || '', 'http://localhost')
          const depthStr = url.searchParams.get('depth')
          const depth = depthStr ? parseInt(depthStr, 10) : 1

          const category = await getCategoryById(id, depth, req.payload)
          if (!category) {
            return Response.json({ error: 'Category not found' }, { status: 404 })
          }

          return Response.json({ category })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to get category'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // POST /categories - Create a category
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: basePath,
      method: 'post',
      handler: async (req) => {
        if (!canModify(req)) {
          return Response.json(
            { error: 'Unauthorized. Admin or editor role required.' },
            { status: 403 },
          )
        }

        try {
          // Parse body from request
          const body = await parseRequestBody(req)
          if (!body || typeof body !== 'object') {
            return Response.json({ error: 'Invalid request body' }, { status: 400 })
          }

          const { title, slug, parentId, color, icon } = body as Record<string, any>

          if (!title || typeof title !== 'string') {
            return Response.json({ error: 'Title is required' }, { status: 400 })
          }

          const category = await createCategory(
            {
              title,
              slug: slug || undefined,
              parentId: parentId || undefined,
              color: color || undefined,
              icon: icon || undefined,
            },
            req.payload,
          )

          return Response.json({ category }, { status: 201 })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create category'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // PATCH /categories/:id - Update a category
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/:id`,
      method: 'patch',
      handler: async (req) => {
        if (!canModify(req)) {
          return Response.json(
            { error: 'Unauthorized. Admin or editor role required.' },
            { status: 403 },
          )
        }

        try {
          const id = req.routeParams?.id as string
          if (!id) {
            return Response.json({ error: 'Category ID is required' }, { status: 400 })
          }

          // Parse body from request
          const body = await parseRequestBody(req)
          if (!body || typeof body !== 'object') {
            return Response.json({ error: 'Invalid request body' }, { status: 400 })
          }

          const { title, slug, parentId, color, icon } = body as Record<string, any>

          const updates: Record<string, any> = {}
          if (title !== undefined) updates.title = title
          if (slug !== undefined) updates.slug = slug
          if (parentId !== undefined) updates.parentId = parentId
          if (color !== undefined) updates.color = color
          if (icon !== undefined) updates.icon = icon

          const category = await updateCategory(id, updates, req.payload)
          return Response.json({ category })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to update category'
          const status = message.includes('cannot be its own parent') ? 400 : 500
          return Response.json({ error: message }, { status })
        }
      },
    },

    // ────────────────────────────────────────────────────────────────────────────
    // DELETE /categories/:id - Delete a category
    // ────────────────────────────────────────────────────────────────────────────
    {
      path: `${basePath}/:id`,
      method: 'delete',
      handler: async (req) => {
        if (!canModify(req)) {
          return Response.json(
            { error: 'Unauthorized. Admin or editor role required.' },
            { status: 403 },
          )
        }

        try {
          const id = req.routeParams?.id as string
          if (!id) {
            return Response.json({ error: 'Category ID is required' }, { status: 400 })
          }

          const url = new URL(req.url || '', 'http://localhost')
          const cascade = url.searchParams.get('cascade') === 'true'

          const result = await deleteCategory(id, { cascade }, req.payload)
          return Response.json(result)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to delete category'
          return Response.json({ error: message }, { status: 500 })
        }
      },
    },
  ]
}

/**
 * Helper to parse JSON body from request.
 */
async function parseRequestBody(req: PayloadRequest): Promise<unknown> {
  try {
    // PayloadRequest in v3 may have body already parsed or as a stream
    if (req.json && typeof req.json === 'function') {
      return await req.json()
    }
    // Fallback: try to read from data property if available
    if ((req as any).data) {
      return (req as any).data
    }
    return null
  } catch {
    return null
  }
}

/**
 * Default category endpoints.
 * Use this directly if you don't need custom configuration.
 *
 * @example
 * ```typescript
 * import { categorizationPlugin, categoryEndpoints } from '@bunyaan/payload-categorization'
 *
 * export default buildConfig({
 *   plugins: [categorizationPlugin()],
 *   endpoints: categoryEndpoints,
 * })
 * ```
 */
export const categoryEndpoints = createCategoryEndpoints()
