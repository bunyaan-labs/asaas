'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { AsaasButton, Price } from '@/ui'
import { MediaRenderer } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { computeServiceBookingPricing } from '@/reservations/utils/servicePayment'
import { cn } from '@/core'
import {
  CalendarCheck as CalendarCheckIcon,
  Clock as ClockIcon,
  Sparkles,
  Check as CheckIcon,
  ArrowRight,
  ArrowLeft,
  Loader as LoaderIcon,
} from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

interface FeaturedServiceBlockProps {
  service?: any
  customHeading?: string | null
  customTagline?: string | null
  highlightBadge?: string | null
  benefits?: Array<{ text?: string | null }> | null
  layout?: 'image-right' | 'image-left'
  alternateBgColor?: boolean | null
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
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

export const FeaturedServiceBlockComponent: React.FC<FeaturedServiceBlockProps> = ({
  service: initialService,
  customHeading,
  customTagline,
  highlightBadge: rawHighlightBadge = 'Featured Spotlight',
  benefits,
  layout = 'image-right',
  alternateBgColor,
  pageId,
  blockId: rawBlockId,
  id,
  locale: propLocale,
}) => {
  const { t, dir, locale: ctxLocale } = useLocale()
  const currencyCtx = useOptionalCurrency()
  const locale = propLocale || ctxLocale
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const { settings } = useAppSettings()
  const enableBookings = settings?.enableEcommerce !== false && settings?.enableBookings !== false
  const bookingBase = `/${String(settings?.bookingSlug || 'booking').replace(/^\/+/, '')}`
  const servicesBase = `/${String(settings?.servicesSlug || 'services').replace(/^\/+/, '')}`
  const isRtl = dir === 'rtl'

  const hasPopulatedService =
    initialService && typeof initialService === 'object' && Boolean(initialService.id)

  const [service, setService] = useState<any>(() => {
    if (hasPopulatedService) {
      return initialService
    }
    return null
  })
  const [loading, setLoading] = useState(!hasPopulatedService)

  useEffect(() => {
    let cancelled = false

    if (hasPopulatedService) {
      return
    }

    const serviceId =
      typeof initialService === 'string'
        ? initialService
        : initialService?.id
          ? String(initialService.id)
          : null

    const localeQuery = locale ? `locale=${encodeURIComponent(locale)}&` : ''
    const endpoint = serviceId
      ? `/api/services/${serviceId}?${localeQuery}depth=2`
      : `/api/services?${localeQuery}limit=1&where[active][equals]=true&where[featured][equals]=true&depth=2`

    fetch(endpoint)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          if (data && !data.docs) {
            setService(data)
          } else if (data?.docs && data.docs.length > 0) {
            setService(data.docs[0])
          } else {
            // Fallback: query any active service
            return fetch(`/api/services?${localeQuery}limit=1&where[active][equals]=true&depth=2`)
              .then((r) => r.json())
              .then((fallbackData) => {
                if (!cancelled && fallbackData?.docs?.length > 0) {
                  setService(fallbackData.docs[0])
                }
              })
          }
        }
      })
      .then(() => {
        if (!cancelled) setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [initialService, hasPopulatedService, locale])

  if (loading) {
    return (
      <section
        className={`py-16 sm:py-20 transition-colors duration-300 ${
          alternateBgColor ? 'bg-surface' : 'bg-background'
        }`}
        dir={dir}
      >
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-96 rounded-3xl border border-border/70 bg-card/60 animate-pulse flex items-center justify-center">
            <LoaderIcon className="size-8 text-primary animate-spin" />
          </div>
        </div>
      </section>
    )
  }

  if (!service) {
    if (editModeActive) {
      return (
        <section className="container py-12">
          <div className="rounded-2xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
            <Sparkles className="mx-auto mb-3 size-10 opacity-40 text-primary" />
            <p className="font-medium">Featured Service Spotlight</p>
            <p className="text-sm">Please select a service in the admin page editor.</p>
          </div>
        </section>
      )
    }
    return null
  }

  const title = getLocalizedText(customHeading || service.name, locale) || 'Featured Service'
  const description = getLocalizedText(
    customTagline || service.shortDescription || service.description,
    locale,
  )
  const highlightBadge = getLocalizedText(rawHighlightBadge || service.badge, locale)
  const featuredPricing = computeServiceBookingPricing({
    service,
    activeCurrency: currencyCtx?.currency || service.currency || 'USD',
    resolvePrice: currencyCtx?.resolvePrice,
  })
  const isFree = featuredPricing.isFree
  const isPayOnArrival = featuredPricing.isPayOnArrival
  const isDeposit = featuredPricing.isDeposit
  const bookHref = `${bookingBase}?serviceId=${service.id}`
  const detailHref = `${servicesBase}/${service.slug ?? service.id}`

  return (
    <section
      className={`relative py-16 sm:py-24 transition-colors duration-300 overflow-hidden ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* ── Background Ambient Glows ──────────────────────────────────────── */}
      <div
        className="absolute top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-5xl h-96 rounded-full blur-3xl opacity-20 pointer-events-none -z-0"
        style={{ background: 'radial-gradient(circle, var(--primary) 0%, transparent 70%)' }}
      />

      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        <div
          className={cn(
            'relative overflow-hidden rounded-3xl border border-border/80 bg-card/90 backdrop-blur-xl shadow-2xl p-8 sm:p-12 lg:p-14',
            'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center',
          )}
        >
          {/* Internal subtle gradient highlight */}
          <div
            className="absolute -top-40 -end-40 size-96 rounded-full blur-3xl opacity-15 pointer-events-none"
            style={{ backgroundColor: 'var(--primary)' }}
          />

          {/* Text Content Column */}
          <div
            className={cn(
              'lg:col-span-7 flex flex-col gap-6 relative z-10',
              layout === 'image-left' && 'lg:order-2',
            )}
          >
            {/* Badges */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {(canEdit && editModeActive) || highlightBadge ? (
                <span className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold bg-primary/10 text-primary border border-primary/20 shadow-sm backdrop-blur-md">
                  <Sparkles className="size-3.5 text-primary" />
                  {pageId && blockId ? (
                    <EditableText
                      value={highlightBadge ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="highlightBadge"
                      locale={locale}
                      placeholder="Special Offer"
                      as="span"
                    />
                  ) : (
                    highlightBadge
                  )}
                </span>
              ) : null}

              {service.duration && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 border border-border/70 px-3.5 py-1 text-xs font-bold text-foreground">
                  <ClockIcon className="size-3.5 text-primary" />
                  {service.duration}{' '}
                  {t('booking.minutes') !== 'booking.minutes' ? t('booking.minutes') : 'min'}
                </span>
              )}
            </div>

            {/* Heading */}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-foreground leading-[1.15]">
              {pageId && blockId ? (
                <EditableText
                  value={
                    customHeading ?? (editModeActive ? '' : service.name || 'Featured Service')
                  }
                  pageId={pageId}
                  blockId={blockId}
                  field="customHeading"
                  locale={locale}
                  placeholder={service.name || 'Featured Service'}
                  as="span"
                />
              ) : (
                title
              )}
            </h2>

            {/* Description */}
            {(canEdit && editModeActive) || description ? (
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed theme-body-text opacity-85 whitespace-pre-wrap">
                {pageId && blockId ? (
                  <EditableText
                    value={
                      customTagline ??
                      (editModeActive ? '' : service.shortDescription || service.description || '')
                    }
                    pageId={pageId}
                    blockId={blockId}
                    field="customTagline"
                    locale={locale}
                    placeholder={
                      service.shortDescription ||
                      service.description ||
                      'Enter service description...'
                    }
                    as="span"
                    multiline
                  />
                ) : (
                  description
                )}
              </p>
            ) : null}

            {/* Benefits List */}
            {benefits && benefits.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {benefits.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 text-sm font-semibold text-foreground"
                  >
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-sm">
                      <CheckIcon className="size-3.5 text-primary stroke-[3]" />
                    </div>
                    {pageId && blockId ? (
                      <EditableText
                        value={b.text ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field={`benefits.${i}.text`}
                        locale={locale}
                        placeholder="Key highlight"
                        as="span"
                      />
                    ) : (
                      <span>{b.text}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Pricing and CTAs */}
            <div className="pt-6 border-t border-border/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="flex flex-col">
                <span className="text-xs uppercase font-extrabold text-muted-foreground tracking-wider">
                  {isFree
                    ? t('booking.pricing') !== 'booking.pricing'
                      ? t('booking.pricing')
                      : 'Pricing Terms'
                    : !featuredPricing.currencyAvailable
                      ? locale === 'ar'
                        ? 'التسعير'
                        : 'Pricing'
                      : isPayOnArrival
                        ? t('booking.payOnArrival') !== 'booking.payOnArrival'
                          ? t('booking.payOnArrival')
                          : 'Pay on Arrival'
                        : isDeposit
                          ? t('booking.depositRequired') !== 'booking.depositRequired'
                            ? t('booking.depositRequired')
                            : 'Deposit Required'
                          : t('booking.totalPrice') !== 'booking.totalPrice'
                            ? t('booking.totalPrice')
                            : 'Total Service Price'}
                </span>
                <span className="text-2xl sm:text-3xl lg:text-4xl font-heading font-extrabold text-primary tracking-tight">
                  {isFree ? (
                    t('booking.freeService') !== 'booking.freeService'
                      ? t('booking.freeService')
                      : t('booking.free') !== 'booking.free'
                        ? t('booking.free')
                        : 'Free'
                  ) : !featuredPricing.currencyAvailable ? (
                    <span className="inline-flex w-fit items-center rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-1 text-sm font-bold text-amber-700 dark:text-amber-300 mt-1">
                      {locale === 'ar'
                        ? `غير متوفرة بعملة ${featuredPricing.currency}`
                        : `Unavailable in ${featuredPricing.currency}`}
                    </span>
                  ) : isPayOnArrival ? (
                    <span className="flex flex-col gap-1">
                      <Price
                        doc={service}
                        priceClassName="text-2xl sm:text-3xl lg:text-4xl font-heading font-extrabold text-primary tracking-tight"
                      />
                      <span className="inline-flex w-fit items-center rounded-md bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        {t('booking.payOnArrivalBadge') !== 'booking.payOnArrivalBadge'
                          ? t('booking.payOnArrivalBadge')
                          : locale === 'ar'
                            ? 'احجز الآن · الدفع عند الحضور'
                            : 'Book Now · Pay on Arrival'}
                      </span>
                    </span>
                  ) : isDeposit ? (
                    <span className="flex flex-col gap-0.5">
                      <span>
                        {service.depositType === 'percentage'
                          ? `${service.depositAmount}%`
                          : currencyCtx
                            ? currencyCtx.formatPrice(Math.round(Number(service.depositAmount) || 0), {
                                targetCurrency: currencyCtx.currency,
                                isSmallestUnit: true,
                              })
                            : service.depositAmount}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                        <span>{t('booking.total') !== 'booking.total' ? t('booking.total') : 'Total'}:</span>
                        <Price doc={service} />
                      </span>
                    </span>
                  ) : (
                    <Price
                      doc={service}
                      priceClassName="text-2xl sm:text-3xl lg:text-4xl font-heading font-extrabold text-primary tracking-tight"
                    />
                  )}
                </span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                {enableBookings && featuredPricing.currencyAvailable && (
                  <AsaasButton
                    href={bookHref}
                    variant="primary"
                    size="large"
                    label={
                      t('booking.bookNow') !== 'booking.bookNow'
                        ? t('booking.bookNow')
                        : 'Book Appointment'
                    }
                    icon={<CalendarCheckIcon className="size-5" />}
                    iconPosition="left"
                    className="flex-1 sm:flex-initial justify-center shadow-lg shadow-primary/25"
                    dir={dir}
                  />
                )}
                <Link
                  href={detailHref}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground hover:text-foreground transition-colors px-3.5 py-2.5 rounded-xl border border-border/50 hover:bg-muted/50"
                >
                  {t('booking.learnMore') !== 'booking.learnMore'
                    ? t('booking.learnMore')
                    : 'Details'}
                  {isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
                </Link>
              </div>
            </div>
          </div>

          {/* Media Column */}
          <div
            className={cn('lg:col-span-5 relative z-10', layout === 'image-left' && 'lg:order-1')}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-muted/60 shadow-2xl border border-border/80 ring-4 ring-primary/10">
              {service.thumbnail ? (
                <MediaRenderer
                  src={service.thumbnail}
                  className="h-full w-full object-cover hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/30">
                  <CalendarCheckIcon className="size-24 text-muted-foreground/40" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default FeaturedServiceBlockComponent
