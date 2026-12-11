import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getRelated } from 'payload-plugin-related-items'
import { ProductCard, type ProductCardData } from '@/ecommerce/components/ProductCard'
import {
  SELLABLE_PRODUCT_WHERE,
  withSellableProductWhere,
} from '@/ecommerce/utils/sellable'
import { withPublishedWhereIfDrafts } from '@/content/utils/drafts'
import { getRequestLocale } from '@/core'
import { i18n } from '@/essentials/i18n'

interface RelatedProductsProps {
  docId: string | number
  categoryId?: string | number | null
  limit?: number
}

export const RelatedProducts = async ({ docId, categoryId, limit = 4 }: RelatedProductsProps) => {
  const payload = await getPayload({ config })
  const locale = await getRequestLocale()
  const dict = (i18n[locale as keyof typeof i18n] || i18n.en) as any
  const heading = dict?.productsView?.relatedProducts || 'Related Products'

  let products: ProductCardData[] = []

  try {
    const items = await getRelated({
      payload,
      collection: 'products',
      id: docId,
      limit,
      populate: false,
    })

    const rankedIds = (items || [])
      .map((item: any) => String(item?.id ?? ''))
      .filter((id) => Boolean(id) && id !== String(docId))

    if (rankedIds.length > 0) {
      // Populate at depth 2 with active locale so pageTemplate, variants, variantTypes,
      // and thumbnails match FeaturedProducts / ProductsCollection cards identically.
      const populatedRes = await payload.find({
        collection: 'products' as any,
        where: withPublishedWhereIfDrafts(
          payload,
          'products',
          withSellableProductWhere({ id: { in: rankedIds } }),
        ),
        depth: 2,
        locale: locale as any,
        limit: rankedIds.length,
        pagination: false,
      })

      const byId = new Map<string, ProductCardData>()
      for (const doc of populatedRes.docs || []) {
        byId.set(String((doc as any).id), doc as unknown as ProductCardData)
      }
      products = rankedIds
        .map((id) => byId.get(id))
        .filter((doc): doc is ProductCardData => Boolean(doc))
    }
  } catch {
    // If search index is not populated yet or getRelated throws, proceed to fallback
  }

  // Fallback: If not enough related items, fetch products from same category or latest
  if (products.length < limit) {
    const excludeIds = [String(docId), ...products.map((p) => String(p.id))]

    try {
      const fallbackResult = await payload.find({
        collection: 'products' as any,
        where: withPublishedWhereIfDrafts(payload, 'products', {
          and: [
            SELLABLE_PRODUCT_WHERE,
            { id: { not_in: excludeIds } },
            ...(categoryId ? [{ categories: { equals: categoryId } }] : []),
          ],
        }),
        sort: '-createdAt',
        limit: limit - products.length,
        depth: 2,
        locale: locale as any,
      })

      if (fallbackResult.docs?.length) {
        products = [...products, ...(fallbackResult.docs as unknown as ProductCardData[])]
      }

      // If still not enough and we filtered by category, fetch any other latest products
      if (products.length < limit && categoryId) {
        const remainingExclude = [String(docId), ...products.map((p) => String(p.id))]
        const generalFallback = await payload.find({
          collection: 'products' as any,
          where: withPublishedWhereIfDrafts(
            payload,
            'products',
            withSellableProductWhere({
              id: { not_in: remainingExclude },
            }),
          ),
          sort: '-createdAt',
          limit: limit - products.length,
          depth: 2,
          locale: locale as any,
        })

        if (generalFallback.docs?.length) {
          products = [...products, ...(generalFallback.docs as unknown as ProductCardData[])]
        }
      }
    } catch {
      // Ignore fallback errors
    }
  }

  if (!products.length) return null

  return (
    <section className="border-t border-border py-16 bg-muted/20">
      <div className="container">
        <div className="mb-10 flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">
            {locale === 'ar' ? 'اكتشف المزيد' : 'Explore More'}
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((prod, index) => (
            <ProductCard key={prod.slug || String(prod.id || index)} product={prod} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default RelatedProducts
