'use client'

import React from 'react'
import Link from 'next/link'
import { cn } from '@/core'
import { AsaasButton } from '@/ui'
import { Sparkles as SparklesIcon, ArrowRight, Tag as TagIcon } from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { usePageUrl } from '@/core/hooks/usePageUrls'

export interface ProductPromoBannerBlockProps {
  tag?: string | null
  heading?: string | null
  description?: string | null
  discountText?: string | null
  styleVariant?: 'gradient' | 'dark' | 'card'
  buttonLabel?: string | null
  buttonLink?: string | null

  product?: any
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
  disableInnerContainer?: boolean
  alternateBgColor?: boolean | null
}

export const ProductPromoBannerBlock: React.FC<ProductPromoBannerBlockProps> = ({
  tag = 'Limited Time Offer',
  heading,
  description,
  discountText,
  styleVariant = 'gradient',
  buttonLabel = 'Shop the Sale',
  buttonLink = null,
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
  const targetLink = buttonLink || productsUrl

  const containerStyles = {
    gradient:
      'relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/90 via-primary to-primary/80 text-primary-foreground shadow-xl border border-primary/20',
    dark: 'relative overflow-hidden rounded-3xl bg-card border border-border shadow-xl text-card-foreground',
    card: 'relative overflow-hidden rounded-3xl bg-muted/60 border border-border shadow-md text-foreground',
  }[styleVariant]

  return (
    <section
      className={`py-12 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
    >
      <div className="container">
        <div className={cn('p-8 md:p-14 lg:p-16', containerStyles)}>
          {/* Decorative background glow circles */}
          <div
            className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-white/10 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -left-20 -bottom-20 size-80 rounded-full bg-black/10 blur-3xl"
            aria-hidden
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto gap-5">
            {/* Tag Badge */}
            {(canEdit && editModeActive) || tag ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 dark:bg-primary/20 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm">
                <SparklesIcon className="size-3.5" aria-hidden />
                {pageId && blockId ? (
                  <EditableText
                    value={tag ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="tag"
                    locale={activeLocale}
                    placeholder="Limited Time Offer"
                    as="span"
                  />
                ) : (
                  tag
                )}
              </span>
            ) : null}

            {/* Discount Highlight */}
            {(canEdit && editModeActive) || discountText ? (
              <span className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight">
                {pageId && blockId ? (
                  <EditableText
                    value={discountText ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="discountText"
                    locale={activeLocale}
                    placeholder="50% OFF"
                    as="span"
                  />
                ) : (
                  discountText
                )}
              </span>
            ) : null}

            {/* Heading */}
            {(canEdit && editModeActive) || heading ? (
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold leading-tight">
                {pageId && blockId ? (
                  <EditableText
                    value={heading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="heading"
                    locale={activeLocale}
                    placeholder="Special Promotion"
                    as="span"
                  />
                ) : (
                  heading
                )}
              </h2>
            ) : null}

            {/* Description */}
            {(canEdit && editModeActive) || description ? (
              <p className="text-sm md:text-base opacity-90 leading-relaxed max-w-xl">
                {pageId && blockId ? (
                  <EditableText
                    value={description ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="description"
                    locale={activeLocale}
                    placeholder="Enter promotion description..."
                    as="span"
                    multiline
                  />
                ) : (
                  description
                )}
              </p>
            ) : null}

            {/* CTA Button */}
            <div className="pt-3">
              <AsaasButton
                href={targetLink}
                variant={styleVariant === 'gradient' ? 'secondary' : 'primary'}
                size="large"
                label={
                  pageId && blockId ? (
                    <EditableText
                      value={buttonLabel ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="buttonLabel"
                      locale={activeLocale}
                      placeholder="Shop the Sale"
                      as="span"
                    />
                  ) : (
                    (buttonLabel ?? 'Shop Now')
                  )
                }
                icon={<ArrowRight className="size-4 rtl:rotate-180" aria-hidden />}
                iconPosition="right"
                dir="ltr"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ProductPromoBannerBlock
