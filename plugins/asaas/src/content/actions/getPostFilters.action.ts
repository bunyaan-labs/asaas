'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getCategoriesByRootSlug } from '@bunyaan/payload-categorization'

export interface PostFiltersData {
  categories: Array<{ id: string; title: string }>
  authors: Array<{ id: string; title: string }>
  isAuthenticated: boolean
  favouriteIds: string[]
}

export async function getPostFiltersAction(showOnlyFavourites?: boolean): Promise<PostFiltersData> {
  const payload = await getResolvedPayload()
  let user: any = null
  try {
    const authResult = await payload.auth({ headers: await getHeaders() })
    user = authResult.user
  } catch {
    // Session lookup fallback
  }

  const [postCategories, postsRes, usersRes, favouritesRes] = await Promise.all([
    getCategoriesByRootSlug('posts', {}, payload).catch(() => []),
    payload
      .find({
        collection: 'posts',
        limit: 500,
        depth: 0,
        overrideAccess: false,
        pagination: false,
      })
      .catch(() => ({ docs: [] })),
    payload
      .find({
        collection: 'users',
        overrideAccess: true,
        pagination: false,
        limit: 100,
      })
      .catch(() => ({ docs: [] })),
    showOnlyFavourites && user
      ? payload
          .find({
            collection: 'social-favourites' as any,
            where: { user: { equals: user.id } },
            limit: 1000,
            pagination: false,
            depth: 0,
          })
          .catch(() => null)
      : Promise.resolve(null),
  ])

  const categoryDocs = Array.isArray(postCategories) ? postCategories : ((postCategories as any)?.docs ?? [])
  const categories = categoryDocs.map((cat: any) => ({
    id: String(cat.id),
    title: (typeof cat.title === 'string' ? cat.title : cat.title?.en || cat.title?.ar || '') as string,
  }))

  const authorIds = new Set<string>()
  for (const post of postsRes.docs) {
    const ids = (post as any).authors
    if (Array.isArray(ids)) {
      for (const id of ids) {
        if (id != null) authorIds.add(String(typeof id === 'object' ? id.id : id))
      }
    } else if (ids != null) {
      authorIds.add(String(typeof ids === 'object' ? ids.id : ids))
    }
  }

  const seen = new Set<string>()
  const authors = usersRes.docs
    .filter((u: any) => authorIds.has(String(u.id)))
    .map((u: any) => ({
      id: String(u.id),
      title: (u.name as string) || (u.email as string) || 'Anonymous',
    }))
    .filter((opt: any) => {
      if (seen.has(opt.id)) return false
      seen.add(opt.id)
      return true
    })
    .sort((a: any, b: any) => a.title.localeCompare(b.title))

  const favouriteIds: string[] = showOnlyFavourites
    ? (favouritesRes?.docs ?? []).map((doc: any) => String(doc.targetDoc))
    : []

  return {
    categories,
    authors,
    isAuthenticated: Boolean(user),
    favouriteIds,
  }
}
