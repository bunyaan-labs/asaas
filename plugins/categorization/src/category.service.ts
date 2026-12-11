import type { Payload } from 'payload'
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
  CategoryTreeItem,
  GetCategoriesOptions,
  PaginatedCategoryResult,
} from './types'

/**
 * Validates that a Payload instance was provided.
 * This plugin requires an explicit Payload instance to be passed to all service functions.
 *
 * @throws Error if payload is not provided
 */
function requirePayload(payload: Payload | undefined, functionName: string): Payload {
  if (!payload) {
    throw new Error(
      `[payload-categorization] ${functionName}: A Payload instance is required. ` +
        `Pass your Payload instance as a parameter. Example:\n` +
        `  import { getPayload } from 'payload'\n` +
        `  import config from '@payload-config'\n` +
        `  const payload = await getPayload({ config })\n` +
        `  await ${functionName}(...args, payload)`,
    )
  }
  return payload
}

/**
 * Normalizes a category parent reference to an ID string or null.
 */
export function getParentId(category: Category | null | undefined): string | null {
  if (!category || !category.parent) return null
  if (typeof category.parent === 'string') return category.parent
  if (typeof category.parent === 'object' && 'id' in category.parent) {
    return String((category.parent as any).id)
  }
  return null
}

/**
 * Returns a root category by slug (a category with no parent).
 *
 * @param rootSlug - The slug of the root category to find
 * @param payload - Required Payload instance
 */
export async function getRootCategory(
  rootSlug: string,
  payload: Payload,
): Promise<Category | null> {
  requirePayload(payload, 'getRootCategory')

  const result = await payload.find({
    collection: 'categories',
    where: {
      slug: { equals: rootSlug.toLowerCase() },
    },
    limit: 10,
    depth: 0,
  })

  if (!result?.docs?.length) return null

  // A root category has no parent (parent is null or undefined)
  const root = result.docs.find((cat) => !cat.parent)
  return (root as unknown as Category) || (result.docs[0] as unknown as Category) || null
}

/**
 * Ensures a root category exists (creates it if not found).
 *
 * @param rootSlug - The slug for the root category
 * @param defaultTitle - Optional title (defaults to capitalized slug)
 * @param payload - Required Payload instance
 */
export async function ensureRootCategory(
  rootSlug: string,
  defaultTitle: string | undefined,
  payload: Payload,
): Promise<Category> {
  requirePayload(payload, 'ensureRootCategory')
  const existing = await getRootCategory(rootSlug, payload)
  if (existing) return existing

  const title = defaultTitle || rootSlug.charAt(0).toUpperCase() + rootSlug.slice(1)
  const created = await payload.create({
    collection: 'categories',
    data: {
      title,
      slug: rootSlug.toLowerCase(),
      parent: null,
    } as any,
  })

  return created as unknown as Category
}

/**
 * Finds all descendant categories belonging to a root category slug (e.g. 'products', 'posts').
 * Uses the indexed rootSlug field for efficient O(1) querying.
 *
 * @param rootSlug - The slug of the root category
 * @param options - Optional settings for depth, pagination, and whether to include root
 * @param payload - Required Payload instance
 *
 * @example
 * ```typescript
 * // Get all categories (no pagination)
 * const categories = await getCategoriesByRootSlug('products', {}, payload)
 *
 * // Get paginated results
 * const result = await getCategoriesByRootSlug('products', {
 *   paginate: true,
 *   page: 1,
 *   limit: 20
 * }, payload)
 * // result is PaginatedCategoryResult with docs, totalDocs, hasNextPage, etc.
 * ```
 */
export async function getCategoriesByRootSlug(
  rootSlug: string,
  options: GetCategoriesOptions,
  payload: Payload,
): Promise<Category[] | PaginatedCategoryResult> {
  requirePayload(payload, 'getCategoriesByRootSlug')

  const {
    depth = 1,
    includeRoot = false,
    paginate = false,
    page = 1,
    limit = 50,
    sort = 'title',
  } = options

  const normalizedSlug = rootSlug.toLowerCase()

  // Build where clause
  const where: Record<string, any> = {
    rootSlug: { equals: normalizedSlug },
  }

  // Exclude root category if not including it
  if (!includeRoot) {
    where.parent = { exists: true }
  }

  // Use the indexed rootSlug field for efficient querying
  const result = await payload.find({
    collection: 'categories',
    where,
    limit: paginate ? limit : 1000,
    page: paginate ? page : 1,
    pagination: paginate,
    depth,
    sort,
  })

  // Return paginated result if requested
  if (paginate) {
    return {
      docs: (result.docs || []) as unknown as Category[],
      totalDocs: result.totalDocs,
      totalPages: result.totalPages,
      page: result.page || page,
      limit: result.limit || limit,
      hasNextPage: result.hasNextPage,
      hasPrevPage: result.hasPrevPage,
      nextPage: result.nextPage || null,
      prevPage: result.prevPage || null,
    }
  }

  return (result.docs || []) as unknown as Category[]
}

/**
 * Finds all descendant categories with pagination support.
 * Convenience wrapper that always returns paginated results.
 *
 * @param rootSlug - The slug of the root category
 * @param options - Pagination and query options
 * @param payload - Required Payload instance
 */
export async function getCategoriesByRootSlugPaginated(
  rootSlug: string,
  options: Omit<GetCategoriesOptions, 'paginate'>,
  payload: Payload,
): Promise<PaginatedCategoryResult> {
  return getCategoriesByRootSlug(
    rootSlug,
    { ...options, paginate: true },
    payload,
  ) as Promise<PaginatedCategoryResult>
}

/**
 * Finds all descendant categories belonging to a root category ID.
 * Falls back to tree traversal if rootSlug is not available (legacy data).
 *
 * @param rootId - The ID of the root category
 * @param options - Optional settings for depth, pagination, and whether to include root
 * @param payload - Required Payload instance
 */
export async function getCategoriesByRootId(
  rootId: string,
  options: GetCategoriesOptions,
  payload: Payload,
): Promise<Category[] | PaginatedCategoryResult> {
  requirePayload(payload, 'getCategoriesByRootId')
  const depth = options.depth ?? 1

  // First, get the root category to find its slug
  const rootDoc = (await payload.findByID({
    collection: 'categories',
    id: rootId,
    depth: 0,
  })) as unknown as Category | null

  if (!rootDoc) {
    return options.paginate
      ? {
          docs: [],
          totalDocs: 0,
          totalPages: 0,
          page: 1,
          limit: options.limit || 50,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        }
      : []
  }

  // If the root has a rootSlug (which should be its own slug), use efficient query
  const rootSlug = (rootDoc as Category & { rootSlug?: string }).rootSlug || rootDoc.slug
  if (rootSlug) {
    return getCategoriesByRootSlug(rootSlug, options, payload)
  }

  // Fallback: Legacy traversal for categories without rootSlug populated
  // Note: Pagination not supported in fallback mode
  const allCategoriesRes = await payload.find({
    collection: 'categories',
    limit: 1000,
    pagination: false,
    depth,
  })

  const allDocs = (allCategoriesRes.docs || []) as unknown as Category[]
  const docMap = new Map<string, Category>()
  allDocs.forEach((doc) => docMap.set(String(doc.id), doc))

  // Helper to find the top-level (biggest) ancestor for any category
  const getRootAncestorId = (catId: string, visited = new Set<string>()): string => {
    if (visited.has(catId)) return catId
    visited.add(catId)

    const cat = docMap.get(catId)
    if (!cat) return catId
    const parentId = getParentId(cat)
    if (!parentId) return String(cat.id)

    return getRootAncestorId(parentId, visited)
  }

  const descendants: Category[] = []

  for (const doc of allDocs) {
    const docId = String(doc.id)
    if (docId === String(rootId)) {
      if (options.includeRoot) descendants.push(doc)
      continue
    }

    const topAncestorId = getRootAncestorId(docId)
    if (topAncestorId === String(rootId)) {
      descendants.push(doc)
    }
  }

  // Apply manual pagination for legacy mode
  if (options.paginate) {
    const page = options.page || 1
    const limit = options.limit || 50
    const startIndex = (page - 1) * limit
    const paginatedDocs = descendants.slice(startIndex, startIndex + limit)
    const totalPages = Math.ceil(descendants.length / limit)

    return {
      docs: paginatedDocs,
      totalDocs: descendants.length,
      totalPages,
      page,
      limit,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
      nextPage: page < totalPages ? page + 1 : null,
      prevPage: page > 1 ? page - 1 : null,
    }
  }

  return descendants
}

/**
 * Returns a list of all descendant category IDs for querying items.
 * Uses the indexed rootSlug field for efficient O(1) querying.
 *
 * @param rootSlug - The root category slug
 * @param payload - Required Payload instance
 */
export async function getAllDescendantCategoryIds(
  rootSlug: string,
  payload: Payload,
): Promise<string[]> {
  requirePayload(payload, 'getAllDescendantCategoryIds')

  // Use the indexed rootSlug field for efficient querying (paginate: false returns array)
  const categories = (await getCategoriesByRootSlug(
    rootSlug,
    { includeRoot: true, paginate: false },
    payload,
  )) as Category[]
  return categories.map((c) => String(c.id))
}

/**
 * Returns a nested hierarchical tree structure of categories.
 *
 * @param rootSlugOrId - Optional root category slug or ID to filter by
 * @param payload - Required Payload instance
 * @param options - Optional settings for tree building
 *
 * @example
 * ```typescript
 * // Get full tree for a root
 * const tree = await getCategoryTree('products', payload)
 *
 * // Limit tree depth to 2 levels
 * const shallowTree = await getCategoryTree('products', payload, { maxDepth: 2 })
 * ```
 */
export async function getCategoryTree(
  rootSlugOrId: string | undefined,
  payload: Payload,
  options: { maxDepth?: number; sort?: string } = {},
): Promise<CategoryTreeItem[]> {
  requirePayload(payload, 'getCategoryTree')

  const { maxDepth, sort = 'title' } = options

  let categories: Category[]

  if (rootSlugOrId) {
    const result = await getCategoriesByRootSlug(
      rootSlugOrId,
      { includeRoot: false, sort },
      payload,
    )
    categories = Array.isArray(result) ? result : result.docs
  } else {
    const res = await payload.find({
      collection: 'categories',
      limit: 1000,
      pagination: false,
      depth: 1,
      sort,
    })
    categories = (res.docs || []) as unknown as Category[]
  }

  const itemMap = new Map<string, CategoryTreeItem>()
  categories.forEach((cat) => {
    itemMap.set(String(cat.id), { ...cat, children: [], depth: 0 })
  })

  const rootNodes: CategoryTreeItem[] = []

  // Build tree structure
  for (const cat of categories) {
    const node = itemMap.get(String(cat.id))!
    const parentId = getParentId(cat)

    if (parentId && itemMap.has(parentId)) {
      const parentNode = itemMap.get(parentId)!
      parentNode.children = parentNode.children || []
      parentNode.children.push(node)
    } else {
      rootNodes.push(node)
    }
  }

  // Calculate depths and optionally prune by maxDepth
  const calculateDepths = (nodes: CategoryTreeItem[], currentDepth: number): CategoryTreeItem[] => {
    return nodes.map((node) => {
      node.depth = currentDepth

      if (node.children && node.children.length > 0) {
        // If maxDepth is set and we've reached it, don't include children
        if (maxDepth !== undefined && currentDepth >= maxDepth) {
          node.children = []
        } else {
          node.children = calculateDepths(node.children, currentDepth + 1)
        }
      }

      return node
    })
  }

  return calculateDepths(rootNodes, 1)
}

/**
 * Traverses up the parent chain to return all ancestor categories.
 *
 * @param categoryId - The ID of the category to get ancestors for
 * @param payload - Required Payload instance
 */
export async function getCategoryAncestors(
  categoryId: string,
  payload: Payload,
): Promise<Category[]> {
  requirePayload(payload, 'getCategoryAncestors')
  const ancestors: Category[] = []
  let currentId: string | null = categoryId
  const visited = new Set<string>()

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId)
    const doc = (await payload.findByID({
      collection: 'categories',
      id: currentId,
      depth: 1,
    })) as unknown as Category

    if (!doc) break
    const parentId = getParentId(doc)
    if (parentId) {
      const parentDoc = (await payload.findByID({
        collection: 'categories',
        id: parentId,
        depth: 1,
      })) as unknown as Category
      if (parentDoc) ancestors.unshift(parentDoc)
    }
    currentId = parentId
  }

  return ancestors
}

/**
 * Creates a category or sub-category.
 *
 * @param input - Category creation input data
 * @param payload - Required Payload instance
 */
export async function createCategory(
  input: CreateCategoryInput,
  payload: Payload,
): Promise<Category> {
  requirePayload(payload, 'createCategory')

  // Verify parent exists if provided
  if (input.parentId) {
    const parent = await payload.findByID({
      collection: 'categories',
      id: input.parentId,
      depth: 0,
    })
    if (!parent) {
      throw new Error(`Parent category with ID '${input.parentId}' not found.`)
    }
  }

  const slug =
    input.slug ||
    input.title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

  const data: any = {
    title: input.title,
    slug,
    parent: input.parentId || null,
    color: input.color || null,
    icon: input.icon || undefined,
  }

  const created = await payload.create({
    collection: 'categories',
    data,
  })

  return created as unknown as Category
}

/**
 * Updates a category with circular parent prevention.
 *
 * @param id - The ID of the category to update
 * @param input - Category update input data
 * @param payload - Required Payload instance
 */
export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  payload: Payload,
): Promise<Category> {
  requirePayload(payload, 'updateCategory')

  // Prevent setting parent to itself or any of its own descendants
  if (input.parentId) {
    if (String(input.parentId) === String(id)) {
      throw new Error('A category cannot be its own parent.')
    }

    const descendants = (await getCategoriesByRootId(
      id,
      { includeRoot: false, paginate: false },
      payload,
    )) as Category[]
    const isDescendant = descendants.some((d) => String(d.id) === String(input.parentId))
    if (isDescendant) {
      throw new Error('A category cannot have one of its own subcategories as a parent.')
    }
  }

  const data: any = {}
  if (input.title !== undefined) data.title = input.title
  if (input.slug !== undefined) data.slug = input.slug
  if (input.parentId !== undefined) data.parent = input.parentId || null
  if (input.color !== undefined) data.color = input.color
  if (input.icon !== undefined) data.icon = input.icon

  const updated = await payload.update({
    collection: 'categories',
    id,
    data,
  })

  return updated as unknown as Category
}

/**
 * Deletes a category with optional cascading to subcategories.
 *
 * @param id - The ID of the category to delete
 * @param options - Optional settings for cascade deletion
 * @param payload - Required Payload instance
 */
export async function deleteCategory(
  id: string,
  options: { cascade?: boolean },
  payload: Payload,
): Promise<{ deletedCount: number }> {
  requirePayload(payload, 'deleteCategory')

  let deletedCount = 0

  if (options.cascade) {
    const descendants = (await getCategoriesByRootId(
      id,
      { includeRoot: false, paginate: false },
      payload,
    )) as Category[]
    for (const child of descendants) {
      await payload.delete({
        collection: 'categories',
        id: child.id,
      })
      deletedCount++
    }
  } else {
    // Reparent direct children to the deleted category's parent
    const category = (await payload.findByID({
      collection: 'categories',
      id,
      depth: 0,
    })) as unknown as Category

    const parentId = getParentId(category)

    const directChildren = await payload.find({
      collection: 'categories',
      where: {
        parent: { equals: id },
      },
      limit: 1000,
      depth: 0,
    })

    for (const child of directChildren.docs) {
      await payload.update({
        collection: 'categories',
        id: child.id,
        data: {
          parent: parentId || null,
        } as any,
      })
    }
  }

  await payload.delete({
    collection: 'categories',
    id,
  })
  deletedCount++

  return { deletedCount }
}

/**
 * Helper to fetch a single category by ID.
 *
 * @param id - The ID of the category
 * @param depth - Depth of relationship population (default: 1)
 * @param payload - Required Payload instance
 */
export async function getCategoryById(
  id: string,
  depth: number,
  payload: Payload,
): Promise<Category | null> {
  requirePayload(payload, 'getCategoryById')
  try {
    const doc = await payload.findByID({
      collection: 'categories',
      id,
      depth,
    })
    return (doc as unknown as Category) || null
  } catch {
    return null
  }
}

/**
 * Helper to fetch a single category by slug.
 *
 * @param slug - The slug of the category
 * @param depth - Depth of relationship population (default: 1)
 * @param payload - Required Payload instance
 */
export async function getCategoryBySlug(
  slug: string,
  depth: number,
  payload: Payload,
): Promise<Category | null> {
  requirePayload(payload, 'getCategoryBySlug')
  try {
    const res = await payload.find({
      collection: 'categories',
      where: { slug: { equals: slug } },
      limit: 1,
      depth,
    })
    return (res.docs?.[0] as unknown as Category) || null
  } catch {
    return null
  }
}
