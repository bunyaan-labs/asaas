'use client'

import React, { useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/core'
import { AsaasButton } from '@/ui'
import { MediaRenderer } from '@/ui'
import {
  Check as CheckIcon,
  Zap,
  ShoppingCart,
  Package as PackageIcon,
  Star as StarIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { Price } from '@/ui/components/Price/Price'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Favourite } from '@bunyaan/payload-social/client'
import { buildProductCarouselImages, resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { VariantAttributeSelector } from '@/ecommerce/components/VariantAttributeSelector'
import type {
  VariantSelectionState,
  VariantTypeData,
} from '@/ecommerce/components/VariantAttributeSelector'
import { isProductShippable } from '@/ecommerce/utils/shippable'
import {
  computeParentInventoryFromVariants,
  getMaxPurchasableQuantity,
  isInStockInventory,
} from '@/ecommerce/utils/inventory'
import {
  extractPopulatedVariantOptions,
  filterActiveVariantsForProduct,
  sortVariantsByVariantTypesOrder,
} from '@/ecommerce/utils/variantVisibility'
import { isProductSellable } from '@/ecommerce/utils/sellable'

interface VariantItem {
  id: string | number
  title?: string | null
  prices?: Array<{ currency?: string; price?: number }> | null
  inventory?: number | null
  image?: any
  [key: string]: any
}

interface ProductData {
  id: string | number
  sellThisProduct?: boolean | null
  title?: string | null
  slug?: string | null
  prices?: Array<{ currency?: string; price?: number }> | null
  inventory?: number | null
  meta?: { description?: string | null } | null
  thumbnail?: any
  gallery?: any[] | { docs?: any[] } | null
  images?: any[] | { docs?: any[] } | null
  variants?: VariantItem[] | { docs?: VariantItem[] } | null
  social?: {
    ratingsAverage?: number
    ratingsCount?: number
  } | null
}

export interface SingleProductHeroBlockProps {
  product?: ProductData | string | number | null
  badge?: string | null
  customHeading?: string | null
  customDescription?: string | null
  highlights?: Array<{ text?: string | null }> | null
  layout?: 'right' | 'left'
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
  disableInnerContainer?: boolean
  alternateBgColor?: boolean | null
  variantTypes?: VariantTypeData[] | null
}

export const SingleProductHeroBlock: React.FC<SingleProductHeroBlockProps> = ({
  product,
  badge: badgeProp,
  customHeading,
  customDescription,
  highlights,
  layout = 'right',
  pageId,
  blockId: rawBlockId,
  id,
  locale,
  alternateBgColor,
  variantTypes: variantTypesProp,
}) => {
  const blockId = rawBlockId || id
  const { dir, locale: ctxLocale, t } = useLocale()
  const { resolvePrice } = useCurrency()
  const activeLocale = locale || ctxLocale
  const badge = badgeProp === undefined ? t('products.featuredProduct', 'Featured Product') : badgeProp
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const router = useRouter()
  const { settings } = useAppSettings()
  const enableEcommerce = settings?.enableEcommerce !== false
  const cartUrl = usePageUrl('cart')

  const { startCheckout, addToCart } = useCheckout()
  const { addItem: addCartItem, items } = useCart()
  const [added, setAdded] = useState(false)
  // ⚠️ Rules of Hooks: must be called unconditionally before any early return
  const productsUrl = usePageUrl('products')

  const p = product && typeof product === 'object' ? (product as ProductData) : null

  const effectiveVariantTypes: VariantTypeData[] | null = useMemo(() => {
    if (variantTypesProp && variantTypesProp.length > 0) return variantTypesProp
    if (!p) return null
    const pAny = p as any
    const raw = Array.isArray(pAny.variantTypes)
      ? pAny.variantTypes
      : Array.isArray(pAny.variantTypes?.docs)
        ? pAny.variantTypes.docs
        : null
    return raw && raw.length > 0 ? raw : null
  }, [variantTypesProp, p])

  const variantsList: VariantItem[] = useMemo(() => {
    if (!p) return []
    const orderedTypes = effectiveVariantTypes ?? (p as any).variantTypes
    return sortVariantsByVariantTypesOrder<VariantItem>(
      filterActiveVariantsForProduct<VariantItem>(p.variants as any, orderedTypes),
      orderedTypes,
    )
  }, [p, effectiveVariantTypes])

  const { allImages, variantImageMap, imageVariantMap } = useMemo(() => {
    return buildProductCarouselImages(p, variantsList)
  }, [p, variantsList])

  const [selectedImageIdx, setSelectedImageIdx] = useState(0)
  const [selectedVariantId, setSelectedVariantId] = useState<string | number | null>(null)
  const [variantSelectionState, setVariantSelectionState] =
    useState<VariantSelectionState | null>(null)
  const [variantError, setVariantError] = useState(false)
  const variantSelectorRef = useRef<HTMLDivElement>(null)

  const hasPopulatedVariantTypes = useMemo(
    () =>
      Boolean(
        effectiveVariantTypes &&
          effectiveVariantTypes.length > 0 &&
          effectiveVariantTypes.some((vt) => extractPopulatedVariantOptions(vt.options).length > 0),
      ),
    [effectiveVariantTypes],
  )

  const handleSelectVariant = (variantId: string | number | null) => {
    setSelectedVariantId(variantId)
    if (variantId != null) {
      setVariantError(false)
      // When user clicks on a variation, show the correct image associated with that variation if there is one
      const targetIdx = variantImageMap[String(variantId)]
      if (targetIdx !== undefined && targetIdx >= 0 && targetIdx < allImages.length) {
        setSelectedImageIdx(targetIdx)
      }
    }
  }

  const handleSelectImage = (idx: number) => {
    setSelectedImageIdx(idx)

    // Reverse lookup: if clicking an image associated with a variation, select that variation
    // unless the currently selected variation already uses this same gallery slide.
    const associatedVariantId = imageVariantMap[idx]
    const currentVariantMapsToSameSlide =
      selectedVariantId != null && variantImageMap[String(selectedVariantId)] === idx
    if (
      associatedVariantId != null &&
      associatedVariantId !== selectedVariantId &&
      !currentVariantMapsToSameSlide
    ) {
      setSelectedVariantId(associatedVariantId)
      setVariantError(false)
    }
  }

  if (!p || (!isProductSellable(p) && !editModeActive)) {
    if (editModeActive && !p) {
      return (
        <section className="container py-12">
          <div className="rounded-2xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
            <PackageIcon className="mx-auto mb-3 size-10 opacity-40" />
            <p className="font-medium">
              {t('products.singleProductHeroTitle', 'Single Product Hero Block')}
            </p>
            <p className="text-sm">
              {t(
                'products.selectProductInAdmin',
                'Please select a product in the admin page editor.',
              )}
            </p>
          </div>
        </section>
      )
    }
    return null
  }

  const isSellable = isProductSellable(p)
  const hasVariants = Boolean((p as any).enableVariants) || variantsList.length > 0
  const selectedVariant =
    variantsList.find((v) => String(v.id) === String(selectedVariantId)) ?? null
  const effectiveInventory = hasVariants
    ? selectedVariant
      ? selectedVariant.inventory
      : variantSelectionState && variantSelectionState.selectedCount > 0
        ? variantSelectionState.hasMatchingInStockVariant
          ? variantSelectionState.matchingInventory
          : 0
        : variantsList.length > 0
          ? computeParentInventoryFromVariants(variantsList)
          : p.inventory
    : p.inventory
  const hasStock = isInStockInventory(effectiveInventory)
  const activeDocForPrice = selectedVariant ?? p
  const resolvedPrice = resolvePrice(activeDocForPrice, {
    parentDoc: selectedVariant ? p : undefined,
  })
  const isAvailableInCurrency = resolvedPrice.available !== false
  const inStock = isSellable && hasStock && isAvailableInCurrency
  const maxPurchasableQty = getMaxPurchasableQuantity(effectiveInventory)

  const cartItemId = String(selectedVariantId ? `${p.id}_${selectedVariantId}` : p.id)
  const cartItem = hasVariants
    ? selectedVariantId
      ? items.find((i) => i.id === cartItemId)
      : undefined
    : items.find((i) => i.id === cartItemId || i.productId === String(p.id))
  const inCartQty = cartItem?.quantity ?? 0

  const featuredLabel = t('products.featuredProduct', 'Featured Product')
  const title = customHeading || p.title || featuredLabel
  const description = customDescription || p.meta?.description || ''
  const href = `${productsUrl}/${p.slug ?? p.id}`
  const currentImage = allImages[selectedImageIdx]

  const promptVariantSelection = () => {
    setVariantError(true)
    variantSelectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleAddToCart = () => {
    if (!enableEcommerce || !isSellable || !inStock) return
    if (hasVariants && !selectedVariant) {
      promptVariantSelection()
      return
    }
    if (!resolvedPrice.available) return
    const resolved = resolvedPrice
    const pAny = p as any
    const isShippable = isProductShippable(pAny)

    const itemKey = String(selectedVariant ? `${p.id}_${selectedVariant.id}` : p.id)
    const isSub = Boolean(pAny.isSubscription)
    addCartItem({
      id: itemKey,
      productId: String(p.id),
      slug: p.slug || String(p.id),
      title: p.title || t('cart.product', 'Product'),
      variantId: selectedVariant ? String(selectedVariant.id) : null,
      variantTitle: selectedVariant?.title ?? null,
      price: resolved.amountSmallest || 0,
      compareAtPrice: resolved.compareAtAmountSmallest,
      currency: resolved.currency,
      thumbnail: resolveRenderableMedia(selectedVariant?.image, p.thumbnail, currentImage),
      maxInventory: maxPurchasableQty,
      quantity: 1,
      shippable: isShippable,
      requiresShipping: isShippable,
      shippingRule: pAny.shippingRule ?? null,
      isSubscription: isSub,
      ...(isSub ? { subscriptionInterval: (pAny.subscriptionInterval as any) || 'month' } : {}),
    })
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  const handleBuyNow = () => {
    if (!enableEcommerce || !isSellable || !inStock) return
    if (hasVariants && !selectedVariant) {
      promptVariantSelection()
      return
    }
    if (!resolvedPrice.available) return
    handleAddToCart()
    router.push(cartUrl)
  }

  return (
    <section
      className={`py-16 md:py-24 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
    >
      <div className="container">
        <div
          className={cn(
            'grid grid-cols-1 items-center gap-12 lg:grid-cols-2',
            layout === 'left' && 'lg:[&>*:first-child]:order-2',
          )}
        >
          {/* Content Column */}
          <div className="flex flex-col gap-6">
            {/* Badge */}
            {(canEdit && editModeActive) || badge ? (
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
                {pageId && blockId ? (
                  <EditableText
                    value={badge ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={activeLocale}
                    placeholder={featuredLabel}
                    as="span"
                  />
                ) : (
                  badge
                )}
              </span>
            ) : null}

            {/* Title / Custom Heading */}
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
              {pageId && blockId ? (
                <EditableText
                  value={customHeading ?? (editModeActive ? '' : p.title || featuredLabel)}
                  pageId={pageId}
                  blockId={blockId}
                  field="customHeading"
                  locale={activeLocale}
                  placeholder={p.title || featuredLabel}
                  as="span"
                />
              ) : (
                title
              )}
            </h2>

            {p.social?.ratingsAverage && p.social.ratingsCount ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="flex items-center text-amber-400">
                  <StarIcon className="size-4 fill-amber-400" />
                </div>
                <span className="font-semibold text-foreground">
                  {p.social.ratingsAverage.toFixed(1)}
                </span>
                <span>
                  {t('products.reviewsCount', '({count} reviews)').replace(
                    '{count}',
                    String(p.social.ratingsCount),
                  )}
                </span>
              </div>
            ) : null}

            {/* Price & Discount */}
            <Price
              amount={resolvedPrice.available ? resolvedPrice.amountSmallest : null}
              compareAtAmount={
                resolvedPrice.available ? resolvedPrice.compareAtAmountSmallest : null
              }
              currency={resolvedPrice.available ? resolvedPrice.currency : undefined}
              priceClassName="text-3xl font-extrabold text-primary md:text-4xl"
              compareAtClassName="text-lg"
            />

            {/* Variant selector */}
            {variantsList.length > 0 && (
              <div
                ref={variantSelectorRef}
                className={cn(
                  'flex flex-col gap-2 rounded-xl transition-colors',
                  hasVariants &&
                    variantError &&
                    !selectedVariant &&
                    'border border-destructive/60 bg-destructive/5 p-3',
                )}
              >
                {hasPopulatedVariantTypes ? (
                  <VariantAttributeSelector
                    variantTypes={effectiveVariantTypes!}
                    variants={variantsList}
                    selectedVariantId={selectedVariantId}
                    onVariantSelect={(valId) => {
                      handleSelectVariant(valId)
                    }}
                    onSelectionStateChange={setVariantSelectionState}
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {t('products.selectOption', 'Select Option')}:{' '}
                      <span className="font-normal text-muted-foreground">
                        {
                          variantsList.find((v) => String(v.id) === String(selectedVariantId))
                            ?.title
                        }
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {variantsList.map((v) => {
                        const variantImg = v.image
                        const vPrice = resolvePrice(v, { parentDoc: p })
                        const vAvailable =
                          isInStockInventory(v.inventory) && vPrice.available !== false
                        const isSel = String(selectedVariantId) === String(v.id)

                        return (
                          <button
                            key={String(v.id)}
                            type="button"
                            onClick={() => handleSelectVariant(isSel ? null : v.id)}
                            className={cn(
                              'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                              isSel
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-card text-foreground hover:border-primary/60',
                              !vAvailable && 'opacity-60',
                            )}
                          >
                            {variantImg && (
                              <span className="relative size-5 shrink-0 overflow-hidden rounded-full border border-border/50">
                                <MediaRenderer
                                  src={variantImg as any}
                                  className="h-full w-full object-cover"
                                />
                              </span>
                            )}
                            <span>{v.title}</span>
                            {!vAvailable && (
                              <span className="text-[10px] text-destructive dark:text-red-400 uppercase font-semibold">
                                ({t('products.outOfStock', 'Out of Stock')})
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Description */}
            {(canEdit && editModeActive) || description ? (
              <p className="text-base text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {pageId && blockId ? (
                  <EditableText
                    value={customDescription ?? (editModeActive ? '' : p.meta?.description || '')}
                    pageId={pageId}
                    blockId={blockId}
                    field="customDescription"
                    locale={activeLocale}
                    placeholder={
                      p.meta?.description ||
                      t('products.enterDescriptionPlaceholder', 'Enter product description...')
                    }
                    as="span"
                    multiline
                  />
                ) : (
                  description
                )}
              </p>
            ) : null}

            {/* Highlights List */}
            {highlights && highlights.length > 0 && (
              <ul className="flex flex-col gap-2.5 pt-2">
                {highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 text-sm font-medium text-foreground"
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <CheckIcon className="size-3" />
                    </span>
                    {pageId && blockId ? (
                      <EditableText
                        value={h?.text ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field={`highlights.${i}.text`}
                        locale={activeLocale}
                        placeholder={t('products.featureHighlightPlaceholder', 'Feature highlight')}
                        as="span"
                      />
                    ) : (
                      <span>{h?.text}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* CTAs */}
            <div className="flex flex-col gap-3 pt-4">
              {hasVariants && variantError && !selectedVariant && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                >
                  {variantsList.length > 0
                    ? t(
                        'products.selectVariationPrompt',
                        'Please select a variation before adding to cart.',
                      )
                    : t(
                        'products.optionsUnavailable',
                        'Product options are currently unavailable.',
                      )}
                </p>
              )}
              <div className="flex flex-wrap gap-3 items-center">
                {inStock && enableEcommerce ? (
                  <>
                    <AsaasButton
                      onClick={handleAddToCart}
                      variant={inCartQty > 0 ? 'secondary' : 'outline'}
                      size="large"
                      label={
                        inCartQty > 0
                          ? t('cart.inCart', 'In Cart ({count})').replace(
                              '{count}',
                              String(inCartQty),
                            )
                          : t('products.addToCart', 'Add to Cart')
                      }
                      icon={
                        inCartQty > 0 ? (
                          <CheckIcon className="size-4 text-emerald-500" aria-hidden />
                        ) : (
                          <ShoppingCart className="size-4" aria-hidden />
                        )
                      }
                      iconPosition="left"
                      dir={dir}
                    />
                    <AsaasButton
                      onClick={handleBuyNow}
                      variant="primary"
                      size="large"
                      label={t('products.buyNow', 'Buy Now')}
                      icon={<Zap className="size-4" aria-hidden />}
                      iconPosition="left"
                      dir={dir}
                    />
                  </>
                ) : (
                  enableEcommerce &&
                  isSellable &&
                  (!hasStock ? (
                    <AsaasButton
                      onClick={() => {}}
                      variant="outline"
                      size="large"
                      disabled
                      label={t('products.outOfStock', 'Out of Stock')}
                      dir={dir}
                    />
                  ) : (
                    !isAvailableInCurrency && (
                      <span className="inline-flex items-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                        {dir === 'rtl'
                          ? `غير متاح بعملة ${resolvedPrice.currency}`
                          : `Unavailable in ${resolvedPrice.currency}`}
                      </span>
                    )
                  ))
                )}
                <AsaasButton
                  href={href}
                  variant="ghost"
                  size="large"
                  label={t('products.viewDetails', 'View Details')}
                  dir={dir}
                />
              </div>
            </div>
          </div>

          {/* Image Column / Carousel */}
          <div className="flex flex-col gap-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-border bg-muted shadow-lg">
              {currentImage ? (
                <MediaRenderer src={currentImage as any} className="h-full w-full object-cover" />
              ) : p.thumbnail && typeof p.thumbnail !== 'string' ? (
                <MediaRenderer src={p.thumbnail} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <PackageIcon className="size-20 opacity-20" aria-hidden />
                </div>
              )}

              {/* Wishlist floating button */}
              {p.id && (
                <div className="absolute top-4 end-4 z-10">
                  <div className="flex items-center justify-center size-10 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70">
                    <Favourite
                      targetCollection="products"
                      targetDoc={String(p.id)}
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
              )}

              {allImages.length > 1 && (
                <>
                  <button
                    onClick={() => setSelectedImageIdx((i) => Math.max(0, i - 1))}
                    className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur shadow hover:bg-background transition-colors"
                    aria-label={t('products.previousImage', 'Previous image')}
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    onClick={() =>
                      setSelectedImageIdx((i) => Math.min(allImages.length - 1, i + 1))
                    }
                    className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur shadow hover:bg-background transition-colors"
                    aria-label={t('products.nextImage', 'Next image')}
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails Strip */}
            {allImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {allImages.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectImage(i)}
                    className={cn(
                      'shrink-0 h-16 w-16 overflow-hidden rounded-xl border-2 transition-colors',
                      i === selectedImageIdx
                        ? 'border-primary'
                        : 'border-border hover:border-primary/50',
                    )}
                    aria-label={t('products.imageIndex', 'Image {index}').replace(
                      '{index}',
                      String(i + 1),
                    )}
                  >
                    <MediaRenderer src={img as any} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default SingleProductHeroBlock
