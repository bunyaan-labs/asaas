'use server'

import { getPayload, type Payload } from 'payload'
import { getRoleChecks } from './auth/roleChecks'
import { getAdminActionConfig } from './pluginState'
import {
  ensureRootCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getParentId,
} from './category.service'
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
  CategoryTreeItem,
  CategoryAdminData,
} from './types'

/**
 * Gets a Payload client for admin actions.
 * Tries the plugin config promise first, then falls back to @payload-config.
 */
async function getPayloadClient(): Promise<Payload> {
  const configPromise = getAdminActionConfig()
  if (configPromise) {
    const config = await configPromise
    return await getPayload({ config })
  }

  try {
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    return await getPayload({ config })
  } catch {
    throw new Error(
      '[payload-categorization] Admin actions require Payload config. ' +
        'Make sure the categorizationPlugin is properly initialized in your payload.config.ts.',
    )
  }
}

/**
 * Authenticates the current request and returns the user.
 * Works with Next.js App Router server actions.
 *
 * @returns The authenticated user or null if not authenticated
 */
async function authenticateRequest(payload: Payload): Promise<any> {
  try {
    // Dynamic import to avoid issues in non-Next.js environments
    const { headers: getHeaders } = await import('next/headers')
    const headers = await getHeaders()
    const authRes = await payload.auth({ headers })
    return authRes.user
  } catch (error) {
    // Log warning in development for debugging
    if (process.env.NODE_ENV === 'development') {
      console.warn(
        '[payload-categorization] Could not authenticate request. ' +
          'This is expected if running outside Next.js App Router context.',
        error instanceof Error ? error.message : error,
      )
    }
    return null
  }
}

/**
 * Validates that the user has admin or editor privileges.
 *
 * @throws Error if user is not authenticated or lacks permissions
 */
function requireAdminOrEditor(user: any): void {
  if (!user) {
    throw new Error('Authentication required. Please log in to access this resource.')
  }

  const roleChecks = getRoleChecks()
  if (!roleChecks.isAdmin(user) && !roleChecks.isEditor(user)) {
    throw new Error('Forbidden. Admin or Editor privileges required.')
  }
}

/**
 * Fetches all root categories, the selected root's hierarchy tree, and a flat list of all categories.
 *
 * @param selectedRootSlugOrId - Optional root category slug or ID to select
 * @returns CategoryAdminData with root categories, selected root, tree, and all categories
 */
export async function getCategoriesHierarchyAdminAction(
  selectedRootSlugOrId?: string,
): Promise<{ success: boolean; data?: CategoryAdminData; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const user = await authenticateRequest(payload)

    try {
      requireAdminOrEditor(user)
    } catch (authError: any) {
      return { success: false, error: authError.message }
    }

    // Fetch all categories
    const allRes = await payload.find({
      collection: 'categories',
      limit: 1000,
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })

    const allDocs = (allRes.docs || []) as unknown as Category[]

    // Identify root categories (parent is null or empty)
    const rootDocs = allDocs.filter((cat) => !cat.parent)

    // Calculate descendant count for each root
    const rootCategories = rootDocs.map((root) => {
      const descendants = allDocs.filter((doc) => {
        if (String(doc.id) === String(root.id)) return false
        // Check if root is in ancestor chain
        let currentParent = getParentId(doc)
        const visited = new Set<string>()
        while (currentParent && !visited.has(currentParent)) {
          visited.add(currentParent)
          if (currentParent === String(root.id)) return true
          const parentDoc = allDocs.find((d) => String(d.id) === currentParent)
          currentParent = parentDoc ? getParentId(parentDoc) : null
        }
        return false
      })

      return {
        id: String(root.id),
        title: root.title,
        slug: root.slug,
        color: root.color || null,
        icon: root.icon || null,
        descendantCount: descendants.length,
      }
    })

    // Determine currently active root category
    let activeRootDoc: Category | null = null
    if (selectedRootSlugOrId) {
      activeRootDoc =
        rootDocs.find(
          (r) =>
            String(r.id) === String(selectedRootSlugOrId) ||
            r.slug.toLowerCase() === selectedRootSlugOrId.toLowerCase(),
        ) || null

      // Auto-ensure root category if requested by a specific collection field (e.g. 'posts')
      if (!activeRootDoc && !/^[0-9a-fA-F]{24}$/.test(selectedRootSlugOrId)) {
        activeRootDoc = await ensureRootCategory(selectedRootSlugOrId, undefined, payload)
      }
    }

    // Default to 'products' root if available, otherwise first root
    if (!activeRootDoc && rootDocs.length > 0) {
      activeRootDoc = rootDocs.find((r) => r.slug.toLowerCase() === 'products') || rootDocs[0]
    }

    // Build hierarchy tree for the active root
    let tree: CategoryTreeItem[] = []
    if (activeRootDoc) {
      const rootId = String(activeRootDoc.id)
      const descendants = allDocs.filter((doc) => {
        let currentParent = getParentId(doc)
        const visited = new Set<string>()
        while (currentParent && !visited.has(currentParent)) {
          visited.add(currentParent)
          if (currentParent === rootId) return true
          const parentDoc = allDocs.find((d) => String(d.id) === currentParent)
          currentParent = parentDoc ? getParentId(parentDoc) : null
        }
        return false
      })

      // Recursive tree builder
      const buildSubTree = (parentId: string, depth = 1): CategoryTreeItem[] => {
        const directChildren = descendants.filter((d) => getParentId(d) === parentId)
        return directChildren.map((child) => ({
          ...child,
          depth,
          children: buildSubTree(String(child.id), depth + 1),
        }))
      }

      tree = buildSubTree(rootId, 1)
    }

    const allCategoriesList = allDocs.map((c) => ({
      id: String(c.id),
      title: c.title,
      slug: c.slug,
      parentId: getParentId(c),
    }))

    return {
      success: true,
      data: {
        rootCategories,
        selectedRoot: activeRootDoc,
        tree,
        allCategories: allCategoriesList,
      },
    }
  } catch (error: any) {
    console.error('[payload-categorization] getCategoriesHierarchyAdminAction error:', error)
    return { success: false, error: error.message || 'Failed to load categories hierarchy.' }
  }
}

/**
 * Creates a new category or root category from the admin interface.
 *
 * @param input - Category creation input
 * @returns The created category or error
 */
export async function createCategoryAdminAction(
  input: CreateCategoryInput,
): Promise<{ success: boolean; category?: Category; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const user = await authenticateRequest(payload)

    try {
      requireAdminOrEditor(user)
    } catch (authError: any) {
      return { success: false, error: authError.message }
    }

    const category = await createCategory(input, payload)
    return { success: true, category }
  } catch (error: any) {
    console.error('[payload-categorization] createCategoryAdminAction error:', error)
    return { success: false, error: error.message || 'Failed to create category.' }
  }
}

/**
 * Updates a category from the admin interface.
 *
 * @param id - The ID of the category to update
 * @param input - Category update input
 * @returns The updated category or error
 */
export async function updateCategoryAdminAction(
  id: string,
  input: UpdateCategoryInput,
): Promise<{ success: boolean; category?: Category; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const user = await authenticateRequest(payload)

    try {
      requireAdminOrEditor(user)
    } catch (authError: any) {
      return { success: false, error: authError.message }
    }

    const category = await updateCategory(id, input, payload)
    return { success: true, category }
  } catch (error: any) {
    console.error('[payload-categorization] updateCategoryAdminAction error:', error)
    return { success: false, error: error.message || 'Failed to update category.' }
  }
}

/**
 * Deletes a category from the admin interface.
 *
 * @param id - The ID of the category to delete
 * @param options - Delete options (cascade)
 * @returns Delete result or error
 */
export async function deleteCategoryAdminAction(
  id: string,
  options: { cascade?: boolean } = {},
): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const user = await authenticateRequest(payload)

    try {
      requireAdminOrEditor(user)
    } catch (authError: any) {
      return { success: false, error: authError.message }
    }

    const res = await deleteCategory(id, options, payload)
    return { success: true, deletedCount: res.deletedCount }
  } catch (error: any) {
    console.error('[payload-categorization] deleteCategoryAdminAction error:', error)
    return { success: false, error: error.message || 'Failed to delete category.' }
  }
}
