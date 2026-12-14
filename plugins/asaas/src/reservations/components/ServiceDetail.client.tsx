'use client'

import React, { useState } from 'react'
import { MediaRenderer, Price } from '@/ui'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'
import { BookingWizardBlockComponent } from '@/reservations/blocks/booking-wizard/component'
import {
  CalendarCheck as CalendarCheckIcon,
  Clock as ClockIcon,
  Users as UsersIcon,
  Star as StarIcon,
  ChevronLeft,
  Share2,
  ShieldCheck,
} from 'lucide-react'
import { Favourite, RatingSummary, ReviewsSection } from '@bunyaan/payload-social/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { computeServiceBookingPricing } from '@/reservations/utils/servicePayment'
import { cn } from '@/core'
import Link from 'next/link'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ServiceDetailClientProps {
  service: {
    id: string | number
    slug?: string | null
    name?: string | null
    shortDescription?: string | null
    description?: any
    durationType?: 'fixed' | 'flexible' | 'full-day' | null
    duration?: number | null
    paymentRequirement?: 'full' | 'deposit' | 'pay_on_arrival' | 'free' | 'none' | null
    depositType?: 'fixed' | 'percentage' | null
    depositAmount?: number | null
    priceAmount?: number | null
    currency?: string | null
    pricing?: Record<string, any> | null
    thumbnail?: any
    gallery?: any[]
    active?: boolean
    resources?:
      | Array<{ id?: string | number; name?: string | null; active?: boolean }>
      | { docs?: Array<{ id?: string | number; name?: string | null; active?: boolean }> }
      | null
    social?: { ratingsAverage?: number | null; ratingsCount?: number | null } | null
    categories?: Array<{ title?: string | null }> | null
    [key: string]: unknown
  }
  locale: string
  reviewsEnabled?: boolean
  allowResourceSelection?: boolean
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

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

export const ServiceDetailClient: React.FC<ServiceDetailClientProps> = ({
  service,
  locale,
  reviewsEnabled = true,
  allowResourceSelection = true,
}) => {
  const { t, dir } = useLocale()
  const currencyCtx = useOptionalCurrency()
  const { settings } = useAppSettings()
  const enableBookings = settings?.enableEcommerce !== false && settings?.enableBookings !== false
  const isRtl = dir === 'rtl'
  const servicesBase = `/${String(settings?.servicesSlug || 'services').replace(/^\/+/, '')}`

  const {
    id,
    name: rawName,
    shortDescription: rawShortDescription,
    description,
    durationType,
    duration,
    paymentRequirement,
    depositType,
    depositAmount,
    priceAmount,
    currency,
    thumbnail,
    gallery,
    active,
    resources,
    social,
    categories,
  } = service

  const activeCurrency = currencyCtx?.currency || currency || 'USD'
  const resolvedPricing = currencyCtx
    ? currencyCtx.resolvePrice(service, { targetCurrency: activeCurrency })
    : null
  const servicePricing = computeServiceBookingPricing({
    service,
    activeCurrency,
    resolvePrice: currencyCtx?.resolvePrice,
  })
  const isFreeService = servicePricing.isFree
  const isPayOnArrivalService = servicePricing.isPayOnArrival
  const isDepositService = servicePricing.isDeposit
  const resolvedDeposit =
    isDepositService && depositType !== 'percentage' && currencyCtx
      ? currencyCtx.resolvePrice(Math.round(Number(depositAmount) || 0), {
          targetCurrency: activeCurrency,
          isSmallestUnit: true,
        })
      : null
  const normalizedResources = Array.isArray(resources)
    ? resources
    : Array.isArray(resources?.docs)
      ? resources.docs
      : []

  const name = getLocalizedText(rawName, locale)
  const shortDescription = getLocalizedText(rawShortDescription, locale)

  const [activeGalleryIdx, setActiveGalleryIdx] = useState<number>(0)
  const allMedia = [thumbnail, ...(gallery ?? [])].filter(Boolean)
  const activeMedia = allMedia[activeGalleryIdx] ?? thumbnail

  const durationLabel =
    durationType === 'full-day'
      ? (t('booking.fullDay') ?? 'Full Day')
      : durationType === 'flexible'
        ? (t('booking.flexibleDuration') ?? 'Flexible')
        : duration
          ? `${duration} ${t('booking.minutes') ?? 'min'}`
          : null

  const rawPrimaryCategory =
    Array.isArray(categories) && categories.length > 0
      ? (categories[0] as { title?: any })?.title
      : null
  const primaryCategory = getLocalizedText(rawPrimaryCategory, locale)

  return (
    <div className="min-h-screen bg-background" dir={dir}>
      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <div className="border-b border-border/60 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link
              href={servicesBase}
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              {isRtl ? null : <ChevronLeft className="size-3.5" />}
              {t('booking.allServices') ?? 'All Services'}
              {isRtl ? <ChevronLeft className="size-3.5 rotate-180" /> : null}
            </Link>
            <span className="opacity-40">/</span>
            <span className="text-foreground font-medium truncate max-w-[180px]">{name}</span>
          </nav>
        </div>
      </div>

      {/* ── Hero Media + Details ───────────────────────────────────── */}
      <div className="container mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Media Column */}
          <div className="flex flex-col gap-3">
            {/* Main Image */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted shadow-lg">
              {activeMedia ? (
                <MediaRenderer src={activeMedia} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <CalendarCheckIcon className="size-14 opacity-20" />
                </div>
              )}

              {/* Wishlist floating button */}
              <div className="absolute top-3 end-3 z-10">
                <div className="flex items-center justify-center size-10 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70">
                  <Favourite
                    targetCollection="services"
                    targetDoc={String(service.id)}
                    icon="heart"
                    iconOnly
                    className="size-full flex items-center justify-center p-0 border-0 bg-transparent text-muted-foreground dark:text-white hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
                    style={
                      {
                        '--social-favourite-active': '#f43f5e',
                        '--social-favourite-inactive': 'currentColor',
                      } as any
                    }
                  />
                </div>
              </div>
            </div>

            {/* Gallery Thumbnails */}
            {allMedia.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {allMedia.map((media, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveGalleryIdx(idx)}
                    className={cn(
                      'relative shrink-0 size-16 overflow-hidden rounded-xl border-2 transition-all',
                      idx === activeGalleryIdx
                        ? 'border-primary shadow-md scale-105'
                        : 'border-border/60 hover:border-primary/50 opacity-70 hover:opacity-100',
                    )}
                  >
                    <MediaRenderer src={media} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details Column */}
          <div className="flex flex-col gap-6">
            {/* Category */}
            {primaryCategory && (
              <span
                className="inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)',
                  color: 'var(--primary)',
                }}
              >
                {primaryCategory}
              </span>
            )}

            {/* Name */}
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground leading-tight">
              {name}
            </h1>

            {/* Short Description */}
            {shortDescription && (
              <p className="text-base text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {shortDescription}
              </p>
            )}

            {/* Rating */}
            {reviewsEnabled !== false && social?.ratingsCount ? (
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('service-social-reviews')
                  if (el) el.scrollIntoView({ behavior: 'smooth' })
                }}
                className="flex items-center gap-2 w-fit hover:opacity-80 transition-opacity"
                aria-label="View service reviews"
              >
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <StarIcon
                      key={star}
                      className={cn(
                        'size-4',
                        star <= Math.round(social.ratingsAverage ?? 0)
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-muted text-muted-foreground/40',
                      )}
                    />
                  ))}
                </div>
                <span className="text-sm font-bold text-foreground">
                  {Number(social.ratingsAverage || 0).toFixed(1)}
                </span>
                <span className="text-sm text-muted-foreground underline-offset-4 hover:underline">
                  ({social.ratingsCount} reviews)
                </span>
              </button>
            ) : null}

            {/* Meta chips */}
            <div className="flex flex-wrap gap-2">
              {durationLabel && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-3 py-1.5 text-sm font-medium text-foreground">
                  <ClockIcon className="size-4 text-muted-foreground" />
                  {durationLabel}
                </div>
              )}
              {normalizedResources.length > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-3 py-1.5 text-sm font-medium text-foreground">
                  <UsersIcon className="size-4 text-muted-foreground" />
                  {normalizedResources.length}{' '}
                  {normalizedResources.length === 1
                    ? (t('booking.provider') ?? 'Provider')
                    : (t('booking.providers') ?? 'Providers')}
                </div>
              )}
            </div>

            {/* Price + CTA */}
            <div className="rounded-2xl border border-border/60 bg-card/60 p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                {isFreeService ? (
                  <span className="inline-flex w-fit items-center rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {t('booking.freeService') !== 'booking.freeService'
                      ? t('booking.freeService')
                      : t('booking.free') !== 'booking.free'
                        ? t('booking.free')
                        : 'Free'}
                  </span>
                ) : !servicePricing.currencyAvailable ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex w-fit items-center rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-1 text-sm font-bold text-amber-700 dark:text-amber-300">
                      {locale === 'ar'
                        ? `هذه الخدمة غير متوفرة بعملة ${servicePricing.currency}`
                        : `Unavailable in ${servicePricing.currency}`}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {locale === 'ar'
                        ? 'يرجى تغيير العملة من القائمة العلوية للتحقق من العملات المتاحة لحجز هذه الخدمة.'
                        : `This service is not priced in ${servicePricing.currency}. Please switch your currency from the top menu to book.`}
                    </p>
                  </div>
                ) : isPayOnArrivalService ? (
                  <div className="flex flex-col gap-1.5">
                    {resolvedPricing?.available ||
                    Object.keys(service).some((k) => k.startsWith('priceIn') && (service as any)[k]) ? (
                      <Price
                        doc={service}
                        currency={activeCurrency}
                        priceClassName="text-4xl font-black text-foreground tracking-tight"
                      />
                    ) : priceAmount != null ? (
                      <div className="flex items-end gap-2">
                        <span className="text-4xl font-black text-foreground tracking-tight">
                          {priceAmount.toFixed(2)}
                        </span>
                        {currency && (
                          <span className="text-lg font-semibold text-muted-foreground mb-0.5">
                            {currency.toUpperCase()}
                          </span>
                        )}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        {t('booking.payOnArrivalBadge') !== 'booking.payOnArrivalBadge'
                          ? t('booking.payOnArrivalBadge')
                          : locale === 'ar'
                            ? 'احجز الآن · الدفع عند الحضور'
                            : 'Book Now · Pay on Arrival'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t('booking.noPrepaymentDueNow') !== 'booking.noPrepaymentDueNow'
                          ? t('booking.noPrepaymentDueNow')
                          : locale === 'ar'
                            ? 'بدون دفع إلكتروني الآن'
                            : 'No online prepayment required today'}
                      </span>
                    </div>
                  </div>
                ) : isDepositService ? (
                  <>
                    <span className="text-sm font-bold text-primary">
                      {depositType === 'percentage' ? (
                        `${t('booking.deposit') ?? 'Deposit'}: ${depositAmount}%`
                      ) : resolvedDeposit?.available ? (
                        `${t('booking.deposit') ?? 'Deposit'}: ${resolvedDeposit.formatted}`
                      ) : (
                        <>
                          {t('booking.deposit') ?? 'Deposit'}:{' '}
                          <Price
                            amount={Math.round(Number(depositAmount) || 0)}
                            currency={activeCurrency}
                          />
                        </>
                      )}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm text-muted-foreground">
                        {t('booking.total') ?? 'Total'}:
                      </span>
                      <Price
                        doc={service}
                        currency={activeCurrency}
                        priceClassName="text-3xl font-black text-foreground tracking-tight"
                      />
                    </div>
                    {servicePricing.balanceDueSmallest > 0 && currencyCtx && (
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        {t('booking.balanceDueOnArrival') !== 'booking.balanceDueOnArrival'
                          ? t('booking.balanceDueOnArrival')
                          : locale === 'ar'
                            ? 'المتبقي عند الحضور'
                            : 'Remaining Balance (Due on Arrival)'}
                        : {currencyCtx.formatPrice(servicePricing.balanceDueSmallest, { targetCurrency: activeCurrency, isSmallestUnit: true })}
                      </span>
                    )}
                  </>
                ) : resolvedPricing?.available || service.pricing || priceAmount == null ? (
                  resolvedPricing?.available ||
                  Object.keys(service).some((k) => k.startsWith('priceIn') && (service as any)[k]) ? (
                    <div className="flex flex-col gap-1">
                      <Price
                        doc={service}
                        currency={activeCurrency}
                        priceClassName="text-4xl font-black text-foreground tracking-tight"
                      />
                      <span className="inline-flex w-fit items-center rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {t('booking.fullPrepayment') !== 'booking.fullPrepayment'
                          ? t('booking.fullPrepayment')
                          : locale === 'ar'
                            ? 'دفع كامل المبلغ عند الحجز'
                            : 'Full Payment Required Online'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-lg font-semibold text-muted-foreground">
                      {t('booking.contactForPrice') ?? 'Contact for pricing'}
                    </span>
                  )
                ) : (
                  <div className="flex items-end gap-2">
                    <span className="text-4xl font-black text-foreground tracking-tight">
                      {priceAmount.toFixed(2)}
                    </span>
                    {currency && (
                      <span className="text-lg font-semibold text-muted-foreground mb-0.5">
                        {currency.toUpperCase()}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {enableBookings ? (
                active === false ? (
                  <div className="rounded-xl bg-muted/60 px-4 py-3 text-center text-sm font-medium text-muted-foreground">
                    {t('booking.currentlyUnavailable') ??
                      (locale === 'ar' ? 'غير متاح حالياً' : 'Currently unavailable')}
                  </div>
                ) : null
              ) : (
                <div className="rounded-xl bg-muted/60 px-4 py-3 text-center text-sm font-medium text-muted-foreground">
                  {locale === 'ar' ? 'الحجز غير متاح حالياً' : 'Bookings are currently paused'}
                </div>
              )}

              {/* Actions Footer: Favourite + Share */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
                <Favourite
                  targetCollection="services"
                  targetDoc={String(service.id)}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold',
                    'border border-border bg-card text-muted-foreground transition-all',
                    'hover:bg-muted hover:text-foreground active:scale-95',
                    'dark:border-white/30 dark:bg-card/90 dark:text-white dark:hover:border-white/60 dark:hover:bg-white/10 dark:hover:text-white',
                  )}
                  style={
                    {
                      '--social-favourite-active': '#f43f5e',
                      '--social-favourite-inactive': 'currentColor',
                      '--social-radius': '0.75rem',
                    } as any
                  }
                />

                <button
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({ title: name ?? '', url: window.location.href })
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Share2 className="size-3.5" />
                  {t('booking.shareService') ?? 'Share this service'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Long Description ─────────────────────────────────────── */}
        {description && (
          <div className="mt-10 prose prose-sm max-w-none text-foreground dark:prose-invert">
            <h2 className="text-xl font-bold mb-4">
              {t('booking.aboutService') ?? 'About This Service'}
            </h2>
            {typeof description === 'object' && description !== null && 'root' in description ? (
              <RichTextRenderer data={description} />
            ) : (
              <p className="text-muted-foreground whitespace-pre-wrap">
                {getLocalizedText(description, locale)}
              </p>
            )}
          </div>
        )}
      </div>

      {/* ── Inline Service Booking Form ──────────────────────────── */}
      {enableBookings && active !== false && servicePricing.currencyAvailable && (
        <div id="service-booking-form" className="border-t border-border">
          <BookingWizardBlockComponent
            defaultService={service}
            lockService
            allowResourceSelection={allowResourceSelection}
            heading={locale === 'ar' ? 'احجز موعدك' : 'Book Your Appointment'}
            subheading={
              locale === 'ar'
                ? allowResourceSelection
                  ? 'اختر الأخصائي والموعد المناسب لإتمام حجزك لهذه الخدمة مباشرة.'
                  : 'اختر الموعد المناسب وأكمل حجزك لهذه الخدمة مباشرة.'
                : allowResourceSelection
                  ? 'Choose your preferred specialist and time slot to book this service online instantly.'
                  : 'Choose your preferred date and time slot to book this service online instantly.'
            }
            signInCallbackUrl={`${servicesBase}/${service.slug || id}`}
            locale={locale}
          />
        </div>
      )}

      {/* ── Reviews & Ratings Section ──────────────────────────────── */}
      {reviewsEnabled !== false && (
        <div className="container mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="pt-10 border-t border-border">
            <h2 className="text-xl font-bold mb-6 text-foreground">
              {locale === 'ar' ? 'التقييمات والآراء' : 'Reviews & Ratings'}
            </h2>
            <div className="flex flex-col gap-6">
              <RatingSummary targetCollection="services" targetDoc={String(service.id)} />
              <div className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-primary shrink-0" />
                <span>
                  <strong>{locale === 'ar' ? 'حجوزات مكتملة فقط:' : 'Verified Bookings Only:'}</strong>{' '}
                  {locale === 'ar'
                    ? 'يمكن فقط للعملاء الذين حجزوا هذه الخدمة وتجاوزوا موعد الحجز كتابة تقييم.'
                    : 'Only clients who have booked this service and completed their appointment can submit a review and rating.'}
                </span>
              </div>
              <div id="service-social-reviews">
                <ReviewsSection targetCollection="services" targetDoc={String(service.id)} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ServiceDetailClient
