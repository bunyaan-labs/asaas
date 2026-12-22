'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { HeroCarouselBlockProps, PageMedia } from '@/payload-types'
import Image from 'next/image'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resolveLink, resolveButtonFieldProps } from '@/core'
import { MultilineText } from '@/ui'

import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'

const CarouselSlide = React.memo<{
  slide: NonNullable<HeroCarouselBlockProps['slides']>[number]
  slideIndex: number
  pageId: string
  blockId: string
  locale?: string
}>(({ slide, slideIndex, pageId, blockId, locale }) => {
  const { canEdit, editModeActive } = useFrontendEdit()
  return (
    <div className="w-full flex-shrink-0 relative aspect-[4/5] sm:aspect-[16/9] md:aspect-[21/9]">
      <div className="absolute inset-0">
        <EditableImage
          value={slide.image}
          pageId={pageId}
          blockId={blockId}
          field={`slides.${slideIndex}.image`}
          locale={locale}
          className="w-full h-full object-cover"
          alt={slide.title || 'Slide Image'}
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-center p-6 pb-16 md:p-12 md:pb-24 pointer-events-none">
        <div className="text-center max-w-2xl w-full px-4 pointer-events-auto">
          {(canEdit && editModeActive) || slide.title ? (
            <h1 className="text-2xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-primary mb-4">
              <EditableText
                value={slide.title}
                pageId={pageId}
                blockId={blockId}
                field={`slides.${slideIndex}.title`}
                locale={locale}
              />
            </h1>
          ) : null}
          {(canEdit && editModeActive) || slide.description ? (
            <div className="text-base md:text-xl font-medium text-secondary">
              <EditableText
                value={slide.description}
                pageId={pageId}
                blockId={blockId}
                field={`slides.${slideIndex}.description`}
                locale={locale}
                multiline
              />
            </div>
          ) : null}
          {slide.primaryButton?.link?.label ||
          slide.secondaryButton?.link?.label ||
          (canEdit && editModeActive && (slide.primaryButton || slide.secondaryButton)) ? (
            <div className="mt-6 md:mt-8 flex flex-wrap items-center justify-center gap-3 md:gap-4">
              {(() => {
                const btn = slide.primaryButton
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
                      size: 'large',
                    })}
                    className={!resolved?.href && showInEditMode ? 'opacity-60' : undefined}
                    label={
                      pageId && blockId ? (
                        <EditableText
                          value={btn?.link?.label ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`slides.${slideIndex}.primaryButton.link.label`}
                          locale={locale}
                          placeholder="Primary Button"
                          as="span"
                        />
                      ) : (
                        resolved?.label || 'Primary Button'
                      )
                    }
                  />
                )
              })()}
              {(() => {
                const btn = slide.secondaryButton
                const resolved = btn?.link ? resolveLink(btn.link) : null
                const hasContent = resolved?.href || btn?.link?.label
                const showInEditMode = canEdit && editModeActive

                if (!hasContent && !showInEditMode) return null

                return (
                  <AsaasButton
                    href={resolved?.href || '#'}
                    newTab={resolved?.newTab}
                    {...resolveButtonFieldProps(btn, {
                      variant: 'secondary',
                      size: 'large',
                    })}
                    className={!resolved?.href && showInEditMode ? 'opacity-60' : undefined}
                    label={
                      pageId && blockId ? (
                        <EditableText
                          value={btn?.link?.label ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`slides.${slideIndex}.secondaryButton.link.label`}
                          locale={locale}
                          placeholder="Secondary Button"
                          as="span"
                        />
                      ) : (
                        resolved?.label || 'Secondary Button'
                      )
                    }
                  />
                )
              })()}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
})
CarouselSlide.displayName = 'CarouselSlide'

export const HeroCarouselBlock: React.FC<HeroCarouselBlockProps> = (props) => {
  const { autoPlay = true } = props
  const { dir, t, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = (props as any).id ?? ''
  const isRTL = dir === 'rtl'

  const slides = useMemo(() => {
    return (props.slides || []).filter(Boolean)
  }, [props.slides])

  const [current, setCurrent] = useState(0)

  const next = useCallback(() => {
    setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1))
  }, [slides.length])

  const prev = useCallback(() => {
    setCurrent((prev) => (prev === 0 ? slides.length - 1 : prev - 1))
  }, [slides.length])

  const shouldAutoPlay = autoPlay && (!canEdit || !editModeActive)

  useEffect(() => {
    if (!shouldAutoPlay) return
    if (slides.length <= 1) return

    const interval = setInterval(next, 5000)
    return () => clearInterval(interval)
  }, [shouldAutoPlay, current, next, slides.length])

  if (!slides.length) return null

  return (
    <div className="flex flex-col gap-4 w-full" dir={dir}>
      <div className="relative overflow-hidden group w-full">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(${isRTL ? current * 100 : -current * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <CarouselSlide
              key={idx}
              slide={slide}
              slideIndex={idx}
              pageId={pageId}
              blockId={blockId}
              locale={locale}
            />
          ))}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation()
            prev()
          }}
          className="absolute left-2 sm:left-3 md:left-6 top-1/2 -translate-y-1/2 p-1.5 sm:p-2 md:p-3 bg-primary/20 hover:bg-primary/30 backdrop-blur-md text-primary-foreground rounded-full opacity-100 transition-opacity z-10"
          aria-label={t('heroCarousel.previousSlide')}
          type="button"
        >
          <svg
            className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation()
            next()
          }}
          className="absolute right-2 sm:right-3 md:right-6 top-1/2 -translate-y-1/2 p-1.5 sm:p-2 md:p-3 bg-primary/20 hover:bg-primary/30 backdrop-blur-md text-primary-foreground rounded-full opacity-100 transition-opacity z-10"
          aria-label={t('heroCarousel.nextSlide')}
          type="button"
        >
          <svg
            className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        <div className="absolute bottom-4 sm:bottom-5 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-1.5 sm:gap-2 md:gap-3 z-10">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrent(idx)}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                idx === current ? 'w-10 bg-primary' : 'bg-accent/40 hover:bg-accent/70'
              }`}
              aria-label={`${t('heroCarousel.goToSlide')} ${idx + 1}`}
              type="button"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
