'use client'

import React from 'react'
import Link from 'next/link'
import { cn } from '@/core'
import { AsaasButton } from '@/ui'
import { MediaRenderer } from '@/ui'
import {
  CalendarCheck as CalendarCheckIcon,
  Clock as ClockIcon,
  Star as StarIcon,
  Package as PackageIcon,
  Sparkles,
} from 'lucide-react'
import { Favourite } from '@bunyaan/payload-social/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { Price } from '@/ui/components/Price/Price'
import { computeServiceBookingPricing } from '@/reservations/utils/servicePayment'
import { getComponentOverride } from '@/core/extensibility'
import { findBlockComponent } from '@/export/blocksRegistry'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ServiceCardData {
  id: string | number
  slug?: string | null
  name?: string | null
  shortDescription?: string | null
  durationType?: 'fixed' | 'flexible' | 'full-day' | null
  duration?: number | null
  paymentRequirement?: 'full' | 'deposit' | 'pay_on_arrival' | 'free' | 'none' | null
  depositType?: 'fixed' | 'percentage' | null
  depositAmount?: number | null
  businessType?: string | null
  badge?: string | null
  active?: boolean
  thumbnail?: any
  social?: {
    ratingsAverage?: number | null
    ratingsCount?: number | null
  } | null
  categories?: Array<{ id?: string | number; title?: string | null } | string> | null
  [key: string]: unknown
}

// ---------------------------------------------------------------------------
// Star Rating
// ---------------------------------------------------------------------------

function StarRating({ average, count }: { average?: number | null; count?: number | null }) {
  if (!count || count === 0) return null
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
      <span className="font-bold text-foreground">{Number(average || 0).toFixed(1)}</span>
      <span className="opacity-60">({count})</span>
    </div>
  )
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

export interface ServiceCardComponentProps {
  service: ServiceCardData
  className?: string
}

const DefaultServiceCard: React.FC<ServiceCardComponentProps> = ({ service, className }) => {
  const { t, dir, locale } = useLocale()
  const { currency: activeCurrency, resolvePrice } = useCurrency()
  const { settings } = useAppSettings()
  const enableBookings = settings?.enableEcommerce !== false && settings?.enableBookings !== false
  const bookingBase = `/${String(settings?.bookingSlug || 'booking').replace(/^\/+/, '')}`
  const servicesBase = `/${String(settings?.servicesSlug || 'services').replace(/^\/+/, '')}`

  const {
    id,
    slug,
    name: rawName,
    shortDescription: rawShortDescription,
    durationType,
    duration,
    paymentRequirement,
    depositType,
    depositAmount,
    businessType,
    badge: rawBadge,
    thumbnail,
    social,
    active,
  } = service

  const name = getLocalizedText(rawName, locale)
  const shortDescription = getLocalizedText(rawShortDescription, locale)
  const badge = getLocalizedText(rawBadge, locale)

  const customOnSlug =
    typeof (service as any)?.pageTemplate === 'object' && (service as any)?.pageTemplate?.onSlug
      ? (service as any)?.pageTemplate?.onSlug
      : null
  // Explicit null-guard: templateSlugFields may not exist before page-templates are seeded
  const templateSlugField = settings?.templateSlugFields?.services ?? null
  const targetField = customOnSlug || templateSlugField || (slug ? 'slug' : 'id')
  const identifier =
    targetField === 'id' ? String(id) : String((service as any)[targetField] || slug || id)
  const href = `${servicesBase}/${identifier}`
  const bookHref = `${bookingBase}?serviceId=${id}`
  const isUnavailable = active === false
  const cardPricing = computeServiceBookingPricing({
    service,
    activeCurrency,
    resolvePrice,
  })

  const durationLabel =
    durationType === 'full-day'
      ? (t('booking.fullDay') ?? 'Full Day')
      : durationType === 'flexible'
        ? (t('booking.flexibleDuration') ?? 'Flexible Duration')
        : duration
          ? `${duration} ${t('booking.minutes') ?? 'min'}`
          : null

  const rawCategoryTitle =
    Array.isArray(service.categories) &&
    service.categories.length > 0 &&
    typeof service.categories[0] === 'object'
      ? (service.categories[0] as { title?: any; id?: string | number })?.title
      : null
  const categoryTitle = getLocalizedText(rawCategoryTitle, locale)

  return (
    <article
      className={cn(
        'group relative flex flex-col rounded-3xl border border-border/80 bg-card text-card-foreground shadow-sm overflow-hidden',
        'transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-primary/15 hover:border-primary/50',
        isUnavailable && 'opacity-60 pointer-events-none',
        className,
      )}
    >
      {/* ── Thumbnail ──────────────────────────────────────────────── */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/40">
        <Link
          href={href}
          aria-label={name || 'Untitled Service'}
          className="block h-full w-full"
        >
          {thumbnail && typeof thumbnail !== 'string' ? (
            <MediaRenderer
              src={thumbnail}
              alt=""
              fit="cover"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted/20 text-muted-foreground/30">
              <PackageIcon className="size-12 text-muted-foreground/40" />
            </div>
          )}
        </Link>

        {/* Highlight Badge */}
        {badge && (
          <div className="absolute top-3 start-3 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold bg-primary/10 text-primary border border-primary/20 shadow-sm backdrop-blur-md">
              <Sparkles className="size-3 text-primary" />
              {badge}
            </span>
          </div>
        )}

        {/* Category Pill (if no custom badge) */}
        {!badge && categoryTitle && (
          <div className="absolute top-3 start-3 z-10">
            <span className="rounded-full px-3 py-1 text-[11px] font-extrabold shadow-sm bg-primary/10 text-primary border border-primary/20 backdrop-blur-md">
              {categoryTitle}
            </span>
          </div>
        )}

        {/* Unavailable badge */}
        {isUnavailable && (
          <div className="absolute top-3 end-14 z-10">
            <span className="rounded-full bg-muted/90 backdrop-blur-sm px-3 py-1 text-[11px] font-extrabold text-muted-foreground border border-border shadow-sm uppercase tracking-wide">
              {t('booking.unavailable') ?? 'Unavailable'}
            </span>
          </div>
        )}

        {/* Wishlist */}
        <div
          className="absolute top-3 end-3 z-10"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          <div className="flex items-center justify-center size-9 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70">
            <Favourite
              targetCollection="services"
              targetDoc={String(id)}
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

      {/* ── Body ────────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col p-5 gap-3">
        {/* Rating & Duration row */}
        <div className="flex items-center justify-between gap-2 min-h-[18px]">
          <StarRating average={social?.ratingsAverage} count={social?.ratingsCount} />
          {durationLabel && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              <ClockIcon className="size-3 text-primary" />
              {durationLabel}
            </span>
          )}
        </div>

        {/* Title */}
        <Link href={href} className="group/title block">
          <h3 className="line-clamp-2 text-base font-heading font-extrabold leading-snug text-foreground transition-colors group-hover/title:text-primary">
            {name || 'Untitled Service'}
          </h3>
        </Link>

        {/* Description */}
        {shortDescription && (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground theme-body-text opacity-85 whitespace-pre-wrap">
            {shortDescription}
          </p>
        )}

        {/* Price & CTA */}
        <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            {cardPricing.isFree ? (
              <span className="inline-flex w-fit items-center rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                {t('booking.freeService') !== 'booking.freeService'
                  ? t('booking.freeService')
                  : t('booking.free') !== 'booking.free'
                    ? t('booking.free')
                    : 'Free'}
              </span>
            ) : !cardPricing.currencyAvailable ? (
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                {locale === 'ar'
                  ? `غير متاح بـ ${cardPricing.currency}`
                  : `Unavailable (${cardPricing.currency})`}
              </span>
            ) : cardPricing.isPayOnArrival ? (
              <>
                <Price
                  doc={service}
                  currency={activeCurrency}
                  priceClassName="text-lg font-heading font-extrabold text-primary tracking-tight"
                />
                <span className="inline-flex w-fit items-center rounded-md bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  {t('booking.payOnArrival') !== 'booking.payOnArrival'
                    ? t('booking.payOnArrival')
                    : locale === 'ar'
                      ? 'الدفع عند الحضور'
                      : 'Pay on Arrival'}
                </span>
              </>
            ) : cardPricing.isDeposit ? (
              <>
                <span className="text-[10px] uppercase font-bold text-primary">
                  {depositType === 'percentage' ? (
                    `${t('booking.deposit') ?? 'Deposit'}: ${depositAmount}%`
                  ) : (
                    (() => {
                      const depRes = resolvePrice(Math.round(Number(depositAmount) || 0), {
                        targetCurrency: activeCurrency,
                        isSmallestUnit: true,
                      })
                      return (
                        <>
                          {t('booking.deposit') ?? 'Deposit'}:{' '}
                          {depRes.available ? (
                            depRes.formatted
                          ) : (
                            <Price
                              amount={Math.round(Number(depositAmount) || 0)}
                              currency={activeCurrency}
                            />
                          )}
                        </>
                      )
                    })()
                  )}
                </span>
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                  <span>{t('booking.total') ?? 'Total'}:</span>
                  <Price doc={service} currency={activeCurrency} />
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] uppercase font-bold text-muted-foreground/70 tracking-wider">
                  {t('booking.payOnline') !== 'booking.payOnline'
                    ? t('booking.payOnline')
                    : (t('booking.price') ?? 'Price')}
                </span>
                <Price
                  doc={service}
                  currency={activeCurrency}
                  priceClassName="text-lg font-heading font-extrabold text-primary tracking-tight"
                />
              </>
            )}
          </div>

          {enableBookings ? (
            cardPricing.currencyAvailable ? (
              <AsaasButton
                href={bookHref}
                variant="primary"
                size="small"
                label={t('booking.bookNow') ?? 'Book Now'}
                aria-label={
                  name
                    ? `${t('booking.bookNow') ?? 'Book Now'} — ${name}`
                    : (t('booking.bookNow') ?? 'Book Now')
                }
                icon={<CalendarCheckIcon className="size-4" />}
                iconPosition="left"
                className="shadow-md shadow-primary/20"
                dir={dir}
              />
            ) : null
          ) : (
            <AsaasButton
              href={href}
              variant="outline"
              size="small"
              label={locale === 'ar' ? 'عرض التفاصيل' : 'View'}
              aria-label={
                name
                  ? `${locale === 'ar' ? 'عرض التفاصيل' : 'View'} — ${name}`
                  : locale === 'ar'
                    ? 'عرض التفاصيل'
                    : 'View'
              }
              dir={dir}
            />
          )}
        </div>
      </div>
    </article>
  )
}

export const ServiceCard: React.FC<ServiceCardComponentProps> = (props) => {
  const Override =
    getComponentOverride('ServiceCard') ??
    getComponentOverride('serviceCard') ??
    findBlockComponent('serviceCard')
  if (Override) {
    return <Override {...props} />
  }
  return <DefaultServiceCard {...props} />
}

export default ServiceCard
