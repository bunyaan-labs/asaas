'use client'

import React from 'react'
import { AsaasButton } from '@/ui'
import { HeroVideoBlockProps } from '@/payload-types'
import { resolveLink, resolveButtonFieldProps } from '@/core'

import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

const heightClass = (height: HeroVideoBlockProps['height']): string => {
  switch (height) {
    case 'sm':
      return 'min-h-[40vh]'
    case 'md':
      return 'min-h-[60vh]'
    case 'lg':
    default:
      return 'min-h-[80vh]'
  }
}

const videoSrc = (video: HeroVideoBlockProps['video']): string => {
  if (!video) return ''
  if (typeof video === 'string') return video
  return video.url || ''
}

export const HeroVideoBlock: React.FC<HeroVideoBlockProps> = (props) => {
  const {
    title,
    subtitle,
    description,
    video,
    overlayOpacity = 0.5,
    height = 'lg',
    primaryButton,
    secondaryButton,
  } = props
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''
  const src = videoSrc(video)

  if (!src && !(canEdit && editModeActive)) return null

  return (
    <section className={`relative w-full overflow-hidden ${heightClass(height)}`} dir={dir}>
      {src ? (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={src}
          autoPlay
          muted
          loop
          playsInline
        />
      ) : (
        <div className="absolute inset-0 bg-muted/60 flex items-center justify-center text-muted-foreground text-sm">
          No video uploaded
        </div>
      )}

      <div
        className="absolute inset-0"
        style={{
          backgroundColor: `rgba(0,0,0,${Math.min(Math.max(overlayOpacity ?? 0.5, 0), 1)})`,
        }}
      />

      <div className="absolute inset-0 z-10 flex items-center justify-center p-6 md:p-12">
        <div className="mx-auto w-full max-w-3xl text-center">
          {(canEdit && editModeActive) || title ? (
            <h1 className="text-3xl font-bold leading-tight drop-shadow md:text-6xl text-primary">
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
            <div className="mt-4 text-sm font-semibold uppercase tracking-widest text-secondary md:text-base">
              <EditableText
                value={subtitle}
                pageId={pageId}
                blockId={blockId}
                field="subtitle"
                locale={locale}
              />
            </div>
          ) : null}
          {(canEdit && editModeActive) || description ? (
            <div className="mx-auto mt-5 max-w-2xl text-base text-secondary md:mt-7 md:text-xl">
              <EditableText
                value={description}
                pageId={pageId}
                blockId={blockId}
                field="description"
                locale={locale}
                multiline
              />
            </div>
          ) : null}

          {primaryButton?.link?.label ||
          secondaryButton?.link?.label ||
          (canEdit && editModeActive && (primaryButton || secondaryButton)) ? (
            <div className="mt-6 md:mt-8 flex flex-wrap items-center justify-center gap-4">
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
                      size: 'large',
                    })}
                    className={!resolved?.href && showInEditMode ? 'opacity-60' : undefined}
                    label={
                      pageId && blockId ? (
                        <EditableText
                          value={btn?.link?.label ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field="primaryButton.link.label"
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
                const btn = secondaryButton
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
                          field="secondaryButton.link.label"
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
    </section>
  )
}
