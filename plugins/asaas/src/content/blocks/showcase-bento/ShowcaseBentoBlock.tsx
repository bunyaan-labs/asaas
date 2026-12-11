'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowRight, LayoutGrid } from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn, resolveButtonFieldProps, resolveLink } from '@/core'
import { AsaasButton, MediaRenderer } from '@/ui'

export interface ShowcaseBentoItem {
  id?: string
  tag?: string | null
  title?: string | null
  description?: string | null
  span?: 'standard' | 'wide' | null
  image?: any
  link?: any
}

export interface ShowcaseBentoBlockProps {
  id?: string
  blockId?: string
  pageId?: string | number
  blockType?: 'showcaseBento'
  surfaceVariant?: 'default' | 'surface' | 'contrast' | null
  alternateBgColor?: boolean | null
  layoutMode?: 'bento' | 'grid-3' | 'grid-2' | null
  badge?: string | null
  title?: string | null
  subtitle?: string | null
  items?: ShowcaseBentoItem[] | null
  primaryButton?: any
  secondaryButton?: any
  locale?: string
}

export const ShowcaseBentoBlock: React.FC<ShowcaseBentoBlockProps> = (props) => {
  const {
    id,
    blockId: propBlockId,
    pageId = '',
    surfaceVariant = 'default',
    alternateBgColor = false,
    layoutMode = 'bento',
    badge,
    title,
    subtitle,
    items = [],
    primaryButton,
    secondaryButton,
    locale: propLocale,
  } = props

  const blockId = propBlockId || id || ''
  const { dir, locale: ctxLocale } = useLocale()
  const locale = propLocale || ctxLocale
  const { canEdit, editModeActive } = useFrontendEdit()

  const isContrast = surfaceVariant === 'contrast'
  const isSurface = !isContrast && (surfaceVariant === 'surface' || Boolean(alternateBgColor))
  const safeItems = Array.isArray(items) ? items : []

  const primaryResolved = primaryButton?.link ? resolveLink(primaryButton.link) : null
  const secondaryResolved = secondaryButton?.link ? resolveLink(secondaryButton.link) : null

  const gridClass =
    layoutMode === 'grid-2'
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'

  const sectionBgClass = isContrast
    ? 'bg-slate-950 text-slate-50 border-y border-slate-800/80 dark:bg-surface dark:text-foreground dark:border-border'
    : isSurface
      ? 'bg-surface text-foreground'
      : 'bg-background text-foreground'

  return (
    <section
      dir={dir}
      className={cn('py-16 md:py-24 transition-colors duration-300', sectionBgClass)}
    >
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center mb-12 md:mb-14 space-y-4">
          {((canEdit && editModeActive) || badge) && (
            <div className="flex justify-center">
              <span
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold tracking-wide',
                  isContrast
                    ? 'border-slate-700 bg-slate-900 text-sky-300 dark:border-primary/30 dark:bg-primary/10 dark:text-primary'
                    : 'border-primary/20 bg-primary/10 text-primary',
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <EditableText
                  value={badge ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="badge"
                  locale={locale}
                  placeholder="Blocks & Visuals"
                />
              </span>
            </div>
          )}

          <h2
            className={cn(
              'text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl',
              isContrast ? 'text-white dark:text-foreground' : 'text-foreground',
            )}
          >
            <EditableText
              value={title ?? ''}
              pageId={pageId}
              blockId={blockId}
              field="title"
              locale={locale}
              placeholder="Visual Showcase"
            />
          </h2>

          {((canEdit && editModeActive) || subtitle) && (
            <p
              className={cn(
                'text-base sm:text-lg leading-relaxed',
                isContrast ? 'text-slate-300 dark:text-muted-foreground' : 'text-muted-foreground',
              )}
            >
              <EditableText
                value={subtitle ?? ''}
                pageId={pageId}
                blockId={blockId}
                field="subtitle"
                locale={locale}
                multiline
                placeholder="Explore ready-made responsive blocks and modules."
              />
            </p>
          )}
        </div>

        {/* Bento / Visual Gallery Cards */}
        <div className={cn('grid gap-6', gridClass)}>
          {safeItems.map((item, idx) => {
            const isWide = layoutMode === 'bento' && item.span === 'wide'
            const hasImage = Boolean(
              item.image?.image ||
                item.image?.url ||
                (typeof item.image === 'string' && item.image.length > 0),
            )
            const resolvedLink = item.link ? resolveLink(item.link) : null

            return (
              <div
                key={item.id || idx}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl',
                  isWide ? 'md:col-span-2' : '',
                  isContrast
                    ? 'border-slate-800 bg-slate-900/90 hover:border-slate-700 dark:border-border dark:bg-card'
                    : 'border-border bg-card text-card-foreground hover:border-primary/40',
                )}
              >
                {/* Visual Preview Area */}
                <div
                  className={cn(
                    'relative w-full overflow-hidden border-b',
                    isContrast ? 'border-slate-800 bg-slate-950/60 dark:border-border dark:bg-muted/20' : 'border-border bg-muted/20',
                    isWide ? 'aspect-[21/10]' : 'aspect-[16/10]',
                  )}
                >
                  {hasImage ? (
                    <MediaRenderer
                      src={item.image}
                      fit="cover"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      editable={{
                        pageId: String(pageId),
                        blockId,
                        field: `items.${idx}.image`,
                        locale,
                        collection: 'page-media',
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center opacity-75">
                      <LayoutGrid className="h-8 w-8 text-primary mb-2" />
                      <span className="text-xs font-medium">Preview Image Placeholder</span>
                      {canEdit && editModeActive && (
                        <div className="mt-3">
                          <MediaRenderer
                            src={null}
                            editable={{
                              pageId: String(pageId),
                              blockId,
                              field: `items.${idx}.image`,
                              locale,
                              collection: 'page-media',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {((canEdit && editModeActive) || item.tag) && (
                    <div className="absolute top-3 start-3 z-10">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md shadow-sm',
                          isContrast
                            ? 'bg-slate-950/85 text-sky-300 border border-slate-700 dark:bg-card/90 dark:text-primary dark:border-border'
                            : 'bg-background/90 text-primary border border-border/80',
                        )}
                      >
                        <EditableText
                          value={item.tag ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`items.${idx}.tag`}
                          locale={locale}
                          placeholder="Category"
                        />
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Copy & Action */}
                <div className="flex flex-1 flex-col justify-between p-6 text-start">
                  <div className="space-y-2">
                    <h3
                      className={cn(
                        'text-lg sm:text-xl font-bold tracking-tight',
                        isContrast ? 'text-white dark:text-foreground' : 'text-foreground',
                      )}
                    >
                      <EditableText
                        value={item.title ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.title`}
                        locale={locale}
                        placeholder="Block Showcase Title"
                      />
                    </h3>
                    {((canEdit && editModeActive) || item.description) && (
                      <p
                        className={cn(
                          'text-sm leading-relaxed',
                          isContrast ? 'text-slate-300 dark:text-muted-foreground' : 'text-muted-foreground',
                        )}
                      >
                        <EditableText
                          value={item.description ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`items.${idx}.description`}
                          locale={locale}
                          multiline
                          placeholder="Describe what this block or module delivers."
                        />
                      </p>
                    )}
                  </div>

                  {resolvedLink?.href && (
                    <div className="pt-4 mt-2 border-t border-border/40">
                      <Link
                        href={resolvedLink.href}
                        target={resolvedLink.newTab ? '_blank' : undefined}
                        rel={resolvedLink.newTab ? 'noopener noreferrer' : undefined}
                        className={cn(
                          'inline-flex items-center gap-2 text-sm font-semibold transition-all hover:gap-3',
                          isContrast ? 'text-sky-400 dark:text-primary' : 'text-primary',
                        )}
                      >
                        {pageId && blockId ? (
                          <EditableText
                            value={item.link?.label ?? ''}
                            pageId={pageId}
                            blockId={blockId}
                            field={`items.${idx}.link.label`}
                            locale={locale}
                            placeholder={locale === 'ar' ? 'استكشف المزيد' : 'Explore'}
                            as="span"
                          />
                        ) : (
                          <span>{item.link?.label || (locale === 'ar' ? 'استكشف المزيد' : 'Explore')}</span>
                        )}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Section Bottom CTAs */}
        {(primaryResolved?.href || secondaryResolved?.href || (canEdit && editModeActive)) && (
          <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
            {primaryResolved?.href ? (
              <AsaasButton
                href={primaryResolved.href}
                newTab={primaryResolved.newTab}
                {...resolveButtonFieldProps(primaryButton, {
                  variant: 'primary',
                  size: 'large',
                })}
                label={
                  pageId && blockId ? (
                    <EditableText
                      value={primaryButton?.link?.label ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="primaryButton.link.label"
                      locale={locale}
                      placeholder="Explore All Blocks"
                      as="span"
                    />
                  ) : (
                    primaryButton?.link?.label || 'Explore All Blocks'
                  )
                }
              />
            ) : canEdit && editModeActive ? (
              <div className="inline-flex flex-col items-start gap-1">
                <AsaasButton
                  {...resolveButtonFieldProps(primaryButton, {
                    variant: 'primary',
                    size: 'large',
                  })}
                  type="button"
                  onClick={() => {}}
                  label={primaryButton?.link?.label || 'Primary Action'}
                />
                {pageId && blockId && (
                  <EditableText
                    value={primaryButton?.link?.label ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="primaryButton.link.label"
                    locale={locale}
                    placeholder="Primary Action"
                    as="span"
                    className="text-xs text-muted-foreground"
                  />
                )}
              </div>
            ) : null}

            {secondaryResolved?.href ? (
              <AsaasButton
                href={secondaryResolved.href}
                newTab={secondaryResolved.newTab}
                {...resolveButtonFieldProps(secondaryButton, {
                  variant: 'outline',
                  size: 'large',
                })}
                label={
                  pageId && blockId ? (
                    <EditableText
                      value={secondaryButton?.link?.label ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="secondaryButton.link.label"
                      locale={locale}
                      placeholder="View Docs"
                      as="span"
                    />
                  ) : (
                    secondaryButton?.link?.label || 'View Docs'
                  )
                }
              />
            ) : canEdit && editModeActive ? (
              <div className="inline-flex flex-col items-start gap-1">
                <AsaasButton
                  {...resolveButtonFieldProps(secondaryButton, {
                    variant: 'outline',
                    size: 'large',
                  })}
                  type="button"
                  onClick={() => {}}
                  label={secondaryButton?.link?.label || 'Secondary Action'}
                />
                {pageId && blockId && (
                  <EditableText
                    value={secondaryButton?.link?.label ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="secondaryButton.link.label"
                    locale={locale}
                    placeholder="Secondary Action"
                    as="span"
                    className="text-xs text-muted-foreground"
                  />
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}

export default ShowcaseBentoBlock
