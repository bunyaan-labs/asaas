import type { Payload } from 'payload'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Resolves category names to Payload Category IDs.
 * If category doesn't exist and autoCreate is true, creates the category document.
 */
export async function resolveCategoryIds(
  categoryNames: string[] | undefined,
  payload: Payload,
  autoCreate = true,
): Promise<(string | number)[]> {
  if (!categoryNames || !Array.isArray(categoryNames) || categoryNames.length === 0) {
    return []
  }

  const categoryIds: (string | number)[] = []

  for (const rawName of categoryNames) {
    if (!rawName || typeof rawName !== 'string') continue

    // Handle nested separators like "Clothing > T-Shirts" or "Clothing / Men"
    const segments = rawName
      .split(/[>/,]/)
      .map((s) => s.trim())
      .filter(Boolean)

    let parentId: string | number | undefined = undefined

    for (const segment of segments) {
      const slug = slugify(segment)
      if (!slug) continue

      try {
        // Look for existing category by slug or title
        const existing = await payload.find({
          collection: 'categories',
          where: {
            or: [
              { slug: { equals: slug } },
              { title: { equals: segment } },
            ],
          },
          limit: 1,
        })

        if (existing?.docs?.[0]) {
          const catId = existing.docs[0].id
          parentId = catId
          if (catId && !categoryIds.includes(catId)) {
            categoryIds.push(catId)
          }
        } else if (autoCreate) {
          // Create category
          const created: any = await payload.create({
            collection: 'categories',
            data: {
              title: segment,
              slug,
              parent: parentId || undefined,
            } as any,
          })
          const createdId = created?.id
          if (createdId) {
            parentId = createdId
            if (!categoryIds.includes(createdId)) {
              categoryIds.push(createdId)
            }
          }
        }
      } catch (err) {
        payload.logger.warn(`[ProductImporter] Category resolution notice: ${err}`)
      }
    }
  }

  return categoryIds
}
