'use client'

import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import ProductsCollectionClient, {
  type ProductsCollectionFilters,
} from '@/ecommerce/components/products/ProductsCollection.client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import {
  getProductFiltersAction,
  type ProductFiltersData,
} from '@/ecommerce/actions/getProductFilters.action'

export interface ProductsListBlockProps {
  id?: string
  pageId?: string
  title?: string | null
  subtitle?: string | null
  heroBanner?: any
  productsPerPage?: number | null
  layout?: 'grid' | 'list' | null
  defaultSort?: 'newest' | 'price-asc' | 'price-desc' | 'popular' | null
  gridColumns?: '2' | '3' | '4' | null
  showFilters?: boolean | null
  showSearch?: boolean | null
  showSorting?: boolean | null
  showPriceRange?: boolean | null
  showRatings?: boolean | null
  showAddToCart?: boolean | null
  filterByCategory?: any[] | null
  featuredProducts?: any[] | null
  promoBanner?: any
  disableInnerContainer?: boolean
}

export const ProductsListBlock: React.FC<ProductsListBlockProps> = (props) => {
  const { id: blockId = '', pageId = '', title, subtitle, filterByCategory, promoBanner } = props

  const searchParams = useSearchParams()
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()

  const [filterData, setFilterData] = useState<ProductFiltersData>({
    categories: [],
    isAuthenticated: false,
    favouriteIds: [],
  })

  useEffect(() => {
    getProductFiltersAction(searchParams?.get('favourites') === '1').then((res) => {
      setFilterData(res)
    })
  }, [searchParams])

  const availableCategories =
    Array.isArray(filterByCategory) && filterByCategory.length > 0
      ? filterByCategory
          .filter((cat: any) => Boolean(cat))
          .map((cat: any) => ({
            id: String(cat.id || cat),
            title: typeof cat === 'object' ? cat.title || cat.name || String(cat.id) : String(cat),
          }))
      : filterData.categories

  const promoImageVal = promoBanner?.promoImage
  const hasPromoImage = Boolean(
    promoImageVal?.image?.url ||
      promoImageVal?.image?.filename ||
      promoImageVal?.image ||
      promoImageVal?.url,
  )
  const showPromoBanner = Boolean(
    promoBanner?.enabled || (canEdit && editModeActive && pageId && blockId),
  )

  return (
    <div className="w-full pb-24" dir={dir}>
      {/* Header Section */}
      {((canEdit && editModeActive) || title || subtitle) && (
        <div className="container mx-auto px-4 pt-10 sm:pt-14 mb-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            {(canEdit && editModeActive) || title ? (
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                />
              </h1>
            ) : null}

            {(canEdit && editModeActive) || subtitle ? (
              <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                />
              </p>
            ) : null}
          </div>
        </div>
      )}

      {/* Products Collection */}
      <div className="m-auto">
        <ProductsCollectionClient
          categories={availableCategories}
          isAuthenticated={filterData.isAuthenticated}
          favouriteIds={filterData.favouriteIds}
        />
      </div>

      {/* Optional Inline Promo Banner */}
      {showPromoBanner && (
        <div className="container mx-auto px-4 mt-12">
          <div className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground p-8 sm:p-12 text-center shadow-lg">
            {(hasPromoImage || (canEdit && editModeActive)) && (
              <div className="absolute inset-0 opacity-25">
                <MediaRenderer
                  src={hasPromoImage ? promoImageVal : null}
                  fit={(promoImageVal?.fit as any) || 'cover'}
                  className="w-full h-full object-cover"
                  editable={
                    pageId && blockId
                      ? {
                          pageId,
                          blockId,
                          field: 'promoBanner.promoImage.image',
                          fitField: 'promoBanner.promoImage.fit',
                          locale,
                          collection: 'page-media',
                        }
                      : undefined
                  }
                />
              </div>
            )}
            <div className="relative z-10 max-w-2xl mx-auto">
              {((canEdit && editModeActive) || promoBanner?.text) && (
                <p className="text-xl sm:text-2xl font-bold">
                  {pageId && blockId ? (
                    <EditableText
                      value={promoBanner?.text ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="promoBanner.text"
                      locale={locale}
                      placeholder="Special offer banner text"
                    />
                  ) : (
                    promoBanner?.text
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProductsListBlock
