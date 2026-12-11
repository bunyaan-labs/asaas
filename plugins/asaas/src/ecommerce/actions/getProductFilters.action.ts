'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'

export interface ProductFiltersData {
  categories: Array<{ id: string; title: string }>
  isAuthenticated: boolean
  favouriteIds: string[]
}

export async function getProductFiltersAction(showOnlyFavourites?: boolean): Promise<ProductFiltersData> {
  const payload = await getResolvedPayload()
  let user: any = null
  try {
    const authResult = await payload.auth({ headers: await getHeaders() })
    user = authResult.user
  } catch {}

  // Find root 'products' category document
  const rootCategoryRes = await payload
    .find({
      collection: 'categories',
      where: { slug: { equals: 'products' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] }))
  const rootProductId = rootCategoryRes.docs[0]?.id

  // Fetch only sub-categories belonging to the 'products' taxonomy
  const [productCategoriesRes, favouritesRes] = await Promise.all([
    payload
      .find({
        collection: 'categories',
        where: {
          and: [
            {
              or: [
                { rootSlug: { equals: 'products' } },
                ...(rootProductId ? [{ parent: { equals: rootProductId } }] : []),
              ],
            },
            { slug: { not_equals: 'products' } },
          ],
        },
        limit: 200,
        depth: 0,
        overrideAccess: false,
        sort: 'title',
      })
      .catch(() => ({ docs: [] })),
    showOnlyFavourites && user
      ? payload
          .find({
            collection: 'social-favourites' as any,
            where: {
              and: [{ user: { equals: user.id } }, { targetCollection: { equals: 'products' } }],
            },
            limit: 1000,
            pagination: false,
            depth: 0,
          })
          .catch(() => null)
      : Promise.resolve(null),
  ])

  const categories = (productCategoriesRes?.docs || [])
    .filter((cat: any) => {
      if (!cat) return false
      // Exclude root category itself
      if (cat.slug === 'products') return false
      // Exclude any category with no parent (must be a descendant)
      if (!cat.parent) return false
      // Exclude categories explicitly tagged with a different rootSlug
      if (cat.rootSlug && cat.rootSlug.toLowerCase() !== 'products') return false
      return true
    })
    .map((cat: any) => ({
      id: String(cat.id),
      title: (typeof cat.title === 'string'
        ? cat.title
        : cat.title?.en || cat.title?.ar || cat.slug || '') as string,
    }))

  const favouriteIds: string[] = showOnlyFavourites
    ? (favouritesRes?.docs ?? []).map((doc: any) => String(doc.targetDoc))
    : []

  return {
    categories,
    isAuthenticated: Boolean(user),
    favouriteIds,
  }
}
