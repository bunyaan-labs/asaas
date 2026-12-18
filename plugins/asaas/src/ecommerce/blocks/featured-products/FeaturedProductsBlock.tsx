'use client'

import React from 'react'
import { AsaasButton } from '@/ui'
import { PaginatedCollection } from '@/ui'
import { ProductCard, type ProductCardData } from '@/ecommerce/components/ProductCard'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { isProductSellable, withSellableProductWhere } from '@/ecommerce/utils/sellable'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

interface FeaturedProductsBlockProps {
  heading?: string | null
  subheading?: string | null
  selectionMode?: 'manual' | 'dynamic'
  limit?: number | null
  /** Populated product objects when selectionMode is 'manual' */
  products?: any[] | null
  /** Category ID when selectionMode is 'dynamic' */
  category?: { id: string | number } | string | null
  sort?: string | null
  layout?: 'grid' | 'carousel'
  viewAllLink?: string | null
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
  disableInnerContainer?: boolean
  alternateBgColor?: boolean | null
}

export const FeaturedProductsBlock: React.FC<FeaturedProductsBlockProps> = ({
  heading,
  subheading,
  selectionMode = 'manual',
  limit = 4,
  products: manualProducts,
  category,
  sort = '-createdAt',
  layout = 'grid',
  viewAllLink = null,
  pageId,
  blockId: rawBlockId,
  id,
  locale,
  alternateBgColor,
}) => {
  const blockId = rawBlockId || id
  const { dir, locale: ctxLocale } = useLocale()
  const activeLocale = locale || ctxLocale
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const categoryId = typeof category === 'object' ? category?.id : category
  const pageUrls = useOptionalPageUrls()
  const productsUrl = pageUrls?.products ?? '/products'
  // Fall back to the dynamic products URL when no custom viewAllLink is configured
  const resolvedViewAllLink = viewAllLink ?? productsUrl

  const visibleManualProducts = Array.isArray(manualProducts)
    ? manualProducts.filter((p) => p && typeof p === 'object' && isProductSellable(p))
    : []

  const gridClass =
    layout === 'grid'
      ? 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      : 'flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory'

  const cardClass = layout === 'carousel' ? 'min-w-[280px] snap-start flex-shrink-0' : ''

  return (
    <section
      className={`py-16 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
    >
      <div className="container">
        {/* Header */}
        {(canEdit && editModeActive) || heading || subheading ? (
          <div className="mb-10 text-center">
            {(canEdit && editModeActive) || heading ? (
              <h2 className="text-2xl font-bold text-foreground lg:text-3xl">
                {pageId && blockId ? (
                  <EditableText
                    value={heading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="heading"
                    locale={activeLocale}
                    placeholder="Featured Products"
                    as="span"
                  />
                ) : (
                  heading
                )}
              </h2>
            ) : null}
            {(canEdit && editModeActive) || subheading ? (
              <p className="mt-2 text-muted-foreground">
                {pageId && blockId ? (
                  <EditableText
                    value={subheading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="subheading"
                    locale={activeLocale}
                    placeholder="Explore our handpicked selection"
                    as="span"
                  />
                ) : (
                  subheading
                )}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Products grid / carousel */}
        {selectionMode === 'manual' &&
        Array.isArray(manualProducts) &&
        manualProducts.length > 0 ? (
          visibleManualProducts.length > 0 ? (
            <div className={gridClass}>
              {visibleManualProducts.slice(0, limit ?? 4).map((product, i) => (
                <ProductCard
                  key={product?.id != null ? `${String(product.id)}-${i}` : `manual-${i}`}
                  product={product as ProductCardData}
                  className={cardClass}
                />
              ))}
            </div>
          ) : (
            <div className="py-16 text-center text-muted-foreground">No products found.</div>
          )
        ) : selectionMode === 'dynamic' ? (
          <PaginatedCollection<ProductCardData>
            className=""
            itemsClassName={gridClass}
            collection="products"
            limit={limit ?? 4}
            sort={sort ?? '-createdAt'}
            where={withSellableProductWhere(
              categoryId ? { categories: { equals: categoryId } } : undefined,
            )}
            depth={2}
            syncUrl={false}
            mode="page"
            renderItem={(product: any, index: number) => (
              <ProductCard
                key={
                  product?.id != null
                    ? `${String(product.id)}-${index}`
                    : (product?.slug ?? `dynamic-${index}`)
                }
                product={product}
                className={cardClass}
              />
            )}
            renderEmpty={() => (
              <div className="col-span-full py-16 text-center text-muted-foreground">
                No products found.
              </div>
            )}
          />
        ) : (
          <div className="py-16 text-center text-muted-foreground">
            No products configured for this block.
          </div>
        )}

        {/* View All CTA */}
        {resolvedViewAllLink && (
          <div className="mt-10 text-center">
            <AsaasButton
              href={resolvedViewAllLink}
              variant="outline"
              size="medium"
              label="View All Products"
              dir="ltr"
            />
          </div>
        )}
      </div>
    </section>
  )
}

export default FeaturedProductsBlock
