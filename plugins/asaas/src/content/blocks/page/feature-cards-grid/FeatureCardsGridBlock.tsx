'use client'

import React from 'react'
import type { FeatureCardsGridBlockProps } from '@/payload-types'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resolveLink } from '@/core'
import { MediaRenderer } from '@/ui'
import { MultilineText } from '@/ui'

import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

const gridCols = (columns: FeatureCardsGridBlockProps['columns']): string => {
  switch (columns) {
    case '2':
      return 'md:grid-cols-2'
    case '4':
      return 'md:grid-cols-2 lg:grid-cols-4'
    case '3':
    default:
      return 'md:grid-cols-2 lg:grid-cols-3'
  }
}

const cardClass = (variant: FeatureCardsGridBlockProps['variant']): string => {
  switch (variant) {
    case 'bordered':
      return 'bg-transparent border-2 border-border hover:bg-card'
    case 'glass':
      return 'bg-card/70 backdrop-blur-md border border-border/60 shadow-xl'
    case 'elevated':
    default:
      return 'bg-card shadow-lg hover:shadow-2xl border border-border/60'
  }
}

export const FeatureCardsGridBlock: React.FC<FeatureCardsGridBlockProps> = (props) => {
  const { title, subtitle, items, columns = '3', variant = 'elevated', alternateBgColor } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''
  const safeItems = (items || []).filter(Boolean)

  if (!safeItems.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`w-full px-6 py-16 md:py-20 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl">
        {(canEdit && editModeActive) || title || subtitle ? (
          <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center md:mb-16">
            {(canEdit && editModeActive) || title ? (
              <h2 className="text-3xl font-extrabold tracking-tight text-primary md:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                />
              </h2>
            ) : null}
            {(canEdit && editModeActive) || subtitle ? (
              <div className="theme-body-text leading-relaxed opacity-80">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className={`grid grid-cols-1 gap-8 ${gridCols(columns)}`}>
          {safeItems.map((item, idx) => {
            const linkData = resolveLink(item.link)
            const hasItemImage = Boolean(
              item.image &&
                (typeof item.image === 'object' && 'image' in item.image
                  ? (item.image as { image?: unknown }).image
                  : item.image),
            )

            return (
              <div
                key={idx}
                className={`group relative flex h-full flex-col overflow-hidden rounded-3xl p-8 transition-all duration-300 ${cardClass(
                  variant,
                )}`}
              >
                {(canEdit && editModeActive) || hasItemImage ? (
                  <div className="-mx-8 -mt-8 mb-6 h-48 overflow-hidden rounded-t-3xl">
                    <MediaRenderer
                      src={typeof item.image === 'object' ? (item.image as any) : null}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-110"
                      fit="cover"
                      alt={item?.title || ''}
                      editable={{
                        pageId,
                        blockId,
                        field: `items.${idx}.image`,
                        locale,
                      }}
                    />
                  </div>
                ) : null}

                {(canEdit && editModeActive) || item.badge ? (
                  <div className="mb-4">
                    <span className="inline-flex items-center rounded-full bg-accent/10 px-4 py-1.5 text-[13px] font-black uppercase tracking-widest text-accent">
                      <EditableText
                        value={item.badge}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.badge`}
                        locale={locale}
                      />
                    </span>
                  </div>
                ) : null}

                <div className="flex-grow space-y-3">
                  <h3 className="text-xl font-bold tracking-tight text-primary">
                    <EditableText
                      value={item.title}
                      pageId={pageId}
                      blockId={blockId}
                      field={`items.${idx}.title`}
                      locale={locale}
                    />
                  </h3>
                  {(canEdit && editModeActive) || item.description ? (
                    <div className="theme-body-text text-sm leading-relaxed opacity-80">
                      <EditableText
                        value={item.description}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.description`}
                        locale={locale}
                        multiline
                      />
                    </div>
                  ) : null}
                </div>

                {linkData ? (
                  <div className="mt-8 border-t border-border/50 pt-6">
                    <a
                      href={linkData.href}
                      target={linkData.newTab ? '_blank' : undefined}
                      rel={linkData.newTab ? 'noopener noreferrer' : undefined}
                      className="inline-flex items-center gap-2 text-sm font-bold text-accent transition-all hover:gap-3"
                    >
                      {pageId && blockId ? (
                        <EditableText
                          value={item.link?.label ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`items.${idx}.link.label`}
                          locale={locale}
                          placeholder={linkData.label || 'Learn more'}
                          as="span"
                        />
                      ) : (
                        linkData.label || 'Learn more'
                      )}
                      <span aria-hidden>→</span>
                    </a>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
