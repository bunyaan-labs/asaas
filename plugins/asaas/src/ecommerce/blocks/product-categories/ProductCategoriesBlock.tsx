'use client'

import React from 'react'
import Link from 'next/link'
import { cn } from '@/core'
import { Folder as FolderIcon, ArrowRight } from 'lucide-react'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { usePageUrl } from '@/core/hooks/usePageUrls'

interface CategoryItem {
  id: string | number
  title?: string | null
  slug?: string | null
  breadcrumbs?: Array<{ label?: string | null; url?: string | null }> | null
}

export interface ProductCategoriesBlockProps {
  heading?: string | null
  subheading?: string | null
  categories?: CategoryItem[] | null
  layout?: 'cards' | 'grid' | 'pills'
  columns?: '2' | '3' | '4' | '6'
  viewAllLink?: string | null
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
  disableInnerContainer?: boolean
  alternateBgColor?: boolean | null
}

export const ProductCategoriesBlock: React.FC<ProductCategoriesBlockProps> = ({
  heading,
  subheading,
  categories,
  layout = 'cards',
  columns = '4',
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
  const productsUrl = usePageUrl('products')
  // Fall back to the dynamic products URL when no custom viewAllLink is configured
  const resolvedViewAllLink = viewAllLink ?? productsUrl
  const items = (categories ?? []).filter(
    (c): c is CategoryItem => typeof c === 'object' && c !== null && Boolean(c.id),
  )

  const colClass =
    {
      '2': 'grid-cols-1 sm:grid-cols-2',
      '3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
      '4': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
      '6': 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
    }[columns] || 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'

  return (
    <section
      className={`py-16 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
    >
      <div className="container">
        {/* Section Header */}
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
                    placeholder="Product Categories"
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
                    placeholder="Browse categories"
                    as="span"
                  />
                ) : (
                  subheading
                )}
              </p>
            ) : null}
          </div>
        ) : null}

        {items.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">No categories selected.</div>
        ) : layout === 'pills' ? (
          <div className="flex flex-wrap justify-center gap-3">
            {items.map((cat) => (
              <Link
                key={String(cat.id)}
                href={`${productsUrl}?category=${cat.id}`}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground',
                  'transition-all duration-200 hover:border-primary hover:bg-primary/5 hover:text-primary',
                )}
              >
                <FolderIcon className="size-4 text-primary" aria-hidden />
                <span>{cat.title}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className={cn('grid gap-6', colClass)}>
            {items.map((cat) => (
              <Link
                key={String(cat.id)}
                href={`${productsUrl}?category=${cat.id}`}
                className={cn(
                  'group relative flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 text-center shadow-sm',
                  'transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-md',
                )}
              >
                <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                  <FolderIcon className="size-7" aria-hidden />
                </div>
                <h3 className="text-base font-bold text-foreground transition-colors group-hover:text-primary">
                  {cat.title}
                </h3>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  Shop Now <ArrowRight className="size-3 rtl:rotate-180" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        )}

        {/* View All CTA */}
        {resolvedViewAllLink && (
          <div className="mt-10 text-center">
            <AsaasButton
              href={resolvedViewAllLink}
              variant="outline"
              size="medium"
              label="Explore All Products"
              dir="ltr"
            />
          </div>
        )}
      </div>
    </section>
  )
}

export default ProductCategoriesBlock
