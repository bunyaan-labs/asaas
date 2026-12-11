'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useSession } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { Price } from '@/ui/components/Price/Price'
import { AsaasButton, MediaRenderer } from '@/ui'
import { RatingSummary, Favourite } from '@bunyaan/payload-social/client'
import { Heart, ShoppingCart, Package, Loader2, Check } from 'lucide-react'
import { cn } from '@/core'
import { getUserFavouritesAction } from '@/ecommerce/actions/userFavourites.action'
import type { FavouriteProductItem } from '@/ecommerce/services/userFavourites.service'
import { isProductShippable } from '@/ecommerce/utils/shippable'
import { isProductSellable } from '@/ecommerce/utils/sellable'
import { getMaxPurchasableQuantity } from '@/ecommerce/utils/inventory'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { SwatchButton } from '@/ecommerce/components/variants/SwatchButton'
import { formatAmount } from '@/core/utils/formatPrice'
import type {
  VariantOptionData,
  VariantTypeData,
} from '@/ecommerce/components/VariantAttributeSelector'
import {
  extractPopulatedVariantOptions,
  sortVariantOptionsByDefinitionOrder,
} from '@/ecommerce/utils/variantVisibility'

export interface FavouriteProductsClientProps {
  bannerNode?: React.ReactNode
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  layout?: 'grid' | 'list'
  columns?: '2' | '3' | '4'
  showAddToCart?: boolean
  showRating?: boolean
  alternateBgColor?: boolean
}

export const FavouriteProductsClient: React.FC<FavouriteProductsClientProps> = ({
  bannerNode,
  titleNode,
  subtitleNode,
  layout = 'grid',
  columns = '3',
  showAddToCart = true,
  showRating = true,
  alternateBgColor = false,
}) => {
  const { data: session, isPending: sessionLoading } = useSession()
  const { t, dir, locale, formatCurrency } = useLocale()
  const { currency: activeCurrency, resolvePrice } = useCurrency()
  const { addItem: addCartItem } = useCart()
  const isRtl = dir === 'rtl'
  const productsUrl = usePageUrl('products')

  const [products, setProducts] = useState<FavouriteProductItem[]>([])
  const [loading, setLoading] = useState(true)
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({})

  // Load favourites
  const loadFavourites = useCallback(async () => {
    if (!session?.user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await getUserFavouritesAction({ locale })
      if (res.success) {
        setProducts(res.products || [])
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false)
    }
  }, [session?.user, locale])

  useEffect(() => {
    loadFavourites()
  }, [loadFavourites])

  // Listen to live social settings or interaction changes
  useEffect(() => {
    const handleSync = () => {
      void loadFavourites()
    }
    window.addEventListener('social-settings-changed', handleSync)
    return () => {
      window.removeEventListener('social-settings-changed', handleSync)
    }
  }, [loadFavourites])

  // Add to Cart handler (blocked when product is not sellable or requires variation selection)
  const handleAddToCart = (product: FavouriteProductItem) => {
    const pAny = product as any
    if (!isProductSellable(pAny)) return
    const hasVariations =
      Boolean(pAny.enableVariants) ||
      (Array.isArray(pAny.variants) && pAny.variants.length > 0) ||
      (Array.isArray(pAny.variants?.docs) && pAny.variants.docs.length > 0)
    if (hasVariations) return

    const resolved = resolvePrice(product)
    if (!resolved.available) return

    const isShippable = isProductShippable(pAny)

    const isSub = Boolean(pAny.isSubscription)
    addCartItem({
      id: product.id,
      productId: product.id,
      title: product.title,
      price: resolved.amountSmallest || 0,
      compareAtPrice: resolved.compareAtAmountSmallest,
      currency: resolved.currency || activeCurrency,
      maxInventory: getMaxPurchasableQuantity(product.inventory),
      quantity: 1,
      thumbnail: resolveRenderableMedia(
        product.thumbnail,
        (product as any).gallery,
        (product as any).images,
      ),
      slug: product.slug || product.id,
      shippable: isShippable,
      requiresShipping: isShippable,
      shippingRule: pAny.shippingRule ?? null,
      isSubscription: isSub,
      ...(isSub ? { subscriptionInterval: pAny.subscriptionInterval || 'month' } : {}),
    })

    setAddedIds((prev) => ({ ...prev, [product.id]: true }))
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }))
    }, 2000)
  }

  // Remove item immediately from UI when unfavourited
  const handleRemoveItem = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id))
  }

  // Columns class resolution
  const gridColsClass =
    columns === '2'
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === '4'
        ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'

  // ── Per-product derived metadata ─────────────────────────────────────────
  // Extracted into a helper so we don't duplicate the same extraction logic
  // inside both the list and grid .map() callbacks.
  const deriveProductMeta = (product: FavouriteProductItem) => {
    const productUrl = `${productsUrl}/${product.slug || product.id}`
    const isAdded = !!addedIds[product.id]
    const resolved = resolvePrice(product)
    const pAny = product as any
    const isSellable = isProductSellable(pAny)
    const hasStock = product.inStock !== false
    const isAvailableInCurrency = resolved.available !== false
    const inStock = isSellable && hasStock && isAvailableInCurrency
    const unavailableBadgeText =
      !isSellable || (hasStock && !isAvailableInCurrency)
        ? locale === 'ar'
          ? `غير متاح (${activeCurrency})`
          : `Unavailable (${activeCurrency})`
        : locale === 'ar'
          ? 'غير متوفر'
          : 'Out of Stock'
    const hasVariations =
      Boolean(pAny.enableVariants) ||
      (Array.isArray(pAny.variants) && pAny.variants.length > 0) ||
      (Array.isArray(pAny.variants?.docs) && pAny.variants.docs.length > 0)

    // Variant-aware "From" pricing.
    // ⚠️ DEV NOTE: 'From' pricing requires depth >= 1 on the products query so
    // that variant documents are populated objects (not bare IDs). The populatePricing
    // hook sets pricing.min only on populated variants; depth-0 queries silently
    // suppress this badge. userFavourites.service.ts currently uses depth: 2 ✓
    const pricingMeta = (product as any).pricing
    const minPriceSmallest: number | null =
      typeof pricingMeta?.min === 'number'
        ? pricingMeta.min
        : typeof pricingMeta?.minPrice === 'number'
          ? pricingMeta.minPrice
          : null
    const pricingCurrency = (pricingMeta?.currency ?? activeCurrency ?? 'USD').toUpperCase()
    const showFromPrice =
      minPriceSmallest != null &&
      pricingCurrency === activeCurrency.toUpperCase() &&
      isAvailableInCurrency

    // Color swatch preview (read-only, up to 4 swatches).
    // ⚠️ DEV NOTE: swatches render only when variantTypes are populated (query depth >= 1).
    // userFavourites.service.ts currently uses depth: 2 ✓
    const variantTypesArr: VariantTypeData[] = Array.isArray((product as any).variantTypes)
      ? (product as any).variantTypes
      : Array.isArray((product as any).variantTypes?.docs)
        ? (product as any).variantTypes.docs
        : []
    const colorType = variantTypesArr.find((vt) => vt.displayType === 'color')
    const colorOptsArr: VariantOptionData[] = colorType
      ? sortVariantOptionsByDefinitionOrder(
          extractPopulatedVariantOptions<VariantOptionData>(colorType.options),
        )
      : []
    const displayColorOpts = colorOptsArr.slice(0, 4)
    const extraColorCount = colorOptsArr.length - displayColorOpts.length

    return {
      productUrl,
      isAdded,
      resolved,
      inStock,
      unavailableBadgeText,
      hasVariations,
      minPriceSmallest,
      pricingCurrency,
      showFromPrice,
      displayColorOpts,
      extraColorCount,
    }
  }

  // ── Loading Guard ─────────────────────────────────────────────────────────
  // Note: Authentication check is handled by the server component wrapper
  // (FavouritesListBlock). This client component renders only for authenticated users.
  if (sessionLoading || loading) {
    return (
      <section
        className={cn(
          'py-12 sm:py-16 transition-colors',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
        dir={dir}
      >
        <div className="container mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحميل قائمة مفضلاتك...' : 'Loading your wishlist...'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className={cn(
        'py-12 sm:py-16 transition-colors',
        alternateBgColor ? 'theme-alt-bg' : 'bg-background',
      )}
      dir={dir}
    >
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        {bannerNode}
        {/* ── Title and Subtitle ──────────────────────────────────────────── */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            {titleNode || (
              <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
                {locale === 'ar' ? 'قائمة مفضلاتي' : 'My Favourite Products'}
              </h2>
            )}
            {subtitleNode || (
              <p className="mt-2 text-sm sm:text-base text-muted-foreground">
                {locale === 'ar'
                  ? 'استعرض المنتجات التي قمت بحفظها في قائمة رغباتك وأضفها لسلة التسوق بنقرة واحدة.'
                  : 'Browse items saved to your personal wishlist and add them directly to your shopping cart.'}
              </p>
            )}
          </div>

          {products.length > 0 && (
            <div className="text-xs font-bold text-muted-foreground">
              {locale === 'ar'
                ? `${products.length} منتجات محفوظة`
                : `${products.length} saved item(s)`}
            </div>
          )}
        </div>

        {/* ── Products Display ────────────────────────────────────────────── */}
        {loading ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحديث المنتجات...' : 'Refreshing wishlist...'}
            </p>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm flex flex-col items-center gap-5">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Heart className="size-8 opacity-40" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">
                {locale === 'ar'
                  ? 'قائمة مفضلاتك فارغة حالياً'
                  : 'Your wishlist is currently empty'}
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground max-w-md">
                {locale === 'ar'
                  ? 'لم تقم بحفظ أي منتج حتى الآن. اضغط على أيقونة القلب على أي منتج أثناء التصفح لحفظه هنا.'
                  : 'You have not favorited any items yet. Click the heart icon on any product to save it here for later.'}
              </p>
            </div>
            <AsaasButton
              href={productsUrl}
              variant="primary"
              size="medium"
              label={locale === 'ar' ? 'استكشف المنتجات' : 'Browse Products'}
              dir={dir}
            />
          </div>
        ) : layout === 'list' ? (
          /* ── List Layout ── */
          <div className="space-y-4">
            {products.map((product) => {
              const {
                productUrl,
                isAdded,
                resolved,
                inStock,
                unavailableBadgeText,
                hasVariations,
                minPriceSmallest,
                pricingCurrency,
                showFromPrice,
                displayColorOpts,
                extraColorCount,
              } = deriveProductMeta(product)

              return (
                <div
                  key={product.id}
                  className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5 transition-all hover:border-border/80 hover:shadow-md"
                >
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <Link
                      href={productUrl}
                      className="size-20 rounded-xl bg-muted overflow-hidden shrink-0 block border border-border"
                    >
                      {(() => {
                        const thumbSrc = resolveRenderableMedia(
                          product.thumbnail,
                          (product as any).gallery,
                          (product as any).images,
                        )
                        return thumbSrc ? (
                          <MediaRenderer
                            src={thumbSrc}
                            collection="product-media"
                            className="size-full object-cover transition-transform hover:scale-105"
                          />
                        ) : (
                          <div className="size-full flex items-center justify-center text-muted-foreground">
                            <Package className="size-6 opacity-40" />
                          </div>
                        )
                      })()}
                    </Link>

                    <div>
                      <Link
                        href={productUrl}
                        className="text-base font-bold text-foreground hover:text-primary transition-colors line-clamp-1"
                      >
                        {product.title}
                      </Link>
                      {product.shortDescription && (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 max-w-md whitespace-pre-wrap">
                          {product.shortDescription}
                        </p>
                      )}
                      {/* Color swatch preview — read-only, up to 4 swatches */}
                      {displayColorOpts.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          {displayColorOpts.map((opt) => (
                            <SwatchButton
                              key={opt.id}
                              option={opt}
                              displayType="color"
                              selected={false}
                              onClick={() => {}}
                              size="sm"
                            />
                          ))}
                          {extraColorCount > 0 && (
                            <span className="text-xs text-muted-foreground font-medium">
                              {locale === 'ar'
                                ? `+${extraColorCount} المزيد`
                                : `+${extraColorCount} more`}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-1.5 flex items-center gap-2">
                        {showFromPrice ? (
                          <div className="inline-flex flex-wrap items-baseline gap-1">
                            <span className="text-xs font-medium text-muted-foreground">
                              {locale === 'ar' ? 'من' : 'From'}
                            </span>
                            <span className="text-base font-extrabold text-foreground">
                              {formatAmount(minPriceSmallest!, pricingCurrency)}
                            </span>
                          </div>
                        ) : (
                          <Price
                            doc={product}
                            currency={activeCurrency}
                            priceClassName="text-base font-extrabold text-foreground"
                          />
                        )}
                        {!inStock && (
                          <span className="rounded-md bg-destructive px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                            {unavailableBadgeText}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto justify-end pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
                    {/* Social Favourite Heart Button */}
                    <div onClick={() => handleRemoveItem(product.id)}>
                      <Favourite
                        targetCollection="products"
                        targetDoc={product.id}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:border-white/30 dark:bg-card/90 dark:text-white dark:hover:border-white/60 dark:hover:bg-white/10 dark:hover:text-white"
                        style={
                          {
                            '--social-favourite-active': '#f43f5e',
                            '--social-favourite-inactive': 'currentColor',
                            '--social-radius': '0.375rem',
                          } as any
                        }
                      />
                    </div>

                    {/* Add to Cart / View Options */}
                    {showAddToCart &&
                      inStock &&
                      (hasVariations ? (
                        <AsaasButton
                          href={productUrl}
                          variant="primary"
                          size="small"
                          label={locale === 'ar' ? 'عرض الخيارات' : 'View Options'}
                          dir={dir}
                        />
                      ) : (
                        <AsaasButton
                          onClick={() => handleAddToCart(product)}
                          variant={isAdded ? 'secondary' : 'primary'}
                          size="small"
                          disabled={!inStock}
                          label={
                            isAdded
                              ? locale === 'ar'
                                ? 'تمت الإضافة!'
                                : 'Added to Cart!'
                              : locale === 'ar'
                                ? 'أضف للسلة'
                                : 'Add to Cart'
                          }
                          icon={
                            isAdded ? (
                              <Check className="size-4" />
                            ) : (
                              <ShoppingCart className="size-4" />
                            )
                          }
                          iconPosition="left"
                          dir={dir}
                        />
                      ))}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* ── Grid Layout ── */
          <div className={cn('grid gap-6', gridColsClass)}>
            {products.map((product) => {
              const {
                productUrl,
                isAdded,
                resolved,
                inStock,
                unavailableBadgeText,
                hasVariations,
                minPriceSmallest,
                pricingCurrency,
                showFromPrice,
                displayColorOpts,
                extraColorCount,
              } = deriveProductMeta(product)

              return (
                <div
                  key={product.id}
                  className="group rounded-3xl border border-border bg-card overflow-hidden shadow-sm flex flex-col justify-between transition-all duration-200 hover:border-border/80 hover:shadow-lg"
                >
                  {/* Top Image Container */}
                  <div className="relative aspect-square w-full bg-muted overflow-hidden">
                    <Link href={productUrl} className="block size-full">
                      {product.thumbnail ? (
                        <MediaRenderer
                          src={product.thumbnail}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="size-full flex items-center justify-center text-muted-foreground">
                          <Package className="size-10 opacity-30" />
                        </div>
                      )}
                    </Link>

                    {/* Floating Heart Favourite Button */}
                    <div
                      className={cn(
                        'absolute top-3 z-10 flex items-center justify-center size-9 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70',
                        isRtl ? 'left-3' : 'right-3',
                      )}
                      onClick={() => handleRemoveItem(product.id)}
                    >
                      <Favourite
                        targetCollection="products"
                        targetDoc={product.id}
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

                    {/* Stock Status Badge */}
                    {!inStock && (
                      <div
                        className={cn(
                          'absolute top-3 z-10 rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-bold text-white shadow-sm',
                          isRtl ? 'right-3' : 'left-3',
                        )}
                      >
                        {unavailableBadgeText}
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      {showRating && (
                        <div className="mb-2">
                          <RatingSummary targetCollection="products" targetDoc={product.id} />
                        </div>
                      )}

                      <Link
                        href={productUrl}
                        className="text-base font-bold text-foreground hover:text-primary transition-colors line-clamp-1"
                      >
                        {product.title}
                      </Link>

                      {/* Color swatch preview — read-only, up to 4 swatches */}
                      {displayColorOpts.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          {displayColorOpts.map((opt) => (
                            <SwatchButton
                              key={opt.id}
                              option={opt}
                              displayType="color"
                              selected={false}
                              onClick={() => {}}
                              size="sm"
                            />
                          ))}
                          {extraColorCount > 0 && (
                            <span className="text-xs text-muted-foreground font-medium">
                              {locale === 'ar'
                                ? `+${extraColorCount} المزيد`
                                : `+${extraColorCount} more`}
                            </span>
                          )}
                        </div>
                      )}

                      {product.shortDescription && (
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2 leading-relaxed whitespace-pre-wrap">
                          {product.shortDescription}
                        </p>
                      )}
                    </div>

                    {/* Price and Cart Action */}
                    <div className="mt-5 pt-4 border-t border-border flex items-center justify-between gap-2">
                      <div>
                        {showFromPrice ? (
                          <div className="inline-flex flex-wrap items-baseline gap-1">
                            <span className="text-xs font-medium text-muted-foreground">
                              {locale === 'ar' ? 'من' : 'From'}
                            </span>
                            <span className="text-lg font-black text-foreground">
                              {formatAmount(minPriceSmallest!, pricingCurrency)}
                            </span>
                          </div>
                        ) : (
                          <Price
                            doc={product}
                            currency={activeCurrency}
                            priceClassName="text-lg font-black text-foreground"
                          />
                        )}
                      </div>

                      {showAddToCart &&
                        inStock &&
                        (hasVariations ? (
                          <AsaasButton
                            href={productUrl}
                            variant="primary"
                            size="small"
                            label={locale === 'ar' ? 'عرض الخيارات' : 'View Options'}
                            dir={dir}
                          />
                        ) : (
                          <AsaasButton
                            onClick={() => handleAddToCart(product)}
                            variant={isAdded ? 'secondary' : 'primary'}
                            size="small"
                            disabled={!inStock}
                            label={
                              isAdded
                                ? locale === 'ar'
                                  ? 'أضيف!'
                                  : 'Added!'
                                : locale === 'ar'
                                  ? 'أضف'
                                  : 'Add to Cart'
                            }
                            icon={
                              isAdded ? (
                                <Check className="size-4" />
                              ) : (
                                <ShoppingCart className="size-3.5" />
                              )
                            }
                            iconPosition="left"
                            dir={dir}
                          />
                        ))}
                    </div>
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
