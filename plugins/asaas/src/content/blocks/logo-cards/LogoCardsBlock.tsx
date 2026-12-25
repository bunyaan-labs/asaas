'use client'

import React from 'react'
import type { LogoCardsBlockProps } from '@/payload-types'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resolveLink, resolveButtonFieldProps } from '@/core'

import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'

export const LogoCardsBlock: React.FC<LogoCardsBlockProps> = (props) => {
  const { title, primaryButton, cards, alternateBgColor } = props
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''

  const safeCards = (cards || []).filter((c) => c?.card)

  return (
    <section
      className={`w-full px-4 md:px-6 py-16 md:py-24 transition-colors duration-300 relative overflow-hidden ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* ── Ambient Radial Glow ────────────────────────────────────────────── */}
      <div
        className="absolute top-12 start-1/2 -translate-x-1/2 w-full max-w-5xl h-80 rounded-full blur-3xl opacity-15 pointer-events-none -z-0"
        style={{ background: 'radial-gradient(circle, var(--primary) 0%, transparent 70%)' }}
      />

      <div className="mx-auto w-full max-w-7xl relative z-10">
        {/* Header: Title and Button (Centered) */}
        {(canEdit && editModeActive) || title || primaryButton?.link?.label ? (
          <div className="mb-10 sm:mb-14 flex flex-col items-center justify-center text-center gap-6">
            {(canEdit && editModeActive) || title ? (
              <h2 className="max-w-3xl text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-foreground text-center">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                />
              </h2>
            ) : null}

            {(primaryButton?.link?.label || (canEdit && editModeActive)) && primaryButton && (
              <div className="flex justify-center">
                {(() => {
                  const btn = primaryButton
                  const resolved = btn?.link ? resolveLink(btn.link) : null
                  const hasContent = resolved?.href || btn?.link?.label
                  const showInEditMode = canEdit && editModeActive

                  if (!hasContent && !showInEditMode) return null

                  return (
                    <AsaasButton
                      href={resolved?.href || '#'}
                      newTab={resolved?.newTab}
                      {...resolveButtonFieldProps(btn, {
                        variant: 'primary',
                        size: 'medium',
                        iconPosition: 'right',
                      })}
                      className={`shadow-lg shadow-primary/20${!resolved?.href && showInEditMode ? ' opacity-60' : ''}`}
                      label={
                        pageId && blockId ? (
                          <EditableText
                            value={btn.link?.label ?? ''}
                            pageId={pageId}
                            blockId={blockId}
                            field="primaryButton.link.label"
                            locale={locale}
                            placeholder="View All"
                            as="span"
                          />
                        ) : (
                          resolved?.label || 'View All'
                        )
                      }
                    />
                  )
                })()}
              </div>
            )}
          </div>
        ) : null}

        {/* Grid */}
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {safeCards.map((item, idx) => {
            const cardData = item.card
            const linkData = resolveLink(cardData?.link)
            const titleText = cardData?.title
            const rawIdx = cards ? cards.indexOf(item) : idx
            const cardIndex = rawIdx !== -1 ? rawIdx : idx

            const cardFit =
              (cardData as any)?.fit ||
              (typeof cardData?.image === 'object' &&
              cardData?.image !== null &&
              'fit' in cardData.image
                ? (cardData.image as any).fit
                : undefined) ||
              'contain'

            const rawImage = cardData?.image
            const isGroup =
              rawImage &&
              typeof rawImage === 'object' &&
              'image' in rawImage &&
              !('url' in rawImage || 'filename' in rawImage || 'id' in rawImage)

            const imageValue = isGroup ? rawImage : { image: rawImage, fit: cardFit }

            const fitClass =
              cardFit === 'cover'
                ? 'object-cover'
                : cardFit === 'fill'
                  ? 'object-fill'
                  : 'object-contain'

            const mediaDoc = isGroup ? (rawImage as any)?.image : rawImage
            const mediaWidth =
              mediaDoc && typeof mediaDoc === 'object' && typeof mediaDoc.width === 'number'
                ? mediaDoc.width
                : undefined
            // Keep vector graphics and compact raster logos un-recompressed so edges stay razor-sharp
            const preserveOriginalPixels = Boolean(
              mediaWidth && mediaWidth > 0 && mediaWidth <= 800,
            )

            const content = (
              <div className="relative flex w-full flex-col items-center justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 backdrop-blur-xl p-5 sm:p-6 min-h-[176px] sm:min-h-[200px] transition-all duration-300 hover:shadow-2xl hover:shadow-primary/15 hover:border-primary/50 hover:-translate-y-1.5 group">
                {/* Subtle Card Ambient Glow on Hover */}
                <div className="absolute inset-0 bg-gradient-to-b from-primary/[0.05] via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                {/* Logo Image */}
                <div
                  className={`relative flex-1 flex w-full items-center justify-center min-h-[76px] sm:min-h-[88px] md:min-h-[96px] my-auto ${
                    cardFit === 'contain' ? 'px-4 sm:px-6' : ''
                  }`}
                >
                  <div
                    className={`relative h-14 sm:h-16 md:h-20 w-full flex items-center justify-center ${
                      cardFit === 'contain' ? 'max-w-[144px] sm:max-w-[176px] md:max-w-[200px]' : ''
                    }`}
                  >
                    <EditableImage
                      value={imageValue}
                      pageId={pageId}
                      blockId={blockId}
                      field={`cards.${cardIndex}.card.image`}
                      fitField={`cards.${cardIndex}.card.image.fit`}
                      fit={cardFit}
                      locale={locale}
                      quality={100}
                      sizes="(max-width: 639px) 50vw, 480px"
                      unoptimized={preserveOriginalPixels}
                      className={`${fitClass} h-full w-full rounded-2xl transition-opacity duration-300`}
                      alt={titleText ? '' : 'Logo'}
                    />
                  </div>
                </div>

                {/* Themed Badge / Title Pill */}
                {(canEdit && editModeActive) || titleText ? (
                  <div className="mt-3 flex items-center justify-center relative z-10">
                    <span className="inline-flex items-center justify-center rounded-full px-3.5 py-1 text-xs font-bold tracking-wide bg-primary/10 text-primary border border-primary/20 backdrop-blur-md group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300 shadow-sm">
                      <EditableText
                        value={titleText}
                        pageId={pageId}
                        blockId={blockId}
                        field={`cards.${cardIndex}.card.title`}
                        locale={locale}
                      />
                    </span>
                  </div>
                ) : null}
              </div>
            )

            if (linkData?.href) {
              return (
                <a
                  key={idx}
                  href={linkData.href}
                  target={linkData.newTab ? '_blank' : undefined}
                  rel={linkData.newTab ? 'noopener noreferrer' : undefined}
                  className="block group"
                >
                  {content}
                </a>
              )
            }

            return (
              <div key={idx} className="block group">
                {content}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
