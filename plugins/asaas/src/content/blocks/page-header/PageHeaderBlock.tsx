'use client'

import React from 'react'
import Link from 'next/link'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AsaasButton } from '@/ui'
import { resolveButtonFieldProps, resolveLink } from '@/core'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { ChevronRight, ChevronLeft, Sparkles } from 'lucide-react'

export interface BreadcrumbItem {
  id?: string
  label?: string
  url?: string
}

export interface PageHeaderBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  showBreadcrumbs?: boolean
  breadcrumbs?: BreadcrumbItem[]
  badge?: string
  title?: string
  subtitle?: string
  alignment?: 'start' | 'center'
  primaryButton?: any
  secondaryButton?: any
}

export const PageHeaderBlock: React.FC<PageHeaderBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    showBreadcrumbs = true,
    breadcrumbs = [],
    badge,
    title,
    subtitle,
    alignment = 'start',
    primaryButton,
    secondaryButton,
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const isRTL = dir === 'rtl'
  const isCenter = alignment === 'center'
  const safeBreadcrumbs = (breadcrumbs || []).filter(Boolean)

  const primaryResolved = resolveLink(primaryButton?.link)
  const secondaryResolved = resolveLink(secondaryButton?.link)

  return (
    <section
      className={`relative w-full border-b border-border/60 py-12 sm:py-16 lg:py-20 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`flex flex-col space-y-4 ${
            isCenter ? 'items-center text-center mx-auto max-w-3xl' : 'items-start text-start max-w-4xl'
          }`}
        >
          {/* Breadcrumb Navigation Trail */}
          {showBreadcrumbs && safeBreadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="mb-2">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
                {safeBreadcrumbs.map((crumb, idx) => {
                  const isLast = idx === safeBreadcrumbs.length - 1

                  return (
                    <li key={crumb.id || idx} className="flex items-center gap-1.5">
                      {idx > 0 &&
                        (isRTL ? (
                          <ChevronLeft className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                        ))}

                      {crumb.url && !isLast ? (
                        <Link
                          href={crumb.url}
                          className="transition-colors hover:text-foreground"
                        >
                          <EditableText
                            value={crumb.label}
                            pageId={pageId}
                            blockId={blockId}
                            field={`breadcrumbs.${idx}.label`}
                            locale={locale}
                            placeholder="Section"
                          />
                        </Link>
                      ) : (
                        <span className="font-semibold text-foreground">
                          <EditableText
                            value={crumb.label}
                            pageId={pageId}
                            blockId={blockId}
                            field={`breadcrumbs.${idx}.label`}
                            locale={locale}
                            placeholder="Current Page"
                          />
                        </span>
                      )}
                    </li>
                  )
                })}
              </ol>
            </nav>
          )}

          {/* Badge Tag */}
          {((canEdit && editModeActive) || badge) && (
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent border border-accent/20">
                <Sparkles className="h-3 w-3 shrink-0" />
                <EditableText
                  value={badge}
                  pageId={pageId}
                  blockId={blockId}
                  field="badge"
                  locale={locale}
                  placeholder="Overview"
                />
              </span>
            </div>
          )}

          {/* Page Title */}
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.15]">
            <EditableText
              value={title}
              pageId={pageId}
              blockId={blockId}
              field="title"
              locale={locale}
              placeholder="Page Title"
            />
          </h1>

          {/* Subtitle */}
          {((canEdit && editModeActive) || subtitle) && (
            <p className="text-base text-muted-foreground sm:text-lg lg:text-xl leading-relaxed max-w-2xl">
              <EditableText
                value={subtitle}
                pageId={pageId}
                blockId={blockId}
                field="subtitle"
                locale={locale}
                multiline
                placeholder="Brief explanatory overview or introductory lead text for this page."
              />
            </p>
          )}

          {/* Action Buttons Row */}
          {(primaryResolved?.href || secondaryResolved?.href || (canEdit && editModeActive)) && (
            <div className={`flex flex-wrap items-center gap-4 pt-4 ${isCenter ? 'justify-center' : 'justify-start'}`}>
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
                        placeholder="Action"
                        as="span"
                      />
                    ) : (
                      primaryButton?.link?.label || 'Action'
                    )
                  }
                />
              ) : (canEdit && editModeActive) ? (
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
                        placeholder="Secondary"
                        as="span"
                      />
                    ) : (
                      secondaryButton?.link?.label || 'Secondary'
                    )
                  }
                />
              ) : (canEdit && editModeActive) ? (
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
      </div>
    </section>
  )
}
