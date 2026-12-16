'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { cn, getClientSideURL } from '@/core'
import {
  AsaasButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  MediaRenderer,
} from '@/ui'
import {
  Package as PackageIcon,
  Star as StarIcon,
  StarOff,
  ShoppingCart,
  Check as CheckIcon,
  AlertCircle,
} from 'lucide-react'
import { Favourite } from '@bunyaan/payload-social/client'
import { ProductShareDialog } from '@/ecommerce/components/ProductShareDialog'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Price } from '@/ui/components/Price/Price'
import { isProductShippable } from '@/ecommerce/utils/shippable'
import {
  computeParentInventoryFromVariants,
  getMaxPurchasableQuantity,
  isInStockInventory,
  isLowStockInventory,
} from '@/ecommerce/utils/inventory'
import {
  extractPopulatedVariantOptions,
  filterActiveVariantsForProduct,
  sortVariantOptionsByDefinitionOrder,
  sortVariantsByVariantTypesOrder,
} from '@/ecommerce/utils/variantVisibility'
import { isProductSellable } from '@/ecommerce/utils/sellable'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { getComponentOverride } from '@/core/extensibility'
import { findBlockComponent } from '@/export/blocksRegistry'
import { SwatchButton } from '@/ecommerce/components/variants/SwatchButton'
import { PrimaryVariantPreview } from '@/ecommerce/components/variants/PrimaryVariantPreview'
import { VariantAttributeSelector } from '@/ecommerce/components/VariantAttributeSelector'
import type {
  VariantOptionData,
  VariantSelectionState,
  VariantTypeData,
} from '@/ecommerce/components/VariantAttributeSelector'
import { formatAmount } from '@/core/utils/formatPrice'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProductCardData {
  id: string | number
  slug?: string | null
  title?: string | null
  shortDescription?: string | null
  categories?: Array<{ id?: string | number; title?: string | null } | string> | null
  meta?: { description?: string | null } | null
  /** Number of units left in stock. null/undefined = unlimited */
  inventory?: number | null
  /** Whether the product is enabled for sale on the storefront (default true) */
  sellThisProduct?: boolean | null
  /** Whether this product uses variant-level inventory instead of product-level inventory */
  enableVariants?: boolean | null
  /** Variant documents — populated when depth >= 1 */
  variants?:
    | Array<{
        id: string | number
        title?: string | null
        inventory?: number | null
        options?: any
        image?: any
        [key: string]: any
      }>
    | {
        docs: Array<{
          id: string | number
          title?: string | null
          inventory?: number | null
          options?: any
          image?: any
          [key: string]: any
        }>
      }
    | null
  /** Array of { currency: string; price: number } objects from the plugin */
  prices?: Array<{ currency?: string; price?: number }> | null
  /** Injected by payload-social plugin */
  social?: {
    likesCount?: number
    dislikesCount?: number
    ratingsAverage?: number
    ratingsCount?: number
  } | null
  /** hero / thumbnail image — accepts any media object shape */
  thumbnail?: any
  compareAtPriceInUSD?: number | null
  compareAtPriceInEUR?: number | null
  compareAtPriceInGBP?: number | null
  compareAtPriceInSAR?: number | null
  compareAtPriceInAED?: number | null
  /** Variant type definitions with options (populated by includeVariantTypes query) */
  variantTypes?: VariantTypeData[] | { docs?: VariantTypeData[] } | null
  /** Pricing JSON populated by populatePricing hook; may contain min/minPrice for variant ranges */
  pricing?: {
    min?: number | null
    minPrice?: number | null
    currency?: string | null
    [key: string]: any
  } | null
  [key: string]: any
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function StarRating({ average, count }: { average?: number | null; count?: number | null }) {
  const rating = Math.round(average ?? 0)
  if (!count) return null
  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      {Array.from({ length: 5 }, (_, i) =>
        i < rating ? (
          <StarIcon key={i} className="size-3 fill-amber-400 text-amber-400" aria-hidden />
        ) : (
          <StarOff key={i} className="size-3 text-muted-foreground/40" aria-hidden />
        ),
      )}
      <span className="tabular-nums">({count})</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface ProductCardComponentProps {
  product: ProductCardData
  className?: string
  /** Max preview swatches/chips shown for the first variation type on multi-variation cards (default: 4) */
  maxPreviewOptions?: number
}

const DefaultProductCard: React.FC<ProductCardComponentProps> = ({
  product,
  className,
  maxPreviewOptions = 4,
}) => {
  const { slug, title, categories, meta, inventory, social, thumbnail, shortDescription } = product

  const { settings } = useAppSettings()
  const enableEcommerce = settings?.enableEcommerce !== false

  // Dynamic product URL — respects page-template configuration
  const productsUrl = usePageUrl('products')
  // Respect page-template configuration (if onSlug is empty or 'id', link with product.id)
  const customOnSlug =
    typeof (product as any)?.pageTemplate === 'object' && (product as any)?.pageTemplate?.onSlug
      ? (product as any)?.pageTemplate?.onSlug
      : null
  // Explicit null-guard: templateSlugFields may not exist before page-templates are seeded
  const templateSlugField = settings?.templateSlugFields?.products ?? null
  const targetField = customOnSlug || templateSlugField || (slug ? 'slug' : 'id')
  const identifier =
    targetField === 'id' ? String(product.id) : String(product[targetField] || slug || product.id)
  const href = `${productsUrl}/${identifier}`

  const { locale, dir, t } = useLocale()
  const { addItem, items } = useCart()
  const [, setAdded] = useState(false)
  const [selectedVariantId, setSelectedVariantId] = useState<string | number | null>(null)
  const [dialogSelectionState, setDialogSelectionState] =
    useState<VariantSelectionState | null>(null)
  const [variantError, setVariantError] = useState(false)
  const [optionsDialogOpen, setOptionsDialogOpen] = useState(false)

  const { currency: activeCurrency, resolvePrice } = useCurrency()
  const excerpt = shortDescription?.trim() ? shortDescription : meta?.description
  const hasCategories = Array.isArray(categories) && categories.length > 0

  const rawVariants: any[] = useMemo(
    () =>
      Array.isArray(product.variants)
        ? product.variants
        : Array.isArray((product.variants as any)?.docs)
          ? (product.variants as any).docs
          : [],
    [product.variants],
  )

  const rawVariantTypes: any[] = useMemo(() => {
    const raw = product.variantTypes
    if (Array.isArray(raw)) return raw
    if (raw && Array.isArray((raw as { docs?: any[] }).docs)) {
      return (raw as { docs: any[] }).docs
    }
    return []
  }, [product.variantTypes])

  const variantTypesArr: VariantTypeData[] = useMemo(
    () =>
      rawVariantTypes.filter((vt): vt is VariantTypeData => Boolean(vt && typeof vt === 'object')),
    [rawVariantTypes],
  )

  const variantDocs = useMemo(
    () =>
      sortVariantsByVariantTypesOrder(
        filterActiveVariantsForProduct(
          rawVariants.filter((v) => v && typeof v === 'object'),
          product.variantTypes,
        ),
        variantTypesArr.length > 0 ? variantTypesArr : product.variantTypes,
      ),
    [rawVariants, product.variantTypes, variantTypesArr],
  )

  const hasVariations =
    Boolean(product.enableVariants) || variantDocs.length > 0 || rawVariantTypes.length > 0
  const isSingleVariationProduct =
    hasVariations && variantDocs.length > 0 && rawVariantTypes.length <= 1
  const isMultiVariationProduct = hasVariations && !isSingleVariationProduct

  if (
    process.env.NODE_ENV === 'development' &&
    rawVariants.length > 0 &&
    typeof rawVariants[0] === 'string'
  ) {
    console.warn(
      `[ProductCard] Product "${title}" has unpopulated variants (bare IDs). ` +
        `Use depth >= 1 in your query to populate variant data for accurate inventory/pricing.`,
    )
  }

  const selectedVariant = useMemo(
    () =>
      selectedVariantId != null
        ? (variantDocs.find((v: any) => String(v.id) === String(selectedVariantId)) ?? null)
        : null,
    [variantDocs, selectedVariantId],
  )

  const resolvedPrice = resolvePrice(product)
  const activeResolvedPrice = selectedVariant
    ? resolvePrice(selectedVariant, { parentDoc: product })
    : resolvedPrice
  const isAvailableInCurrency = activeResolvedPrice.available !== false

  const effectiveInventory = useMemo(() => {
    if (!hasVariations) return inventory ?? -1
    if (selectedVariant) return selectedVariant.inventory ?? -1
    if (variantDocs.length > 0) return computeParentInventoryFromVariants(variantDocs)
    return inventory ?? -1
  }, [hasVariations, inventory, selectedVariant, variantDocs])

  const isSellable = isProductSellable(product)
  const hasInventory = isInStockInventory(effectiveInventory)
  const inStock = isSellable && hasInventory && isAvailableInCurrency
  const lowStock = inStock && isLowStockInventory(effectiveInventory)

  const targetCartItemId = selectedVariant
    ? `${product.id}_${selectedVariant.id}`
    : String(product.id)
  const cartItem = hasVariations
    ? selectedVariant
      ? items.find((i) => i.id === targetCartItemId)
      : undefined
    : items.find((i) => i.id === targetCartItemId || i.productId === String(product.id))
  const inCartQty = cartItem?.quantity ?? 0

  // Single variation attribute options (when rawVariantTypes.length === 1 and populated)
  const singleVariantType =
    isSingleVariationProduct && variantTypesArr.length === 1 ? variantTypesArr[0] : null
  const singleTypeOptions: VariantOptionData[] = useMemo(() => {
    if (!singleVariantType) return []
    return sortVariantOptionsByDefinitionOrder(
      extractPopulatedVariantOptions<VariantOptionData>(singleVariantType.options),
    )
  }, [singleVariantType])

  const matchVariantForOption = (opt: VariantOptionData) =>
    variantDocs.find((v: any) => {
      const opts = Array.isArray(v.options) ? v.options : []
      return opts.some((o: any) => {
        if (typeof o === 'string' || typeof o === 'number') {
          return String(o) === String(opt.id)
        }
        if (o && typeof o === 'object') {
          return String(o.id) === String(opt.id) || (opt.value != null && o.value === opt.value)
        }
        return false
      })
    }) ?? null

  // ── Variant-aware "From" pricing ──────────────────────────────────────────
  const pricingMeta = product.pricing
  const minPriceSmallest: number | null =
    typeof pricingMeta?.min === 'number'
      ? pricingMeta.min
      : typeof pricingMeta?.minPrice === 'number'
        ? pricingMeta.minPrice
        : null
  const pricingCurrency = (pricingMeta?.currency ?? activeCurrency ?? 'USD').toUpperCase()
  const showFromPrice =
    !selectedVariant &&
    minPriceSmallest != null &&
    pricingCurrency === activeCurrency.toUpperCase() &&
    isAvailableInCurrency

  const selectedSingleOption = useMemo(() => {
    if (!singleVariantType || !selectedVariant) return null
    return (
      singleTypeOptions.find((opt) => {
        const m = matchVariantForOption(opt)
        return m && String(m.id) === String(selectedVariant.id)
      }) ?? null
    )
  }, [singleVariantType, selectedVariant, singleTypeOptions, variantDocs])

  const displayThumbnail = resolveRenderableMedia(
    selectedVariant?.image,
    selectedSingleOption?.swatchImage,
    thumbnail,
    (product as any).gallery,
    (product as any).images,
  )
  const [clientOrigin, setClientOrigin] = useState<string>(() =>
    (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/+$/, ''),
  )
  useEffect(() => {
    const origin = getClientSideURL().replace(/\/+$/, '')
    if (origin) {
      setClientOrigin(origin)
    }
  }, [])
  const productUrl = clientOrigin ? `${clientOrigin}${href}` : href

  const dialogSelectionUnavailable = Boolean(
    dialogSelectionState &&
      dialogSelectionState.selectedCount > 0 &&
      !dialogSelectionState.hasMatchingInStockVariant,
  )
  const dialogInStock = selectedVariant
    ? isSellable && isInStockInventory(selectedVariant.inventory) && isAvailableInCurrency
    : dialogSelectionUnavailable
      ? false
      : inStock

  const handleToggleVariant = (variantId: string | number) => {
    setSelectedVariantId((prev) => (String(prev) === String(variantId) ? null : variantId))
    setVariantError(false)
  }

  const handleAddToCart = () => {
    if (!enableEcommerce || !isSellable) return

    if (isMultiVariationProduct && !selectedVariant) {
      if (optionsDialogOpen) {
        if (dialogSelectionUnavailable) {
          return
        }
        setVariantError(true)
      } else {
        setVariantError(false)
        setOptionsDialogOpen(true)
      }
      return
    }

    if (hasVariations && !selectedVariant) {
      setVariantError(true)
      return
    }

    if (!dialogInStock || !activeResolvedPrice.available) return
    const isShippable = isProductShippable(product)

    const isSub = Boolean(product.isSubscription)
    const itemInventory = selectedVariant ? selectedVariant.inventory : inventory
    addItem({
      id: targetCartItemId,
      productId: String(product.id),
      slug: identifier,
      title: title || 'Product',
      variantId: selectedVariant ? String(selectedVariant.id) : null,
      variantTitle: selectedVariant?.title ?? null,
      price: activeResolvedPrice.amountSmallest || 0,
      compareAtPrice: activeResolvedPrice.compareAtAmountSmallest,
      currency: activeResolvedPrice.currency,
      thumbnail: displayThumbnail,
      maxInventory: getMaxPurchasableQuantity(itemInventory),
      quantity: 1,
      shippable: isShippable,
      requiresShipping: isShippable,
      shippingRule: product.shippingRule ?? null,
      isSubscription: isSub,
      ...(isSub ? { subscriptionInterval: (product.subscriptionInterval as any) || 'month' } : {}),
    })
    setOptionsDialogOpen(false)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  const hasPopulatedVariantTypes =
    variantTypesArr.length > 0 &&
    variantTypesArr.some((vt) => extractPopulatedVariantOptions(vt.options).length > 0)

  return (
    <article
      className={cn(
        'group flex flex-col rounded-2xl border border-border/80 bg-card text-card-foreground shadow-sm overflow-hidden',
        'transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/40 hover:z-10',
        className,
      )}
    >
      {/* ── Thumbnail ──────────────────────────────────────────────── */}
      <Link
        href={href}
        aria-label={title || t('products.view')}
        className="relative block aspect-square w-full overflow-hidden bg-muted"
      >
        {displayThumbnail ? (
          <MediaRenderer
            src={displayThumbnail}
            alt=""
            fit="cover"
            collection="product-media"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-muted text-muted-foreground">
            <PackageIcon className="size-10 opacity-30" aria-hidden />
          </div>
        )}

        {/* Badges overlay */}
        <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-1 pointer-events-none">
          {activeResolvedPrice.hasDiscount && activeResolvedPrice.discountPercent > 0 ? (
            <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md uppercase tracking-wider">
              {locale === 'ar'
                ? `خصم ${activeResolvedPrice.discountPercent}%`
                : `Save ${activeResolvedPrice.discountPercent}%`}
            </span>
          ) : (
            <div />
          )}

          {!isSellable || (hasInventory && !isAvailableInCurrency) ? (
            <span className="rounded-full bg-destructive px-2.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wide shadow-md">
              {locale === 'ar' ? 'غير متاح' : 'Unavailable'}
            </span>
          ) : !hasInventory ? (
            <span className="rounded-full bg-destructive px-2.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wide shadow-md">
              {(t as any)('products.outOfStock') ||
                (locale === 'ar' ? 'غير متوفر' : 'Out of Stock')}
            </span>
          ) : lowStock ? (
            <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wide shadow-md">
              {locale === 'ar'
                ? `متبقي ${effectiveInventory} فقط`
                : `Only ${effectiveInventory} left`}
            </span>
          ) : null}
        </div>
      </Link>

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        {/* Categories */}
        {hasCategories && (
          <div className="flex flex-wrap gap-1.5">
            {(categories as Array<{ title?: string | null; id?: string | number } | string>)
              .slice(0, 2)
              .map((cat, i) => {
                if (!cat || typeof cat !== 'object') return null
                const catKey = cat.id != null ? `${String(cat.id)}-${i}` : `cat-${i}`
                return (
                  <span
                    key={catKey}
                    className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)',
                      color: 'var(--primary)',
                    }}
                  >
                    {cat.title ?? 'Untitled'}
                  </span>
                )
              })}
          </div>
        )}

        {/* Title */}
        <Link href={href} className="group/title">
          <h2 className="line-clamp-2 text-sm font-bold leading-snug text-foreground transition-colors group-hover/title:text-primary">
            {title}
          </h2>
        </Link>

        {/* Price & Discount — shows selected variant price, or "From X" for variant ranges */}
        {selectedVariant ? (
          <Price
            amount={activeResolvedPrice.available ? activeResolvedPrice.amountSmallest : null}
            compareAtAmount={
              activeResolvedPrice.available ? activeResolvedPrice.compareAtAmountSmallest : null
            }
            currency={activeResolvedPrice.available ? activeResolvedPrice.currency : activeCurrency}
            className="pt-0.5"
            priceClassName="text-base font-extrabold text-primary"
          />
        ) : showFromPrice ? (
          <div className="inline-flex flex-wrap items-baseline gap-1 pt-0.5">
            <span className="text-xs font-medium text-muted-foreground">
              {locale === 'ar' ? 'من' : 'From'}
            </span>
            <span className="text-base font-extrabold text-primary">
              {formatAmount(minPriceSmallest!, pricingCurrency)}
            </span>
          </div>
        ) : (
          <Price
            doc={product}
            currency={activeCurrency}
            className="pt-0.5"
            priceClassName="text-base font-extrabold text-primary"
          />
        )}

        {/* Variation Selector: interactive when 1 variation axis, first-type preview for 2+ axes */}
        {isSingleVariationProduct ? (
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-lg transition-colors',
              variantError &&
                !selectedVariant &&
                'border border-destructive/60 bg-destructive/5 p-2',
            )}
          >
            {singleVariantType && singleTypeOptions.length > 0 ? (
              <>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {singleVariantType.label}:{' '}
                  {selectedVariant && (
                    <span className="font-normal text-foreground">
                      {singleTypeOptions.find((opt) => {
                        const m = matchVariantForOption(opt)
                        return m && String(m.id) === String(selectedVariant.id)
                      })?.label || selectedVariant.title}
                    </span>
                  )}
                </span>

                {singleVariantType.displayType === 'dropdown' ? (
                  <select
                    value={selectedVariant ? String(selectedVariant.id) : ''}
                    onChange={(e) => {
                      setSelectedVariantId(e.target.value || null)
                      setVariantError(false)
                    }}
                    className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground"
                    aria-label={singleVariantType.label}
                  >
                    <option value="">
                      {locale === 'ar'
                        ? `اختر ${singleVariantType.label}...`
                        : `Select ${singleVariantType.label}...`}
                    </option>
                    {singleTypeOptions.map((opt, idx) => {
                      const matched = matchVariantForOption(opt)
                      const vPrice = matched
                        ? resolvePrice(matched, { parentDoc: product })
                        : { available: false }
                      const vInStock =
                        matched != null &&
                        isInStockInventory(matched.inventory) &&
                        vPrice.available !== false
                      if (!matched) return null
                      const optKey =
                        opt.id != null
                          ? `${String(opt.id)}-${idx}`
                          : `${String(opt.value ?? matched.id ?? 'opt')}-${idx}`
                      return (
                        <option key={optKey} value={String(matched.id)} disabled={!vInStock}>
                          {opt.label}
                          {!vInStock ? (locale === 'ar' ? ' (غير متوفر)' : ' (Out of stock)') : ''}
                        </option>
                      )
                    })}
                  </select>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {singleTypeOptions.map((opt, idx) => {
                      const matched = matchVariantForOption(opt)
                      const vPrice = matched
                        ? resolvePrice(matched, { parentDoc: product })
                        : { available: false }
                      const vInStock =
                        matched != null &&
                        isInStockInventory(matched.inventory) &&
                        vPrice.available !== false
                      const isSel =
                        matched != null && String(selectedVariantId) === String(matched.id)
                      const optKey =
                        opt.id != null
                          ? `${String(opt.id)}-${idx}`
                          : `${String(opt.value ?? 'opt')}-${idx}`
                      return (
                        <SwatchButton
                          key={optKey}
                          option={opt}
                          displayType={singleVariantType.displayType || 'text'}
                          selected={isSel}
                          disabled={!matched}
                          outOfStock={matched != null && !vInStock}
                          onClick={() => {
                            if (matched) handleToggleVariant(matched.id)
                          }}
                          size="sm"
                        />
                      )
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {variantDocs.map((v: any, idx: number) => {
                  const vPrice = resolvePrice(v, { parentDoc: product })
                  const vInStock = isInStockInventory(v.inventory) && vPrice.available !== false
                  const isSel = v?.id != null && String(selectedVariantId) === String(v.id)
                  const variantKey = v?.id != null ? `${String(v.id)}-${idx}` : `variant-${idx}`
                  return (
                    <button
                      key={variantKey}
                      type="button"
                      disabled={!vInStock}
                      onClick={() => handleToggleVariant(v.id)}
                      className={cn(
                        'rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
                        isSel
                          ? 'border-primary bg-primary/10 text-primary'
                          : vInStock
                            ? 'border-border bg-background text-foreground hover:border-primary/60'
                            : 'border-dashed border-border opacity-50 cursor-not-allowed text-muted-foreground',
                      )}
                    >
                      {v.title || String(v.id ?? '')}
                    </button>
                  )
                })}
              </div>
            )}

            {variantError && !selectedVariant && (
              <p
                role="alert"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive"
              >
                <AlertCircle className="size-3 shrink-0" aria-hidden />
                <span>
                  {locale === 'ar'
                    ? 'يجب اختيار الخيار أولاً قبل الإضافة للسلة'
                    : 'Please select a variation before adding to cart'}
                </span>
              </p>
            )}
          </div>
        ) : (
          isMultiVariationProduct && (
            <PrimaryVariantPreview
              variantTypes={variantTypesArr}
              maxOptions={maxPreviewOptions}
              onOptionClick={variantDocs.length > 0 ? () => setOptionsDialogOpen(true) : undefined}
              moreLabel={(count) => (locale === 'ar' ? `+${count} المزيد` : `+${count} more`)}
            />
          )
        )}

        {/* Star rating */}
        <StarRating average={social?.ratingsAverage} count={social?.ratingsCount} />

        {/* Excerpt */}
        {excerpt && (
          <p className="line-clamp-2 flex-1 text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap">
            {excerpt}
          </p>
        )}

        {/* ── Footer: wishlist + share ─────────── */}
        <div className="mt-auto flex items-center justify-end gap-1.5 border-t border-border pt-2">
          <ProductShareDialog
            productId={product.id}
            title={title || 'Product'}
            url={productUrl}
            className="h-[26px] px-1.5 py-1 [&_svg]:size-3.5"
          />
          <Favourite
            targetCollection="products"
            targetDoc={String(product.id)}
            className={cn(
              'inline-flex items-center !gap-1 !rounded-md !px-2 !py-1 !text-[11px] !leading-none font-medium whitespace-nowrap',
              '!h-[26px] border border-border bg-card text-muted-foreground',
              'transition-colors hover:bg-muted hover:text-foreground',
              'dark:border-white/30 dark:bg-card/90 dark:text-white dark:hover:border-white/60 dark:hover:bg-white/10 dark:hover:text-white',
              '[&_svg]:!size-3',
            )}
            style={
              {
                padding: '0.2rem 0.5rem',
                fontSize: '11px',
                lineHeight: 1,
                gap: '0.25rem',
                height: '26px',
                '--social-favourite-active': '#f43f5e',
                '--social-favourite-inactive': 'currentColor',
                '--social-radius': '0.375rem',
              } as any
            }
          />
        </div>

        {/* CTA — Uniform 'View' link + interactive 'Add to Cart' action (opens quick option selection for multi-variation products). */}
        <div className="flex gap-2">
          <AsaasButton
            href={href}
            variant="outline"
            size="small"
            label={t('products.view')}
            aria-label={title ? `${t('products.view')} — ${title}` : t('products.view')}
            className="flex-1"
            dir={dir}
          />
          {inStock && enableEcommerce && (
            <AsaasButton
              onClick={handleAddToCart}
              variant={inCartQty > 0 ? 'secondary' : 'primary'}
              size="small"
              label={
                inCartQty > 0
                  ? t('cart.inCart').replace('{count}', String(inCartQty))
                  : t('products.addToCart')
              }
              aria-label={
                inCartQty > 0
                  ? t('cart.inCart').replace('{count}', String(inCartQty))
                  : t('products.addToCart')
              }
              icon={
                inCartQty > 0 ? (
                  <CheckIcon className="size-4 text-emerald-500" aria-hidden />
                ) : (
                  <ShoppingCart className="size-4" aria-hidden />
                )
              }
              iconPosition="left"
              className="shrink-0"
              dir={dir}
            />
          )}
        </div>
      </div>

      {optionsDialogOpen && isMultiVariationProduct && (
        <Dialog
          open={optionsDialogOpen}
          onOpenChange={(open) => {
            setOptionsDialogOpen(open)
            if (!open) {
              setVariantError(false)
              setDialogSelectionState(null)
            }
          }}
        >
          <DialogContent className="sm:max-w-md" dir={dir}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-foreground">{title}</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {t('products.selectOption')}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-1">
              <Price
                amount={activeResolvedPrice.available ? activeResolvedPrice.amountSmallest : null}
                compareAtAmount={
                  activeResolvedPrice.available
                    ? activeResolvedPrice.compareAtAmountSmallest
                    : null
                }
                currency={
                  activeResolvedPrice.available ? activeResolvedPrice.currency : activeCurrency
                }
                priceClassName="text-lg font-extrabold text-primary"
              />

              {variantDocs.length > 0 ? (
                hasPopulatedVariantTypes ? (
                  <VariantAttributeSelector
                    variantTypes={variantTypesArr}
                    variants={variantDocs}
                    selectedVariantId={selectedVariantId}
                    onVariantSelect={(valId) => {
                      setSelectedVariantId(valId)
                      if (valId != null) setVariantError(false)
                    }}
                    onSelectionStateChange={setDialogSelectionState}
                  />
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {variantDocs.map((v: any, idx: number) => {
                      const vPrice = resolvePrice(v, { parentDoc: product })
                      const vInStock = isInStockInventory(v.inventory) && vPrice.available !== false
                      const isSel = v?.id != null && String(selectedVariantId) === String(v.id)
                      const variantKey = v?.id != null ? `${String(v.id)}-${idx}` : `variant-${idx}`
                      return (
                        <button
                          key={variantKey}
                          type="button"
                          disabled={!vInStock}
                          onClick={() => handleToggleVariant(v.id)}
                          className={cn(
                            'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                            isSel
                              ? 'border-primary bg-primary/10 text-primary'
                              : vInStock
                                ? 'border-border bg-background text-foreground hover:border-primary/60'
                                : 'border-dashed border-border opacity-50 cursor-not-allowed text-muted-foreground',
                          )}
                        >
                          {v.title || String(v.id ?? '')}
                        </button>
                      )
                    })}
                  </div>
                )
              ) : (
                <p className="text-xs text-muted-foreground">{t('products.optionsUnavailable')}</p>
              )}

              {(selectedVariant || dialogSelectionUnavailable) && !dialogInStock && (
                <p
                  role="status"
                  className="inline-flex w-fit items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive"
                >
                  {t('products.outOfStock') || (locale === 'ar' ? 'غير متوفر' : 'Out of Stock')}
                </p>
              )}

              {variantError && !selectedVariant && (
                <p
                  role="alert"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                >
                  <AlertCircle className="size-3.5 shrink-0" aria-hidden />
                  <span>{t('products.selectVariationPrompt')}</span>
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <AsaasButton
                  onClick={handleAddToCart}
                  variant={inCartQty > 0 ? 'secondary' : 'primary'}
                  size="small"
                  disabled={
                    variantDocs.length === 0 ||
                    Boolean((selectedVariant || dialogSelectionUnavailable) && !dialogInStock)
                  }
                  label={
                    (selectedVariant || dialogSelectionUnavailable) && !dialogInStock
                      ? t('products.outOfStock') || (locale === 'ar' ? 'غير متوفر' : 'Out of Stock')
                      : inCartQty > 0
                        ? t('cart.inCart').replace('{count}', String(inCartQty))
                        : t('products.addToCart')
                  }
                  icon={<ShoppingCart className="size-4" aria-hidden />}
                  iconPosition="left"
                  className="flex-1"
                  dir={dir}
                />
                <AsaasButton
                  href={href}
                  variant="outline"
                  size="small"
                  label={t('products.viewDetails')}
                  className="shrink-0"
                  dir={dir}
                />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </article>
  )
}

export const ProductCard: React.FC<ProductCardComponentProps> = (props) => {
  const Override =
    getComponentOverride('ProductCard') ??
    getComponentOverride('productCard') ??
    findBlockComponent('productCard')
  if (Override) {
    return <Override {...props} />
  }
  return <DefaultProductCard {...props} />
}

export default ProductCard
