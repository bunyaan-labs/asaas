'use client'

import React, { useEffect, useState } from 'react'
import {
  ServiceCard as ServiceCardIcon,
  type ServiceCardData } from '@/reservations/components/ServiceCard'
import { AsaasButton } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { cn } from '@/core'
import { ArrowRight as ArrowRightIcon,
  ArrowLeft,
  Sparkles,
  Loader as LoaderIcon,
} from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

/**
 * ServicesGridBlock Component
 *
 * Renders an interactive, theme-styled grid of services on any page.
 * Supports:
 *  - Auto mode: Dynamically queries latest active services from Payload API
 *  - Featured mode: Renders manually selected services from the CMS
 */

interface ServicesGridBlockComponentProps {
  heading?: string | null
  subheading?: string | null
  mode?: 'auto' | 'featured'
  limit?: number | null
  featuredServices?: any[] | null
  services?: ServiceCardData[] | null
  columns?: '2' | '3' | '4'
  showViewAll?: boolean | null
  category?: any
  alternateBgColor?: boolean | null
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
}

const COLS_CLASS: Record<string, string> = {
  '2': 'grid-cols-1 sm:grid-cols-2',
  '3': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  '4': 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
}

function getLocalizedText(value: unknown, currentLocale: string = 'en'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record[currentLocale] === 'string' && record[currentLocale]) {
      return record[currentLocale] as string
    }
    if (typeof record.en === 'string' && record.en) {
      return record.en as string
    }
    if (typeof record.ar === 'string' && record.ar) {
      return record.ar as string
    }
    const firstVal = Object.values(record).find((v) => typeof v === 'string')
    if (firstVal) return firstVal as string
  }
  return ''
}

export const ServicesGridBlockComponent: React.FC<ServicesGridBlockComponentProps> = ({
  heading: rawHeading,
  subheading: rawSubheading,
  mode = 'auto',
  limit = 6,
  featuredServices,
  services: directServices,
  columns = '3',
  showViewAll = true,
  category,
  alternateBgColor,
  pageId,
  blockId: rawBlockId,
  id,
  locale: propLocale,
}) => {
  const { t, dir, locale: ctxLocale } = useLocale()
  const { settings } = useAppSettings()
  const servicesBase = `/${String(settings?.servicesSlug || 'services').replace(/^\/+/, '')}`
  const locale = propLocale || ctxLocale
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const isRtl = dir === 'rtl'

  const heading = getLocalizedText(rawHeading, locale)
  const subheading = getLocalizedText(rawSubheading, locale)

  const hasDirectItems = Array.isArray(directServices) && directServices.length > 0
  const hasPopulatedFeatured =
    mode === 'featured' &&
    Array.isArray(featuredServices) &&
    featuredServices.length > 0 &&
    typeof featuredServices[0] === 'object' &&
    featuredServices[0] !== null

  const [items, setItems] = useState<ServiceCardData[]>(() => {
    if (hasDirectItems) return directServices as ServiceCardData[]
    if (hasPopulatedFeatured) return featuredServices as ServiceCardData[]
    return []
  })

  const [loading, setLoading] = useState(!hasDirectItems && !hasPopulatedFeatured)

  useEffect(() => {
    if (hasDirectItems || hasPopulatedFeatured) {
      return
    }

    let cancelled = false
    const categoryId = typeof category === 'object' ? category?.id : category
    const catQuery = categoryId
      ? `&where[categories][contains]=${encodeURIComponent(categoryId)}`
      : ''
    const effectiveLimit = limit && limit > 0 ? limit : 6

    const localeQuery = locale ? `&locale=${encodeURIComponent(locale)}` : ''
    fetch(`/api/services?limit=${effectiveLimit}&where[active][equals]=true&depth=2${localeQuery}${catQuery}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setItems(data?.docs || [])
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([])
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    mode,
    limit,
    featuredServices,
    directServices,
    category,
    hasDirectItems,
    hasPopulatedFeatured,
    locale,
  ])

  return (
    <section
      className={`relative py-16 sm:py-24 transition-colors duration-300 overflow-hidden ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* ── Background Ambient Glow ────────────────────────────────────────── */}
      <div
        className="absolute top-12 start-1/2 -translate-x-1/2 w-full max-w-6xl h-80 rounded-full blur-3xl opacity-15 pointer-events-none -z-0"
        style={{ background: 'radial-gradient(circle, var(--primary) 0%, transparent 70%)' }}
      />

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        {/* ── Section Header ─────────────────────────────────────────── */}
        {(canEdit && editModeActive) || heading || subheading ? (
          <div className="text-center mb-12 flex flex-col items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold bg-primary/10 text-primary border border-primary/20 shadow-sm backdrop-blur-md">
              <Sparkles className="size-3.5 text-primary" />
              <span>{locale === 'ar' ? 'خدماتنا وعلاجاتنا المميزة' : 'Our Featured Services'}</span>
            </div>

            {(canEdit && editModeActive) || heading ? (
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-foreground">
                {pageId && blockId ? (
                  <EditableText
                    value={heading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="heading"
                    locale={locale}
                    placeholder="Our Services"
                    as="span"
                  />
                ) : (
                  heading
                )}
              </h2>
            ) : null}
            {(canEdit && editModeActive) || subheading ? (
              <p className="max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed theme-body-text opacity-85">
                {pageId && blockId ? (
                  <EditableText
                    value={subheading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="subheading"
                    locale={locale}
                    placeholder="Explore our wide range of services"
                    as="span"
                    multiline
                  />
                ) : (
                  subheading
                )}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* ── Services Grid ──────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-80 rounded-3xl border border-border/80 bg-card/80 backdrop-blur-xl animate-pulse flex items-center justify-center shadow-lg"
              >
                <LoaderIcon className="size-7 text-primary animate-spin" />
              </div>
            ))}
          </div>
        ) : items.length > 0 ? (
          <div className={cn('grid gap-6 sm:gap-8', COLS_CLASS[columns] ?? COLS_CLASS['3'])}>
            {items.map((service) => (
              <ServiceCardIcon key={service.slug ?? String(service.id)} service={service} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-border/80 bg-card/40 p-12 text-center text-muted-foreground text-sm">
            {locale === 'ar' ? 'لا توجد خدمات متاحة حالياً.' : 'No services currently available.'}
          </div>
        )}

        {/* ── View All CTA ───────────────────────────────────────────── */}
        {showViewAll && items.length > 0 && (
          <div className="mt-12 flex justify-center">
            <AsaasButton
              href={servicesBase}
              variant="outline"
              size="medium"
              label={
                t('booking.viewAllServices') !== 'booking.viewAllServices'
                  ? t('booking.viewAllServices')
                  : 'View All Services'
              }
              icon={
                isRtl ? <ArrowLeft className="size-4" /> : <ArrowRightIcon className="size-4" />
              }
              iconPosition="right"
              dir={dir}
            />
          </div>
        )}
      </div>
    </section>
  )
}

export default ServicesGridBlockComponent
