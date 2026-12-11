'use client'

import React, { useMemo, useState } from 'react'
import {
  Truck,
  Globe,
  Clock as ClockIcon,
  Search as SearchIcon,
  Sparkles,
  Info as InfoIcon,
  PackageX,
  MapPin,
  CheckCircle2,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { getCountryByCode, formatAmount, toSmallestUnit, cn } from '@/core'
import { CountryFlag } from '@/ui/components/CountryFlag'
import { resolveDeliveryMethodPricing } from '@/ecommerce/utils/shippingRates'
import {
  type SingleProductProps,
  isProductShippable,
} from '@/ecommerce/blocks/single-product/SingleProduct'

interface ProductShippingDetailsProps {
  product: SingleProductProps
  shippingZones?: any[]
  className?: string
}

interface ResolvedCountryItem {
  code: string
  name: string
  flagCode?: string | null
}

export const ProductShippingDetails: React.FC<ProductShippingDetailsProps> = ({
  product,
  shippingZones = [],
  className,
}) => {
  const { t, locale, dir, currency: activeCurrency } = useLocale()
  const [searchQuery, setSearchQuery] = useState('')

  const curr = (activeCurrency || 'USD').toUpperCase()

  // 1. Determine if product is shippable
  const isShippable = isProductShippable(product)

  // 2. Check for special delivery method configured on the product
  const specialDelivery = useMemo(() => {
    if (!isShippable) return null

    if (product.hasSpecialDelivery) {
      const isFree = product.specialDeliveryType === 'free'
      const price = isFree ? 0 : Number(product.specialDeliveryPrice) || 0
      const smallest = toSmallestUnit(price, curr)
      return {
        title:
          product.specialDeliveryTitle ||
          (isFree
            ? t('products.freeDeliveryOffer', 'Complimentary Free Delivery')
            : t('products.specialDelivery', 'Special Product Delivery')),
        estimatedDays: product.specialDeliveryDays || undefined,
        pricingType: isFree ? ('free' as const) : ('flat' as const),
        price,
        formattedPrice: isFree
          ? t('checkout.freeShippingBadge', 'FREE')
          : formatAmount(smallest, curr),
        description: product.specialDeliveryDescription || undefined,
        isExclusive: Boolean(product.specialDeliveryExclusive),
      }
    }

    if (product.specialDeliveryMethod && typeof product.specialDeliveryMethod === 'object') {
      const m = product.specialDeliveryMethod
      const isFree = m.pricingType === 'free' || m.price === 0
      const price = isFree ? 0 : Number(m.price) || 0
      const smallest = toSmallestUnit(price, curr)
      return {
        title: m.title || t('products.specialDelivery', 'Special Delivery'),
        estimatedDays: m.estimatedDays || undefined,
        pricingType: isFree ? ('free' as const) : ('flat' as const),
        price,
        formattedPrice: isFree
          ? t('checkout.freeShippingBadge', 'FREE')
          : formatAmount(smallest, curr),
        description: m.description || undefined,
        isExclusive: Boolean(m.isExclusive),
      }
    }

    return null
  }, [product, isShippable, curr, t])

  // 3. Resolve excluded and allowed zones
  const excludedZoneIds = useMemo(() => {
    if (!Array.isArray(product.excludedShippingZones)) return new Set<string>()
    return new Set(
      product.excludedShippingZones.map((z: any) =>
        typeof z === 'object' && z !== null ? String(z.id) : String(z),
      ),
    )
  }, [product.excludedShippingZones])

  // 4. Filter applicable zones for this product
  const applicableZones = useMemo(() => {
    if (!isShippable) return []
    // If product has an exclusive special delivery method, standard zone shipping is skipped
    if (specialDelivery?.isExclusive) return []

    let zones = Array.isArray(shippingZones)
      ? shippingZones.filter((z) => z && z.enabled !== false)
      : []

    // Exclude any zones explicitly blacklisted for this product
    if (excludedZoneIds.size > 0) {
      zones = zones.filter((z) => !excludedZoneIds.has(String(z.id)))
    }

    // If product has custom allowed shipping zones configured
    if (product.shippingRule === 'custom' && Array.isArray(product.allowedShippingZones)) {
      const allowedIds = new Set(
        product.allowedShippingZones.map((z: any) =>
          typeof z === 'object' && z !== null ? String(z.id) : String(z),
        ),
      )
      zones = zones.filter((z) => allowedIds.has(String(z.id)))
    }

    // Filter methods within each zone to only enabled ones
    return zones
      .map((zone) => ({
        ...zone,
        activeMethods: Array.isArray(zone.methods)
          ? zone.methods.filter((m: any) => m && m.enabled !== false)
          : [],
      }))
      .filter((zone) => zone.activeMethods.length > 0)
  }, [
    shippingZones,
    isShippable,
    product.shippingRule,
    product.allowedShippingZones,
    excludedZoneIds,
    specialDelivery?.isExclusive,
  ])

  // Helper: Resolve country info
  const resolveCountry = (code: string): ResolvedCountryItem => {
    const isGlobal = code === '*' || code === 'all'
    if (isGlobal) {
      return {
        code: '*',
        name: t('products.allOtherCountries') || 'Rest of the World (All other countries)',
        flagCode: null,
      }
    }
    const country = getCountryByCode(code)
    const name = country?.label?.[locale as 'en' | 'ar'] || country?.label?.en || code.toUpperCase()
    return {
      code: country?.flagCode ? country.flagCode.toUpperCase() : code.toUpperCase(),
      name,
      flagCode: country?.flagCode || (code.length === 2 ? code.toLowerCase() : null),
    }
  }

  // 5. Filter zones and countries based on search query
  const filteredZones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return applicableZones

    return applicableZones.filter((zone) => {
      // Check zone name
      if (zone.name?.toLowerCase().includes(q)) return true

      // Check zone methods
      const methodMatch = zone.activeMethods.some((m: any) => m.title?.toLowerCase().includes(q))
      if (methodMatch) return true

      // Check countries
      if (zone.zoneType === 'rest_of_world' || zone.countries?.includes('*')) {
        const globalLabel = (t('products.allOtherCountries') || 'Rest of the World').toLowerCase()
        if (globalLabel.includes(q) || 'international'.includes(q) || 'global'.includes(q)) {
          return true
        }
      }

      if (Array.isArray(zone.countries)) {
        return zone.countries.some((c: string) => {
          const info = resolveCountry(c)
          return info.code.toLowerCase().includes(q) || info.name.toLowerCase().includes(q)
        })
      }

      return false
    })
  }, [applicableZones, searchQuery, locale, t])

  // ── EMPTY STATE ────────────────────────────────────────────────────────────
  if (!specialDelivery && (!isShippable || applicableZones.length === 0)) {
    return (
      <div
        dir={dir}
        className={cn(
          'flex flex-col items-center justify-center py-14 px-4 text-center rounded-2xl border border-dashed border-border bg-muted/20 animate-in fade-in duration-200',
          className,
        )}
      >
        <div className="size-12 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground mb-3 shadow-xs">
          <PackageX className="size-6 opacity-60" />
        </div>
        <p className="font-bold text-foreground text-sm">
          {t('products.noShippingDetails') || 'No shipping details available'}
        </p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm leading-relaxed">
          {excludedZoneIds.size > 0
            ? t('products.shippingExcludedForProduct') ||
              'This product has specific shipping restrictions and is not available for standard delivery.'
            : t('products.noShippingDetailsDesc') ||
              'No shipping zones or delivery methods are available for this product at this time.'}
        </p>
      </div>
    )
  }

  return (
    <div dir={dir} className={cn('flex flex-col gap-6', className)}>
      {/* ── Special Delivery Method Banner (if configured) ──────────────── */}
      {specialDelivery && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 md:p-6 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
                <Sparkles className="size-4" />
              </span>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                  {specialDelivery.isExclusive
                    ? t('products.exclusiveShipping', 'Exclusive Product Delivery')
                    : t('products.specialShipping', 'Special Product Delivery Method')}
                </span>
                <h4 className="text-base font-bold text-foreground leading-snug">
                  {specialDelivery.title}
                </h4>
              </div>
            </div>

            <span
              className={cn(
                'inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shrink-0',
                specialDelivery.pricingType === 'free'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                  : 'bg-primary/10 text-primary border border-primary/20',
              )}
            >
              {specialDelivery.formattedPrice}
            </span>
          </div>

          {specialDelivery.estimatedDays && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1">
              <ClockIcon className="size-3.5 text-primary/70 shrink-0" />
              <span>
                {t('products.estimatedDelivery', 'Estimated delivery:')}{' '}
                <strong className="text-foreground">{specialDelivery.estimatedDays}</strong>
              </span>
            </div>
          )}

          {specialDelivery.description && (
            <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {specialDelivery.description}
            </p>
          )}

          {specialDelivery.isExclusive && (
            <div className="flex items-center gap-2 rounded-xl bg-background/60 p-3 text-xs text-muted-foreground border border-border/50">
              <InfoIcon className="size-4 text-primary shrink-0" />
              <span>
                {t(
                  'products.exclusiveShippingNotice',
                  'This product ships exclusively using this delivery method.',
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Search & Filter Input (for standard zone methods) ─────────────── */}
      {!specialDelivery?.isExclusive && applicableZones.length > 0 && (
        <>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <SearchIcon className="absolute top-1/2 -translate-y-1/2 size-4 text-muted-foreground ltr:left-3 rtl:right-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  t('products.searchCountryPlaceholder') || 'Search destination country...'
                }
                className="w-full h-10 rounded-xl border border-border bg-card px-9 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Truck className="size-4 text-primary shrink-0" />
              <span>
                {applicableZones.length} {t('products.allShippingZones') || 'Shipping Destinations'}
              </span>
            </div>
          </div>

          {/* ── No Search Results ────────────────────────────────────────────── */}
          {filteredZones.length === 0 && (
            <div className="py-10 text-center rounded-2xl border border-dashed border-border bg-muted/10">
              <p className="text-xs font-semibold text-muted-foreground">
                {t('products.noResults') || 'No shipping options found matching your search.'}
              </p>
            </div>
          )}

          {/* ── Zones Grid ──────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 gap-5">
            {filteredZones.map((zone) => {
              const isRestOfWorld =
                zone.zoneType === 'rest_of_world' || zone.countries?.includes('*')

              const countryItems: ResolvedCountryItem[] = isRestOfWorld
                ? [
                    {
                      code: '*',
                      name:
                        t('products.allOtherCountries') ||
                        'Rest of the World (All other countries)',
                      flagCode: null,
                    },
                  ]
                : Array.isArray(zone.countries)
                  ? zone.countries.map((c: string) => resolveCountry(c))
                  : []

              return (
                <div
                  key={zone.id || zone.slug || zone.name}
                  className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-2xs transition-all hover:border-primary/40 flex flex-col gap-4"
                >
                  {/* Zone Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                        {isRestOfWorld ? (
                          <Globe className="size-4" />
                        ) : (
                          <MapPin className="size-4" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-sm sm:text-base text-foreground leading-snug">
                          {zone.name}
                        </h3>
                        <p className="text-[11px] text-muted-foreground">
                          {t('products.shipsTo') || 'Ships to'}:{' '}
                          {isRestOfWorld
                            ? t('products.allOtherCountries') || 'Global Destination'
                            : `${countryItems.length} ${countryItems.length === 1 ? 'country' : 'countries'}`}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border/50 uppercase tracking-wider">
                      {zone.zoneType === 'rest_of_world' ? 'Global' : zone.zoneType || 'Regional'}
                    </span>
                  </div>

                  {/* Covered Countries Chips */}
                  {!isRestOfWorld && countryItems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {countryItems.map((country: ResolvedCountryItem) => (
                        <span
                          key={country.code}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2 py-1 text-xs text-foreground/90 font-medium"
                        >
                          {country.flagCode ? (
                            <CountryFlag
                              flagCode={country.flagCode}
                              alt={country.name}
                              width={18}
                              height={13}
                            />
                          ) : (
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {country.code}
                            </span>
                          )}
                          <span>{country.name}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Delivery Methods List */}
                  <div className="flex flex-col gap-2.5 pt-2">
                    {zone.activeMethods.map((method: any) => {
                      const pricing = resolveDeliveryMethodPricing({
                        method,
                        currency: curr,
                        locale,
                      })

                      return (
                        <div
                          key={method.code || method.title}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3.5 transition-all hover:bg-muted/40"
                        >
                          <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-background text-primary shadow-2xs shrink-0">
                              <Truck className="size-3.5" />
                            </span>
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold text-sm text-foreground">
                                  {method.title}
                                </h4>
                                {pricing.isFree && (
                                  <span className="rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 text-[10px] border border-emerald-500/20">
                                    {t('checkout.freeShippingBadge', 'FREE')}
                                  </span>
                                )}
                              </div>
                              {method.description && (
                                <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                                  {method.description}
                                </p>
                              )}
                              {method.estimatedDays && (
                                <p className="flex items-center gap-1 text-[11px] text-muted-foreground/80">
                                  <ClockIcon className="size-3" />
                                  <span>{method.estimatedDays}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 border-border/40 pt-2 sm:pt-0">
                            <span
                              className={cn(
                                'text-sm font-bold',
                                pricing.isFree ? 'text-emerald-600' : 'text-foreground',
                              )}
                            >
                              {pricing.formattedCost}
                            </span>

                            {pricing.formattedThreshold && (
                              <span className="text-[10px] text-muted-foreground font-medium">
                                {(t('products.freeAboveThreshold') || 'Free over {amount}').replace(
                                  '{amount}',
                                  pricing.formattedThreshold,
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

export default ProductShippingDetails
