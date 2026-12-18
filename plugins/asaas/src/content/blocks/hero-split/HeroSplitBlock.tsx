'use client'

import React from 'react'
import { AsaasButton } from '@/ui'
import { MediaRenderer } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { resolveLink, resolveButtonFieldProps } from '@/core'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Star, Sparkles, TrendingUp } from 'lucide-react'

export interface HeroSplitTrustAvatarItem {
  id?: string | null
  image?: any
  alt?: string | null
}

export interface HeroSplitBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  titleHighlight?: string
  subtitle?: string
  mockupPosition?: 'end' | 'start'
  mockupImage?: any
  showTrustProof?: boolean
  showRating?: boolean
  rating?: number
  ratingScore?: string
  trustCountBadge?: string | null
  trustAvatars?: HeroSplitTrustAvatarItem[] | null
  trustText?: string
  floatingStatValue?: string
  floatingStatLabel?: string
  primaryButton?: any
  secondaryButton?: any
}

function buildPortraitAvatarDataUri(palette: {
  bgTop: string
  bgBottom: string
  shirt: string
  skin: string
  hair: string
  hairPaths: string
}): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${palette.bgTop}"/>` +
    `<stop offset="100%" stop-color="${palette.bgBottom}"/>` +
    `</linearGradient></defs>` +
    `<rect width="64" height="64" rx="32" fill="url(#g)"/>` +
    `<path d="M12 64c2.5-12 10.2-18 20-18s17.5 6 20 18Z" fill="${palette.shirt}"/>` +
    `<rect x="27" y="34" width="10" height="12" rx="5" fill="${palette.skin}"/>` +
    `<circle cx="32" cy="26" r="11" fill="${palette.skin}"/>` +
    `<g fill="${palette.hair}">${palette.hairPaths}</g>` +
    `<circle cx="28" cy="26" r="1.2" fill="#1f2937"/>` +
    `<circle cx="36" cy="26" r="1.2" fill="#1f2937"/>` +
    `<path d="M29 30.5c1.8 1.5 4.2 1.5 6 0" stroke="#7c2d12" stroke-width="1.4" stroke-linecap="round"/>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const DEFAULT_TRUST_AVATARS = [
  {
    alt: 'Customer portrait 1',
    src: buildPortraitAvatarDataUri({
      bgTop: '#dbeafe',
      bgBottom: '#bfdbfe',
      shirt: '#2563eb',
      skin: '#f2c19b',
      hair: '#1e293b',
      hairPaths: '<path d="M21 24c0-7.5 5-12 11-12s11 4.5 11 12c-2-3.5-6-5-11-5s-9 1.5-11 5Z"/>',
    }),
  },
  {
    alt: 'Customer portrait 2',
    src: buildPortraitAvatarDataUri({
      bgTop: '#ede9fe',
      bgBottom: '#ddd6fe',
      shirt: '#7c3aed',
      skin: '#d99b72',
      hair: '#18181b',
      hairPaths:
        '<path d="M20 26c0-8.5 5-13.5 12-13.5S44 17.5 44 26c0 4-1 7-2 8.5-.5-5-2.5-10-10-10s-9.5 5-10 10c-1-1.5-2-4.5-2-8.5Z"/>',
    }),
  },
  {
    alt: 'Customer portrait 3',
    src: buildPortraitAvatarDataUri({
      bgTop: '#dcfce7',
      bgBottom: '#bbf7d0',
      shirt: '#059669',
      skin: '#f6d2b6',
      hair: '#78350f',
      hairPaths:
        '<path d="M20.5 25c.5-7.8 5.2-12.5 11.5-12.5s11 4.7 11.5 12.5c-2.5-3.2-6.2-4.5-11.5-4.5S23 21.8 20.5 25Z"/>',
    }),
  },
] as const

function hasConfiguredMedia(image: unknown): boolean {
  if (!image) return false
  if (typeof image === 'string') {
    const trimmed = image.trim()
    return trimmed.length > 0 && !/^[0-9a-fA-F]{24}$/.test(trimmed)
  }
  if (typeof image !== 'object') return false
  const obj = image as Record<string, any>
  if ('image' in obj) return hasConfiguredMedia(obj.image)
  return Boolean(obj.url || obj.filename)
}

export const HeroSplitBlock: React.FC<HeroSplitBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    titleHighlight,
    subtitle,
    mockupPosition = 'end',
    mockupImage,
    showTrustProof = true,
    showRating = true,
    rating = 5,
    ratingScore = '4.9/5',
    trustCountBadge = '+10k',
    trustAvatars,
    trustText = 'Trusted by 10,000+ businesses worldwide',
    floatingStatValue = '+148%',
    floatingStatLabel = 'Growth this quarter',
    primaryButton,
    secondaryButton,
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const { isDark } = useTheme()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const primaryResolved = resolveLink(primaryButton?.link)
  const secondaryResolved = resolveLink(secondaryButton?.link)

  const isReverse = mockupPosition === 'start'

  return (
    <section
      className={`relative w-full overflow-hidden py-16 sm:py-20 lg:py-28 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* Subtle background ambient blur */}
      <div
        className="pointer-events-none absolute -top-40 end-0 h-96 w-96 rounded-full bg-accent/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 start-0 h-96 w-96 rounded-full bg-primary/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`grid items-center gap-12 lg:grid-cols-12 lg:gap-8 ${
            isReverse ? 'lg:flex-row-reverse' : ''
          }`}
        >
          {/* Text & Content Column */}
          <div
            className={`flex flex-col space-y-6 lg:col-span-7 ${
              isReverse ? 'lg:order-2 lg:ps-8' : 'lg:order-1 lg:pe-8'
            }`}
          >
            {/* Badge pill */}
            {((canEdit && editModeActive) || badge) && (
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-accent border border-accent/20">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <EditableText
                    value={badge}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={locale}
                    placeholder="Enter category badge..."
                  />
                </span>
              </div>
            )}

            {/* Headline with optional highlighted accent phrase */}
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.15]">
              <EditableText
                value={title}
                pageId={pageId}
                blockId={blockId}
                field="title"
                locale={locale}
                placeholder="Empower your digital experience"
              />
              {((canEdit && editModeActive) || titleHighlight) && (
                <>
                  {' '}
                  <span className="text-accent bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">
                    <EditableText
                      value={titleHighlight}
                      pageId={pageId}
                      blockId={blockId}
                      field="titleHighlight"
                      locale={locale}
                      placeholder="effortlessly"
                    />
                  </span>
                </>
              )}
            </h1>

            {/* Subtitle */}
            {((canEdit && editModeActive) || subtitle) && (
              <p className="max-w-2xl text-base text-muted-foreground sm:text-lg lg:text-xl leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                  placeholder="Design stunning digital experiences with pre-built modular blocks designed for high performance and full customization."
                />
              </p>
            )}

            {/* Call to action buttons */}
            {(primaryResolved?.href || secondaryResolved?.href || (canEdit && editModeActive)) && (
              <div className="flex flex-wrap items-center gap-4 pt-2">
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
                          placeholder="Get Started"
                          as="span"
                        />
                      ) : (
                        primaryButton?.link?.label || 'Get Started'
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
                      label={primaryButton?.link?.label || 'Primary Button'}
                    />
                    {pageId && blockId && (
                      <EditableText
                        value={primaryButton?.link?.label ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="primaryButton.link.label"
                        locale={locale}
                        placeholder="Primary Button"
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
                          placeholder="Learn More"
                          as="span"
                        />
                      ) : (
                        secondaryButton?.link?.label || 'Learn More'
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
                      label={secondaryButton?.link?.label || 'Secondary Button'}
                    />
                    {pageId && blockId && (
                      <EditableText
                        value={secondaryButton?.link?.label ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="secondaryButton.link.label"
                        locale={locale}
                        placeholder="Secondary Button"
                        as="span"
                        className="text-xs text-muted-foreground"
                      />
                    )}
                  </div>
                ) : null}
              </div>
            )}

            {/* Social Proof & Rating row */}
            {showTrustProof && (
              <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-border/60">
                {/* Avatar stack - only show if rating is enabled and has a value, or in edit mode */}
                {(showRating && rating > 0) || (canEdit && editModeActive)
                  ? (() => {
                      const rawAvatars = Array.isArray(trustAvatars)
                        ? trustAvatars
                            .map((item, rawIdx) => ({ item, rawIdx }))
                            .filter(({ item }) => Boolean(item))
                        : []

                      const renderedAvatars =
                        rawAvatars.length > 0
                          ? rawAvatars.map(({ item, rawIdx }, idx) => {
                              const fallback =
                                DEFAULT_TRUST_AVATARS[idx % DEFAULT_TRUST_AVATARS.length]
                              const resolvedSrc = hasConfiguredMedia(item?.image)
                                ? item.image
                                : fallback.src
                              const resolvedAlt = item?.alt?.trim() || fallback.alt
                              return {
                                src: resolvedSrc,
                                alt: resolvedAlt,
                                fieldIndex: rawIdx,
                              }
                            })
                          : DEFAULT_TRUST_AVATARS.map((fallback, idx) => ({
                              src: fallback.src,
                              alt: fallback.alt,
                              fieldIndex: idx,
                            }))

                      const isEditingLayout = Boolean(canEdit && editModeActive)

                      return (
                        <div
                          className={`flex items-center ${
                            isEditingLayout ? 'gap-2.5' : '-space-x-2 rtl:space-x-reverse'
                          }`}
                        >
                          {renderedAvatars.map((avatar, idx) => (
                            <div
                              key={`${avatar.fieldIndex}-${idx}`}
                              className={`relative h-9 w-9 shrink-0 rounded-full ring-2 ring-background bg-muted ${
                                isEditingLayout ? '' : 'overflow-hidden'
                              }`}
                            >
                              <MediaRenderer
                                src={avatar.src}
                                alt={avatar.alt}
                                fit="cover"
                                className="h-full w-full rounded-full object-cover"
                                editable={{
                                  pageId,
                                  blockId,
                                  field: `trustAvatars.${avatar.fieldIndex}.image`,
                                  fitField: `trustAvatars.${avatar.fieldIndex}.image.fit`,
                                  locale,
                                  collection: 'page-media',
                                }}
                              />
                            </div>
                          ))}

                          {(trustCountBadge || isEditingLayout) && (
                            <span className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2 ring-2 ring-background bg-card text-card-foreground border border-border text-[10px] font-bold leading-none">
                              <EditableText
                                value={trustCountBadge ?? ''}
                                pageId={pageId}
                                blockId={blockId}
                                field="trustCountBadge"
                                locale={locale}
                                placeholder="+10k"
                                as="span"
                              />
                            </span>
                          )}
                        </div>
                      )
                    })()
                  : null}

                <div className="flex flex-col text-xs sm:text-sm">
                  {/* Star rating icons - only show filled stars when rating > 0, or show all in edit mode */}
                  {((showRating && rating > 0) || (canEdit && editModeActive)) && (
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < rating
                              ? 'fill-current text-amber-500 dark:text-amber-400'
                              : 'text-amber-200 dark:text-amber-700'
                          }`}
                        />
                      ))}
                      <span className="font-bold text-foreground ms-1">
                        <EditableText
                          value={ratingScore}
                          pageId={pageId}
                          blockId={blockId}
                          field="ratingScore"
                          locale={locale}
                          placeholder="4.9/5"
                        />
                      </span>
                    </div>
                  )}
                  <span className="text-muted-foreground">
                    <EditableText
                      value={trustText}
                      pageId={pageId}
                      blockId={blockId}
                      field="trustText"
                      locale={locale}
                      placeholder="Trusted by 10,000+ businesses worldwide"
                    />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Visual / Mockup Column */}
          <div className={`relative lg:col-span-5 ${isReverse ? 'lg:order-1' : 'lg:order-2'}`}>
            {/* Visual Frame */}
            <div className="relative mx-auto max-w-md lg:max-w-none">
              <div className="overflow-hidden rounded-3xl border border-border/80 bg-card p-3 shadow-2xl backdrop-blur-sm sm:p-4">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted/30">
                  {mockupImage ? (
                    <MediaRenderer
                      src={mockupImage}
                      fit="cover"
                      className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                      editable={{
                        pageId,
                        blockId,
                        field: 'mockupImage',
                        locale,
                        collection: 'page-media',
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent mb-3">
                        <Sparkles className="h-8 w-8" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        Interactive App Mockup
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Upload or replace product screenshot via Frontend Editor
                      </p>
                      {canEdit && editModeActive && (
                        <div className="mt-4">
                          <MediaRenderer
                            src={null}
                            editable={{
                              pageId,
                              blockId,
                              field: 'mockupImage',
                              locale,
                              collection: 'page-media',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Floating Stat Card Badge */}
              <div className="absolute -bottom-6 -start-6 sm:-start-8 z-10 max-w-xs rounded-2xl border border-border/80 bg-card p-4 shadow-xl backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <TrendingUp className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-foreground tracking-tight">
                      <EditableText
                        value={floatingStatValue}
                        pageId={pageId}
                        blockId={blockId}
                        field="floatingStatValue"
                        locale={locale}
                        placeholder="+148%"
                      />
                    </div>
                    <div className="text-xs font-medium text-muted-foreground">
                      <EditableText
                        value={floatingStatLabel}
                        pageId={pageId}
                        blockId={blockId}
                        field="floatingStatLabel"
                        locale={locale}
                        placeholder="Growth this quarter"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
