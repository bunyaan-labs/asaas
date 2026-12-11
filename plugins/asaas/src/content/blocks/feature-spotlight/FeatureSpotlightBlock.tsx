'use client'

import React from 'react'
import {
  Bot,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn, resolveLink, resolveButtonFieldProps } from '@/core'
import { AsaasButton, MediaRenderer } from '@/ui'

export interface SpotlightHighlightItem {
  id?: string
  icon?: 'check' | 'sparkles' | 'bot' | 'shield' | 'zap' | 'layers' | 'code' | 'globe' | null
  text?: string | null
}

export interface FeatureSpotlightBlockProps {
  id?: string
  blockId?: string
  pageId?: string | number
  blockType?: 'featureSpotlight'
  surfaceVariant?: 'default' | 'surface' | 'contrast' | null
  alternateBgColor?: boolean | null
  mediaPosition?: 'start' | 'end' | null
  badge?: string | null
  title?: string | null
  titleHighlight?: string | null
  description?: string | null
  highlights?: SpotlightHighlightItem[] | null
  media?: any
  mediaCaption?: string | null
  primaryButton?: any
  secondaryButton?: any
  locale?: string
}

const highlightIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  check: CheckCircle2,
  sparkles: Sparkles,
  bot: Bot,
  shield: ShieldCheck,
  zap: Zap,
  layers: Layers,
  code: Code2,
  globe: Globe,
}

export const FeatureSpotlightBlock: React.FC<FeatureSpotlightBlockProps> = (props) => {
  const {
    id,
    blockId: propBlockId,
    pageId = '',
    surfaceVariant = 'default',
    alternateBgColor = false,
    mediaPosition = 'end',
    badge,
    title,
    titleHighlight,
    description,
    highlights = [],
    media,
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
  const mediaFirst = mediaPosition === 'start'

  const primaryResolved = primaryButton?.link ? resolveLink(primaryButton.link) : null
  const secondaryResolved = secondaryButton?.link ? resolveLink(secondaryButton.link) : null

  const safeHighlights = Array.isArray(highlights) ? highlights : []
  const hasMedia = Boolean(
    media?.image || media?.url || (typeof media === 'string' && media.length > 0),
  )

  const sectionBgClass = isContrast
    ? 'bg-slate-950 text-slate-50 border-y border-slate-800/80 dark:bg-surface dark:text-foreground dark:border-border'
    : isSurface
      ? 'bg-surface text-foreground'
      : 'bg-background text-foreground'

  return (
    <section
      dir={dir}
      className={cn(
        'relative overflow-hidden py-16 md:py-24 transition-colors duration-300',
        sectionBgClass,
      )}
    >
      {/* Subtle decorative glow matching active surface */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute -top-24 -end-24 h-80 w-80 rounded-full blur-3xl',
          isContrast ? 'bg-primary/20 dark:bg-primary/15' : 'bg-primary/10',
        )}
      />

      <div className="container relative mx-auto px-4 md:px-6 max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Narrative & Highlights Column */}
          <div
            className={cn(
              'flex flex-col gap-6 text-start lg:col-span-6',
              mediaFirst ? 'lg:order-2' : 'lg:order-1',
            )}
          >
            {((canEdit && editModeActive) || badge) && (
              <div className="flex">
                <span
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold tracking-wide',
                    isContrast
                      ? 'border-slate-700 bg-slate-900/90 text-sky-300 dark:border-primary/30 dark:bg-primary/10 dark:text-primary'
                      : 'border-primary/20 bg-primary/10 text-primary',
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <EditableText
                    value={badge ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={locale}
                    placeholder="Spotlight"
                  />
                </span>
              </div>
            )}

            <h2
              className={cn(
                'text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.65rem] leading-[1.15]',
                isContrast ? 'text-white dark:text-foreground' : 'text-foreground',
              )}
            >
              <EditableText
                value={title ?? ''}
                pageId={pageId}
                blockId={blockId}
                field="title"
                locale={locale}
                placeholder="Your Feature Spotlight"
              />
              {((canEdit && editModeActive) || titleHighlight) && (
                <>
                  {' '}
                  <span
                    className={cn(
                      isContrast
                        ? 'text-sky-400 dark:text-primary'
                        : 'text-primary',
                    )}
                  >
                    <EditableText
                      value={titleHighlight ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="titleHighlight"
                      locale={locale}
                      placeholder="Powered by Asaas"
                    />
                  </span>
                </>
              )}
            </h2>

            {((canEdit && editModeActive) || description) && (
              <p
                className={cn(
                  'text-base sm:text-lg leading-relaxed max-w-2xl',
                  isContrast ? 'text-slate-300 dark:text-muted-foreground' : 'text-muted-foreground',
                )}
              >
                <EditableText
                  value={description ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="description"
                  locale={locale}
                  multiline
                  placeholder="Describe the core value and workflow benefits here."
                />
              </p>
            )}

            {/* Highlights List */}
            {safeHighlights.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {safeHighlights.map((item, idx) => {
                  const IconComp = highlightIcons[item.icon || 'check'] || CheckCircle2
                  return (
                    <li
                      key={item.id || idx}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 transition-colors',
                        isContrast
                          ? 'border-slate-800 bg-slate-900/70 dark:border-border dark:bg-card/80'
                          : 'border-border bg-card',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                          isContrast
                            ? 'bg-sky-500/15 text-sky-400 dark:bg-primary/15 dark:text-primary'
                            : 'bg-primary/10 text-primary',
                        )}
                      >
                        <IconComp className="h-4 w-4" />
                      </span>
                      <span
                        className={cn(
                          'text-sm font-medium leading-snug',
                          isContrast ? 'text-slate-100 dark:text-foreground' : 'text-foreground',
                        )}
                      >
                        <EditableText
                          value={item.text ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`highlights.${idx}.text`}
                          locale={locale}
                          placeholder="Key highlight benefit"
                        />
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}

            {/* CTA Buttons */}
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
                          pageId={String(pageId)}
                          blockId={blockId}
                          field="primaryButton.link.label"
                          locale={locale}
                          placeholder="Learn More"
                          as="span"
                        />
                      ) : (
                        primaryButton?.link?.label || 'Learn More'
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
                        pageId={String(pageId)}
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
                    className={
                      isContrast && (!secondaryButton?.variant || secondaryButton.variant === 'outline')
                        ? 'border-slate-600 text-white hover:bg-slate-800 dark:border-border dark:text-foreground dark:hover:bg-muted'
                        : undefined
                    }
                    label={
                      pageId && blockId ? (
                        <EditableText
                          value={secondaryButton?.link?.label ?? ''}
                          pageId={String(pageId)}
                          blockId={blockId}
                          field="secondaryButton.link.label"
                          locale={locale}
                          placeholder="Read Docs"
                          as="span"
                        />
                      ) : (
                        secondaryButton?.link?.label || 'Read Docs'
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
                        pageId={String(pageId)}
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

          {/* Visual Showcase Frame Column */}
          <div
            className={cn(
              'lg:col-span-6',
              mediaFirst ? 'lg:order-1' : 'lg:order-2',
            )}
          >
            <div
              className={cn(
                'overflow-hidden rounded-2xl border shadow-2xl',
                isContrast
                  ? 'border-slate-800 bg-slate-900/90 dark:border-border dark:bg-card'
                  : 'border-border bg-card',
              )}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/20">
                {hasMedia ? (
                  <MediaRenderer
                    src={media}
                    fit="cover"
                    className="h-full w-full object-cover"
                    editable={{
                      pageId: String(pageId),
                      blockId,
                      field: 'media',
                      locale,
                      collection: 'page-media',
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                    <Sparkles className="h-10 w-10 text-primary/40" aria-hidden />
                    {canEdit && editModeActive && (
                      <div className="mt-4">
                        <MediaRenderer
                          src={null}
                          editable={{
                            pageId: String(pageId),
                            blockId,
                            field: 'media',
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
          </div>
        </div>
      </div>
    </section>
  )
}

export default FeatureSpotlightBlock
