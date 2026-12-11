import type { CollectionBeforeChangeHook, CollectionAfterChangeHook, Payload } from 'payload'
import type { Category } from './types'

/**
 * Gets the parent ID from a category's parent field.
 * Handles both string IDs and populated objects.
 */
function getParentIdFromData(parent: unknown): string | null {
  if (!parent) return null
  if (typeof parent === 'string') return parent
  if (typeof parent === 'object' && parent !== null && 'id' in parent) {
    return String((parent as { id: unknown }).id)
  }
  return null
}

/**
 * Resolves the rootSlug for a category by traversing up the parent chain.
 * A root category (no parent) uses its own slug as the rootSlug.
 * All descendants inherit the rootSlug from their top-level ancestor.
 */
async function resolveRootSlug(
  parentId: string | null,
  ownSlug: string,
  payload: Payload,
  visited = new Set<string>(),
): Promise<string> {
  // If no parent, this is a root category - use its own slug
  if (!parentId) {
    return ownSlug
  }

  // Prevent infinite loops from circular references
  if (visited.has(parentId)) {
    console.warn(`[payload-categorization] Circular reference detected at category ${parentId}`)
    return ownSlug
  }
  visited.add(parentId)

  try {
    const parentDoc = await payload.findByID({
      collection: 'categories',
      id: parentId,
      depth: 0,
    })

    if (!parentDoc) {
      // Parent not found, treat as root
      return ownSlug
    }

    const category = parentDoc as unknown as Category & { rootSlug?: string }

    // If parent already has a rootSlug, use it (optimization)
    if (category.rootSlug) {
      return category.rootSlug
    }

    // Otherwise, continue traversing up
    const grandParentId = getParentIdFromData(category.parent)
    return resolveRootSlug(grandParentId, category.slug, payload, visited)
  } catch (error) {
    console.error(`[payload-categorization] Error resolving rootSlug:`, error)
    return ownSlug
  }
}

/**
 * beforeChange hook that auto-populates the rootSlug field.
 * - For root categories (no parent): rootSlug = own slug
 * - For child categories: rootSlug = top-level ancestor's slug
 */
export const populateRootSlug: CollectionBeforeChangeHook = async ({
  data,
  req,
  operation,
  originalDoc,
}) => {
  const payload = req.payload
  const parentId = getParentIdFromData(data?.parent)
  const slug = data?.slug || originalDoc?.slug || ''

  // Resolve the rootSlug based on parent hierarchy
  const rootSlug = await resolveRootSlug(parentId, slug, payload)

  return {
    ...data,
    rootSlug,
  }
}

/**
 * afterChange hook that updates descendant rootSlugs when a category's parent changes.
 * This ensures all descendants have the correct rootSlug after a category is moved.
 */
export const propagateRootSlugToDescendants: CollectionAfterChangeHook = async ({
  doc,
  req,
  previousDoc,
  operation,
}) => {
  // Only process if parent changed (category was moved in hierarchy)
  if (operation === 'update') {
    const oldParentId = getParentIdFromData(previousDoc?.parent)
    const newParentId = getParentIdFromData(doc?.parent)

    // If parent didn't change, no need to propagate
    if (oldParentId === newParentId) {
      return doc
    }
  }

  const payload = req.payload
  const categoryId = String(doc.id)
  const newRootSlug = (doc as Category & { rootSlug?: string }).rootSlug

  if (!newRootSlug) {
    return doc
  }

  // Find all direct children and update their rootSlug recursively
  try {
    const updateDescendantsRecursively = async (parentId: string, rootSlug: string) => {
      const children = await payload.find({
        collection: 'categories',
        where: {
          parent: { equals: parentId },
        },
        limit: 1000,
        depth: 0,
      })

      for (const child of children.docs) {
        const childCategory = child as unknown as Category & { rootSlug?: string }
        
        // Only update if rootSlug differs
        if (childCategory.rootSlug !== rootSlug) {
          await payload.update({
            collection: 'categories',
            id: child.id,
            data: { rootSlug } as any,
            // Skip hooks to prevent infinite recursion - we're handling propagation here
            context: { skipRootSlugPropagation: true },
          })

          // Recursively update this child's descendants
          await updateDescendantsRecursively(String(child.id), rootSlug)
        }
      }
    }

    // Check context to prevent infinite recursion
    if (!req.context?.skipRootSlugPropagation) {
      await updateDescendantsRecursively(categoryId, newRootSlug)
    }
  } catch (error) {
    console.error(`[payload-categorization] Error propagating rootSlug to descendants:`, error)
  }

  return doc
}

/**
 * beforeChange hook that validates parent relationship to prevent circular references.
 * A category cannot be its own parent or have any of its descendants as a parent.
 */
export const validateParentNotCircular: CollectionBeforeChangeHook = async ({
  data,
  req,
  originalDoc,
  operation,
}) => {
  if (operation !== 'update') {
    return data
  }

  const newParentId = getParentIdFromData(data?.parent)
  if (!newParentId) {
    return data
  }

  const categoryId = originalDoc?.id ? String(originalDoc.id) : null
  if (!categoryId) {
    return data
  }

  // Check if trying to set parent to self
  if (newParentId === categoryId) {
    throw new Error('A category cannot be its own parent.')
  }

  // Check if new parent is a descendant of this category
  const payload = req.payload
  const visited = new Set<string>()

  const isDescendant = async (checkId: string, ancestorId: string): Promise<boolean> => {
    if (visited.has(checkId)) return false
    visited.add(checkId)

    const children = await payload.find({
      collection: 'categories',
      where: {
        parent: { equals: ancestorId },
      },
      limit: 1000,
      depth: 0,
    })

    for (const child of children.docs) {
      if (String(child.id) === checkId) {
        return true
      }
      if (await isDescendant(checkId, String(child.id))) {
        return true
      }
    }

    return false
  }

  if (await isDescendant(newParentId, categoryId)) {
    throw new Error('A category cannot have one of its descendants as a parent. This would create a circular reference.')
  }

  return data
}
