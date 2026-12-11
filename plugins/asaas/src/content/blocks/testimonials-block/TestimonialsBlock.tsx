'use client'

import React from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { MediaRenderer } from '@/ui'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Star, Quote, Sparkles, CheckCircle2 } from 'lucide-react'

export interface TestimonialItem {
  id?: string
  quote?: string
  authorName?: string
  authorRole?: string
  rating?: number
  avatar?: any
  companyLogo?: any
}

export interface TestimonialsBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  layout?: 'grid' | 'spotlight'
  columns?: '2' | '3'
  items?: TestimonialItem[]
}

const resolveGridCols = (cols?: string) => {
  switch (cols) {
    case '2':
      return 'grid-cols-1 md:grid-cols-2'
    case '3':
    default:
      return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
  }
}

export const TestimonialsBlock: React.FC<TestimonialsBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    layout = 'grid',
    columns = '3',
    items = [],
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const [dynamicItems, setDynamicItems] = React.useState<TestimonialItem[]>([])

  React.useEffect(() => {
    if (!items || items.length === 0) {
      import('@/testimonials/actions/getTestimonials.action')
        .then((mod) => mod.getTestimonialsAction())
        .then((docs) => {
          if (docs && docs.length > 0) {
            setDynamicItems(
              docs.map((d) => ({
                id: d.id,
                quote: d.quote,
                authorName: d.authorName,
                authorRole: d.authorRole || undefined,
                rating: d.rating || 5,
                avatar: d.avatar,
              })),
            )
          }
        })
        .catch(() => {})
    }
  }, [items])

  const safeItems = (items && items.length > 0 ? items : dynamicItems).filter(Boolean)
  const isSpotlight = layout === 'spotlight'

  if (!safeItems.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`relative w-full overflow-hidden py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header section */}
        {((canEdit && editModeActive) || title || subtitle || badge) && (
          <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center sm:mb-16">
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
                    placeholder="Customer Stories"
                  />
                </span>
              </div>
            )}

            {((canEdit && editModeActive) || title) && (
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                  placeholder="Loved by teams and leaders worldwide"
                />
              </h2>
            )}

            {((canEdit && editModeActive) || subtitle) && (
              <p className="text-base text-muted-foreground sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                  placeholder="See what our customers have to say about their experience, productivity, and results."
                />
              </p>
            )}
          </div>
        )}

        {/* ── 1. Spotlight Feature Layout ──────────────────────────────────── */}
        {isSpotlight && safeItems.length > 0 && (
          <div className="relative mx-auto max-w-4xl">
            {(() => {
              const item = safeItems[0]
              const rating = Math.min(Math.max(item.rating || 5, 1), 5)

              return (
                <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-8 sm:p-12 shadow-2xl backdrop-blur-sm">
                  {/* Subtle quote watermark in background */}
                  <Quote className="pointer-events-none absolute -bottom-6 end-6 h-36 w-36 text-accent/5" />

                  {/* Rating stars */}
                  <div className="mb-6 flex items-center gap-1 text-amber-500 dark:text-amber-400">
                    {[...Array(rating)].map((_, i) => (
                      <Star key={i} className="h-5 w-5 fill-current" />
                    ))}
                    <span className="ms-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified Customer
                    </span>
                  </div>

                  {/* Main Quote */}
                  <blockquote className="mb-8 text-xl font-medium leading-relaxed text-foreground sm:text-2xl lg:text-3xl">
                    &ldquo;
                    <EditableText
                      value={item.quote}
                      pageId={pageId}
                      blockId={blockId}
                      field="items.0.quote"
                      locale={locale}
                      multiline
                      placeholder="The platform transformed how our entire organization collaborates and scales."
                    />
                    &rdquo;
                  </blockquote>

                  {/* Author profile & logo */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-6">
                    <div className="flex items-center gap-4">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full ring-2 ring-accent/30 bg-muted/40">
                        {item.avatar ? (
                          <MediaRenderer
                            src={item.avatar}
                            fit="cover"
                            className="h-full w-full object-cover"
                            editable={{
                              pageId,
                              blockId,
                              field: 'items.0.avatar',
                              locale,
                              collection: 'page-media',
                            }}
                          />
                        ) : (
                          <div className="relative flex h-full w-full items-center justify-center font-bold text-lg text-foreground bg-accent/15">
                            {item.authorName?.[0] || 'C'}
                            {canEdit && editModeActive && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                <MediaRenderer
                                  src={null}
                                  editable={{
                                    pageId,
                                    blockId,
                                    field: 'items.0.avatar',
                                    locale,
                                    collection: 'page-media',
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-base font-bold text-foreground">
                          <EditableText
                            value={item.authorName}
                            pageId={pageId}
                            blockId={blockId}
                            field="items.0.authorName"
                            locale={locale}
                            placeholder="Sarah Jenkins"
                          />
                        </div>
                        <div className="text-xs sm:text-sm text-muted-foreground">
                          <EditableText
                            value={item.authorRole}
                            pageId={pageId}
                            blockId={blockId}
                            field="items.0.authorRole"
                            locale={locale}
                            placeholder="Chief Technology Officer at Apex"
                          />
                        </div>
                      </div>
                    </div>

                    {(item.companyLogo || (canEdit && editModeActive)) && (
                      <div className="h-8 max-w-[140px] opacity-70 grayscale transition-all hover:grayscale-0 hover:opacity-100">
                        <MediaRenderer
                          src={item.companyLogo || null}
                          fit="contain"
                          className="h-full w-full object-contain"
                          editable={{
                            pageId,
                            blockId,
                            field: 'items.0.companyLogo',
                            locale,
                            collection: 'page-media',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {/* ── 2. Grid Cards Layout ─────────────────────────────────────────── */}
        {!isSpotlight && (
          <div className={`grid gap-6 sm:gap-8 ${resolveGridCols(columns)}`}>
            {safeItems.map((item, idx) => {
              const rating = Math.min(Math.max(item.rating || 5, 1), 5)

              return (
                <div
                  key={idx}
                  className="group relative flex flex-col justify-between rounded-3xl border border-border/70 bg-card p-6 sm:p-8 shadow-sm transition-all duration-300 hover:shadow-xl hover:border-accent/40 hover:-translate-y-1"
                >
                  <div className="space-y-4">
                    {/* Rating stars & Quote Icon */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400">
                        {[...Array(rating)].map((_, i) => (
                          <Star key={i} className="h-4 w-4 fill-current" />
                        ))}
                      </div>
                      <Quote className="h-6 w-6 text-accent/20 group-hover:text-accent/40 transition-colors" />
                    </div>

                    {/* Testimonial Quote */}
                    <p className="text-sm sm:text-base text-foreground/90 leading-relaxed italic">
                      &ldquo;
                      <EditableText
                        value={item.quote}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.quote`}
                        locale={locale}
                        multiline
                        placeholder="Outstanding design quality and effortless customization."
                      />
                      &rdquo;
                    </p>
                  </div>

                  {/* Author profile row */}
                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-border/50 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-border bg-muted/40">
                        {item.avatar ? (
                          <MediaRenderer
                            src={item.avatar}
                            fit="cover"
                            className="h-full w-full object-cover"
                            editable={{
                              pageId,
                              blockId,
                              field: `items.${idx}.avatar`,
                              locale,
                              collection: 'page-media',
                            }}
                          />
                        ) : (
                          <div className="relative flex h-full w-full items-center justify-center font-bold text-sm text-foreground bg-accent/15">
                            {item.authorName?.[0] || 'U'}
                            {canEdit && editModeActive && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                <MediaRenderer
                                  src={null}
                                  editable={{
                                    pageId,
                                    blockId,
                                    field: `items.${idx}.avatar`,
                                    locale,
                                    collection: 'page-media',
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-sm font-bold text-foreground">
                          <EditableText
                            value={item.authorName}
                            pageId={pageId}
                            blockId={blockId}
                            field={`items.${idx}.authorName`}
                            locale={locale}
                            placeholder="Alex Morgan"
                          />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          <EditableText
                            value={item.authorRole}
                            pageId={pageId}
                            blockId={blockId}
                            field={`items.${idx}.authorRole`}
                            locale={locale}
                            placeholder="Product Designer"
                          />
                        </div>
                      </div>
                    </div>

                    {(item.companyLogo || (canEdit && editModeActive)) && (
                      <div className="h-6 max-w-[90px] opacity-60 grayscale hover:grayscale-0 hover:opacity-100 transition-all">
                        <MediaRenderer
                          src={item.companyLogo || null}
                          fit="contain"
                          className="h-full w-full object-contain"
                          editable={{
                            pageId,
                            blockId,
                            field: `items.${idx}.companyLogo`,
                            locale,
                            collection: 'page-media',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
