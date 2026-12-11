'use server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { beforeSyncWithSearch, extractAllText } from '../beforeSync'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { extractTitleForLocale } from '../utils/extractTitleForLocale'
import { extractTagsText, sortSearchResultsByPriority } from '../utils/prioritizeSearchResults'
import { ensureSearchTagsBackfilled } from '../utils/backfillSearchTags'
import { getSearchableCollections } from '../utils/getSearchableCollections'

export interface PerformSearchParams {
  query?: string
  limit?: number
  searchIn?: string[]
  locale?: string
}

async function syncAllToSearch(payload: any, excludedSlugs: string[]) {
  // Purge any search index entries that match excluded slugs (e.g. /search)
  try {
    await payload.delete({
      collection: 'search',
      where: {
        slug: { in: excludedSlugs },
      },
      overrideAccess: true,
    })
  } catch {
    // Ignore delete error
  }

  const searchableCollections = getSearchableCollections(payload)

  for (const collection of searchableCollections) {
    try {
      const items = await (payload as any).find({
        collection,
        limit: 200,
        pagination: false,
        overrideAccess: true,
        locale: 'all',
      })

      for (const item of items.docs) {
        if (item._status && item._status !== 'published') continue
        if (collection === 'pages' && excludedSlugs.includes(item.slug)) continue

        try {
          const rawTitle = item.title || item.name
          let titleStr = 'Untitled'
          if (typeof rawTitle === 'string') {
            titleStr = rawTitle
          } else if (rawTitle && typeof rawTitle === 'object') {
            titleStr = rawTitle.ar || rawTitle.en || Object.values(rawTitle)[0] || 'Untitled'
          }

          const docData = await beforeSyncWithSearch({
            collectionSlug: collection,
            originalDoc: item,
            payload,
            req: { payload } as any,
            searchDoc: {
              doc: {
                relationTo: collection,
                value: item.id,
              },
              title: titleStr,
            },
          })

          const existing = await payload.find({
            collection: 'search',
            where: {
              'doc.value': { equals: item.id },
            },
            limit: 1,
            overrideAccess: true,
          })

          if (existing.docs.length > 0) {
            await payload.update({
              collection: 'search',
              id: existing.docs[0].id,
              data: docData,
              overrideAccess: true,
            })
          } else {
            await payload.create({
              collection: 'search',
              data: docData,
              overrideAccess: true,
            })
          }
        } catch {
          // Ignore individual doc sync error
        }
      }
    } catch {
      // Ignore collection error
    }
  }
}

export async function performSearchAction({
  query = '',
  limit = 12,
  searchIn,
  locale,
}: PerformSearchParams = {}) {
  const payload = await getResolvedPayload()
  const cleanQuery = query.trim()

  if (!cleanQuery) {
    return { docs: [], totalDocs: 0 }
  }

  const appSettings = await appSettingsCache().catch(() => null)
  const searchSlug = (appSettings as any)?.searchSlug || 'search'
  const excludedSlugs = Array.from(new Set(['search', 'seach', searchSlug].filter(Boolean)))

  try {
    await ensureSearchTagsBackfilled(payload)

    const candidateLimit = Math.max(limit * 5, 100)

    const executeSearch = async () => {
      const whereConditions: any[] = [
        { title: { like: cleanQuery } },
        { titleEn: { like: cleanQuery } },
        { titleAr: { like: cleanQuery } },
        { tags: { like: cleanQuery } },
        { 'meta.description': { like: cleanQuery } },
        { 'meta.title': { like: cleanQuery } },
        { slug: { like: cleanQuery } },
        { content: { like: cleanQuery } },
      ]

      const andConditions: any[] = [
        { or: whereConditions },
        { slug: { not_in: excludedSlugs } },
      ]

      if (Array.isArray(searchIn) && searchIn.length > 0) {
        andConditions.push({
          'doc.relationTo': { in: searchIn },
        })
      }

      return payload.find({
        collection: 'search',
        depth: 1,
        limit: candidateLimit,
        overrideAccess: true,
        locale: (locale || 'ar') as any,
        select: {
          title: true,
          titleEn: true,
          titleAr: true,
          tags: true,
          slug: true,
          categories: true,
          meta: true,
          id: true,
          doc: true,
          content: true,
          contentEn: true,
          contentAr: true,
        },
        pagination: false,
        where: {
          and: andConditions,
        },
      })
    }

    let results = await executeSearch()

    // If search returns 0 results, check if pages are missing from search index
    if (results.docs.length === 0) {
      const pageIndexCount = await payload.count({
        collection: 'search',
        where: {
          'doc.relationTo': { equals: 'pages' },
        },
        overrideAccess: true,
      })

      if (pageIndexCount.totalDocs === 0) {
        await syncAllToSearch(payload, excludedSlugs)
        results = await executeSearch()
      }
    }

    // Direct fallback search across pages, posts, products, services if still no results
    let formattedDocs = (results.docs as any[])
      .filter((doc) => !excludedSlugs.includes(doc.slug))
      .map((doc) => {
        const relationTo = doc.doc?.relationTo || 'posts'
        const slug = doc.slug || ''
        const href =
          relationTo === 'pages'
            ? slug === 'home'
              ? '/'
              : `/${slug}`
            : relationTo === 'posts'
              ? `/posts/${slug}`
              : relationTo === 'products'
                ? `/products/${slug}`
                : relationTo === 'services'
                  ? `/services/${slug}`
                  : `/${relationTo}/${slug}`

        const localizedTitle = extractTitleForLocale(doc, locale) || doc.title
        const isAr = locale === 'ar'
        const localizedContent = isAr ? (doc.contentAr || doc.content) : (doc.contentEn || doc.content)

        return {
          ...doc,
          title: localizedTitle,
          content: localizedContent,
          href,
          relationTo,
        }
      })

    if (formattedDocs.length > 0) {
      formattedDocs = sortSearchResultsByPriority(formattedDocs, cleanQuery).slice(0, limit)
    }

    if (formattedDocs.length === 0) {
      try {
        const lowerQuery = cleanQuery.toLowerCase()
        const collectionsToSearch =
          Array.isArray(searchIn) && searchIn.length > 0
            ? searchIn
            : getSearchableCollections(payload)

        const collectionResults = await Promise.all(
          collectionsToSearch.map(async (collection) => {
            const res = await (payload as any)
              .find({
                collection,
                limit: 50,
                pagination: false,
                overrideAccess: true,
                locale: 'all',
              })
              .catch(() => ({ docs: [] }))
            return { collection, docs: (res?.docs || []) as any[] }
          }),
        )

        const resolveText = (val: any): string => {
          if (!val) return ''
          if (typeof val === 'string') return val.trim()
          if (locale && typeof val[locale] === 'string') return val[locale].trim()
          const fallback = val.en || val.ar || Object.values(val)[0]
          return typeof fallback === 'string' ? fallback.trim() : ''
        }

        const resolveTitle = (titleVal: any, fallbackSlug?: string) => {
          const txt = resolveText(titleVal)
          if (txt) return txt
          if (fallbackSlug && typeof fallbackSlug === 'string') {
            return fallbackSlug.charAt(0).toUpperCase() + fallbackSlug.slice(1).replace(/-/g, ' ')
          }
          return ''
        }

        const resolveMeta = (metaVal: any) => {
          if (!metaVal) return {}
          return {
            ...metaVal,
            title: resolveText(metaVal.title),
            description: resolveText(metaVal.description),
          }
        }

        const fallbackItems: any[] = []

        for (const { collection, docs } of collectionResults) {
          for (const doc of docs) {
            if (doc?._status && doc._status !== 'published') continue
            if (excludedSlugs.includes(doc?.slug)) continue

            const rawTitle = doc?.title || doc?.name
            const searchableTitle =
              typeof rawTitle === 'string'
                ? rawTitle
                : Object.values(rawTitle || {}).join(' ')
            const tagsText = extractTagsText(doc?.tags)
            const contentText = [
              extractAllText(doc?.layout),
              extractAllText(doc?.layoutAr),
              extractAllText(doc?.content),
              extractAllText(doc?.shortDescription),
              extractAllText(doc?.description),
            ]
              .filter(Boolean)
              .join(' ')

            const combinedText = [
              searchableTitle,
              doc?.slug || '',
              tagsText,
              contentText,
              extractAllText(doc?.meta),
            ]
              .join(' ')
              .toLowerCase()

            if (!combinedText.includes(lowerQuery)) continue

            const slug = doc?.slug || ''
            const href =
              collection === 'pages'
                ? slug === 'home'
                  ? '/'
                  : `/${slug}`
                : `/${collection}/${slug}`

            fallbackItems.push({
              id: doc.id,
              title: resolveTitle(rawTitle, slug),
              tags: tagsText,
              slug,
              href,
              relationTo: collection,
              meta: resolveMeta(doc.meta),
              content: contentText,
            })
          }
        }

        if (fallbackItems.length > 0) {
          formattedDocs = sortSearchResultsByPriority(
            fallbackItems.filter((item) => !excludedSlugs.includes(item.slug)),
            cleanQuery,
          ).slice(0, limit)
          // Sync them into search in background
          syncAllToSearch(payload, excludedSlugs).catch(() => {})
        }
      } catch {
        // Fallback search error ignored
      }
    }

    return {
      docs: formattedDocs,
      totalDocs: formattedDocs.length,
    }
  } catch (err) {
    console.error('Error performing search in search action:', err)
    return { docs: [], totalDocs: 0 }
  }
}
