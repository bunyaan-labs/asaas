import type { Endpoint, PayloadRequest } from 'payload'
import { extractTitleForLocale } from '../utils/extractTitleForLocale'
import { sortSearchResultsByPriority } from '../utils/prioritizeSearchResults'
import { ensureSearchTagsBackfilled } from '../utils/backfillSearchTags'
import { isProductSellable } from '../../ecommerce/utils/sellable'

export const searchEndpoint: Omit<Endpoint, 'root'> = {
  path: '/search',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    try {
      const url = new URL(req.url || '', 'http://localhost')
      const q = url.searchParams.get('keyword') || url.searchParams.get('q')
      const locale = url.searchParams.get('locale') || (req as any).locale || 'ar'

      if (!q || !q.trim()) {
        return Response.json([])
      }

      const cleanQuery = q.trim()

      await ensureSearchTagsBackfilled(req.payload)

      let results = await req.payload.find({
        collection: 'search',
        overrideAccess: true,
        locale: locale as any,
        where: {
          and: [
            {
              or: [
                { title: { like: cleanQuery } },
                { titleEn: { like: cleanQuery } },
                { titleAr: { like: cleanQuery } },
                { tags: { like: cleanQuery } },
                { 'meta.title': { like: cleanQuery } },
                { 'meta.description': { like: cleanQuery } },
                { slug: { like: cleanQuery } },
                { content: { like: cleanQuery } },
              ],
            },
            {
              slug: { not_in: ['search', 'seach'] },
            },
          ],
        },
        limit: 50,
      })

      let docs = (results?.docs || [])
        .filter((doc: any) => doc.slug !== 'search' && doc.slug !== 'seach')
        .map((doc: any) => {
          const relationTo = doc.doc?.relationTo || 'posts'
          const slug = doc.slug || ''
          const docUrl =
            relationTo === 'pages' ? (slug === 'home' ? '/' : `/${slug}`) : `/${relationTo}/${slug}`

          const title = extractTitleForLocale(doc, locale) || doc.title

          return {
            ...doc,
            title,
            relationTo,
            url: docUrl,
          }
        })

      const productSearchDocIds = docs
        .filter((d: any) => d.relationTo === 'products')
        .map((d: any) => {
          const val = d.doc?.value
          return val && typeof val === 'object' ? val.id : val
        })
        .filter(Boolean)

      if (productSearchDocIds.length > 0) {
        try {
          const productRecords = await req.payload.find({
            collection: 'products' as any,
            where: {
              id: { in: productSearchDocIds },
            },
            limit: productSearchDocIds.length,
            pagination: false,
            depth: 0,
            overrideAccess: true,
            select: { sellThisProduct: true },
          })
          const disabledProductIds = new Set(
            (productRecords?.docs || [])
              .filter((p: any) => !isProductSellable(p))
              .map((p: any) => String(p.id)),
          )
          if (disabledProductIds.size > 0) {
            docs = docs.filter((d: any) => {
              if (d.relationTo !== 'products') return true
              const val = d.doc?.value
              const targetId = val && typeof val === 'object' ? val.id : val
              return !targetId || !disabledProductIds.has(String(targetId))
            })
          }
        } catch {
          // Ignore filter failure and fall back to indexed search entries
        }
      }

      if (docs.length > 0) {
        docs = sortSearchResultsByPriority(docs, cleanQuery).slice(0, 10)
      }

      if (docs.length === 0) {
        try {
          const pages = await req.payload.find({
            collection: 'pages',
            limit: 10,
            overrideAccess: true,
            where: {
              or: [
                { slug: { like: cleanQuery } },
                { 'title.en': { like: cleanQuery } },
                { 'title.ar': { like: cleanQuery } },
                { 'meta.title': { like: cleanQuery } },
                { 'meta.description': { like: cleanQuery } },
              ],
            },
          })

          docs = sortSearchResultsByPriority(
            pages.docs
              .filter((p: any) => p.slug !== 'search' && p.slug !== 'seach')
              .map((p: any) => {
                const titleStr = extractTitleForLocale(p, locale)
                const slug = p.slug || ''
                return {
                  id: p.id,
                  title: titleStr,
                  slug,
                  url: slug === 'home' ? '/' : `/${slug}`,
                  relationTo: 'pages',
                  meta: p.meta,
                }
              }),
            cleanQuery,
          )
        } catch {
          // ignore
        }
      }

      return Response.json(docs, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      })
    } catch (err: any) {
      req.payload?.logger?.error?.(`[search] Search error: ${err?.message || err}`)
      return Response.json([], { status: 200 })
    }
  },
}
