'use client'

import React, { useState, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemIcon,
  BreadcrumbLink as BreadcrumbLinkIcon,
  BreadcrumbList as BreadcrumbListIcon,
  BreadcrumbPage as BreadcrumbPageIcon,
  BreadcrumbSeparator as BreadcrumbSeparatorIcon,
} from '@/ui'
import { AsaasButton, MediaRenderer, MultilineText } from '@/ui'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'
import { Favourite, RatingSummary, ReviewsSection } from '@bunyaan/payload-social/client'
import {
  ShoppingCart as ShoppingCartIcon,
  Zap,
  Package as PackageIcon,
  ChevronLeft,
  ChevronRight,
  Check as CheckIcon,
  ShieldCheck,
  Star as StarIcon,
} from 'lucide-react'
import { cn, getClientSideURL } from '@/core'
import { ProductShareDialog } from '@/ecommerce/components/ProductShareDialog'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { isProductShippable } from '@/ecommerce/utils/shippable'

export { isProductShippable }
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { resolveItemPrice } from '@/payments/currency/resolveItemPrice'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { Price } from '@/ui/components/Price/Price'
import { buildProductCarouselImages, resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { ProductShippingDetails } from '@/ecommerce/components/product/ProductShippingDetails'
import { VariantAttributeSelector } from '@/ecommerce/components/VariantAttributeSelector'
import type {
  VariantSelectionState,
  VariantTypeData,
} from '@/ecommerce/components/VariantAttributeSelector'
import {
  computeParentInventoryFromVariants,
  getMaxPurchasableQuantity,
  isInStockInventory,
  isLowStockInventory,
} from '@/ecommerce/utils/inventory'
import {
  extractPopulatedVariantOptions,
  filterActiveVariantsForProduct,
  sortVariantsByVariantTypesOrder,
} from '@/ecommerce/utils/variantVisibility'
import { isProductSellable } from '@/ecommerce/utils/sellable'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Price {
  currency?: string
  price?: number
}

interface VariantOption {
  id: string | number
  value?: string | null
  variantType?: { name?: string | null } | string | null
}

interface Variant {
  id: string | number
  title?: string | null
  prices?: Price[] | null
  inventory?: number | null
  options?: VariantOption[] | null
  image?: ProductMedia | any | null
}

interface ProductMedia {
  id?: string | number
  url?: string | null
  alt?: string | null
  width?: number | null
  height?: number | null
}

export interface SingleProductProps {
  id: string | number
  sellThisProduct?: boolean | null
  slug?: string | null
  title?: string | null
  shortDescription?: string | null
  description?: unknown
  categories?: Array<{ id?: string | number; title?: string | null } | string> | null
  prices?: Price[] | null
  inventory?: number | null
  variants?: Variant[] | null
  gallery?: ProductMedia[] | null
  thumbnail?: ProductMedia | null
  compareAtPriceInUSD?: number | null
  compareAtPriceInEUR?: number | null
  compareAtPriceInGBP?: number | null
  compareAtPriceInSAR?: number | null
  compareAtPriceInAED?: number | null
  social?: { ratingsAverage?: number | null; ratingsCount?: number | null } | null
  shippable?: boolean | null
  requiresShipping?: boolean | null
  shippingRule?: 'all' | 'custom' | 'digital' | 'excluded' | 'none' | string | null
  allowedShippingZones?: any[] | null
  excludedShippingZones?: any[] | null
  hasSpecialDelivery?: boolean | null
  specialDeliveryType?: 'free' | 'fixed' | string | null
  specialDeliveryTitle?: string | null
  specialDeliveryPrice?: number | null
  specialDeliveryDays?: string | null
  specialDeliveryDescription?: string | null
  specialDeliveryExclusive?: boolean | null
  specialDeliveryMethod?: any | null
  specialDeliveryMethods?: any[] | null
  [key: string]: any
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const SingleProduct: React.FC<{
  product: SingleProductProps
  reviewsEnabled?: boolean
  shippingZones?: any[]
  variantTypes?: VariantTypeData[] | null
}> = ({
  product,
  reviewsEnabled = true,
  shippingZones: initialShippingZones,
  variantTypes: variantTypesProp,
}) => {
  const router = useRouter()
  const { settings } = useAppSettings()
  const enableEcommerce = settings?.enableEcommerce !== false
  const cartUrl = usePageUrl('cart')
  const productsUrl = usePageUrl('products')

  const { startCheckout, addToCart } = useCheckout()
  const { addItem: addCartItem, items } = useCart()
  const { t, currency: activeCurrency, dir } = useLocale()

  const [shippingZones, setShippingZones] = useState<any[]>(initialShippingZones || [])

  // Extract variantTypes from product if not provided as prop
  const effectiveVariantTypes: VariantTypeData[] | null = useMemo(() => {
    if (variantTypesProp && variantTypesProp.length > 0) return variantTypesProp
    const pAny = product as any
    const raw = Array.isArray(pAny.variantTypes)
      ? pAny.variantTypes
      : Array.isArray(pAny.variantTypes?.docs)
        ? pAny.variantTypes.docs
        : null
    return raw && raw.length > 0 ? raw : null
  }, [variantTypesProp, product])

  React.useEffect(() => {
    if (initialShippingZones && initialShippingZones.length > 0) {
      setShippingZones(initialShippingZones)
      return
    }

    let active = true
    fetch('/api/shipping-zones?where[enabled][equals]=true&limit=100')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.docs) {
          setShippingZones(data.docs)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [initialShippingZones])

  const {
    id,
    slug,
    title,
    shortDescription,
    categories,
    prices,
    inventory,
    variants,
    gallery,
    thumbnail,
  } = product

  const shortDesc =
    shortDescription ||
    (typeof (product as any).meta?.description === 'string'
      ? (product as any).meta.description
      : null)

  const variantsList: Variant[] = useMemo(
    () =>
      sortVariantsByVariantTypesOrder<Variant>(
        filterActiveVariantsForProduct<Variant>(
          variants as any,
          effectiveVariantTypes ?? (product as any).variantTypes,
        ),
        effectiveVariantTypes ?? (product as any).variantTypes,
      ),
    [variants, effectiveVariantTypes, product],
  )

  const hasVariants = Boolean((product as any).enableVariants) || variantsList.length > 0

  const galleryList: ProductMedia[] = Array.isArray(gallery)
    ? gallery
    : Array.isArray((gallery as any)?.docs)
      ? (gallery as any).docs
      : []

  const categoriesList = Array.isArray(categories)
    ? categories
    : Array.isArray((categories as any)?.docs)
      ? (categories as any).docs
      : []

  const { allImages, variantImageMap, imageVariantMap } = useMemo(
    () => buildProductCarouselImages(product, variantsList),
    [product, variantsList],
  )

  const [selectedImageIdx, setSelectedImageIdx] = useState(0)
  const [selectedVariantId, setSelectedVariantId] = useState<string | number | null>(null)
  const [variantSelectionState, setVariantSelectionState] =
    useState<VariantSelectionState | null>(null)
  const [variantError, setVariantError] = useState(false)
  const variantSelectorRef = useRef<HTMLDivElement>(null)
  const [quantity, setQuantity] = useState(1)
  const [activeTab, setActiveTab] = useState<'description' | 'reviews' | 'shipping'>('description')
  const [addedToCart, setAddedToCart] = useState(false)
  const [clientOrigin, setClientOrigin] = useState<string>(() =>
    (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/+$/, ''),
  )

  React.useEffect(() => {
    const origin = getClientSideURL().replace(/\/+$/, '')
    if (origin) {
      setClientOrigin(origin)
    }
  }, [])

  const customOnSlug =
    typeof (product as any)?.pageTemplate === 'object' && (product as any)?.pageTemplate?.onSlug
      ? (product as any)?.pageTemplate?.onSlug
      : null
  const templateSlugField = settings?.templateSlugFields?.products ?? null
  const targetField = customOnSlug || templateSlugField || (slug ? 'slug' : 'id')
  const identifier =
    targetField === 'id' ? String(id) : String((product as any)[targetField] || slug || id)
  const productPath = `${productsUrl}/${identifier}`
  const shareUrl = clientOrigin ? `${clientOrigin}${productPath}` : productPath

  const hasPopulatedVariantTypes = useMemo(
    () =>
      Boolean(
        effectiveVariantTypes &&
          effectiveVariantTypes.length > 0 &&
          effectiveVariantTypes.some((vt) => extractPopulatedVariantOptions(vt.options).length > 0),
      ),
    [effectiveVariantTypes],
  )

  const isShippable = useMemo(() => isProductShippable(product), [product])

  React.useEffect(() => {
    if (!isShippable && activeTab === 'shipping') {
      setActiveTab('description')
    }
  }, [isShippable, activeTab])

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

  const cartItemId = String(selectedVariantId ? `${id}_${selectedVariantId}` : id)
  const cartItem = hasVariants
    ? selectedVariantId
      ? items.find((i) => i.id === cartItemId)
      : undefined
    : items.find((i) => i.id === cartItemId || i.productId === String(id))
  const inCartQty = cartItem?.quantity ?? 0

  const selectedVariant =
    variantsList.find((v) => String(v.id) === String(selectedVariantId)) ?? null
  const effectivePrices = selectedVariant?.prices ?? prices
  const effectiveInventory = hasVariants
    ? selectedVariant
      ? selectedVariant.inventory
      : variantSelectionState && variantSelectionState.selectedCount > 0
        ? variantSelectionState.hasMatchingInStockVariant
          ? variantSelectionState.matchingInventory
          : 0
        : variantsList.length > 0
          ? computeParentInventoryFromVariants(variantsList)
          : inventory
    : inventory

  const currencyCtx = useOptionalCurrency()
  const currentCurrency = (currencyCtx?.currency || activeCurrency || 'USD').toUpperCase()
  const resolvedPrice = currencyCtx
    ? currencyCtx.resolvePrice(selectedVariant ?? product, {
        targetCurrency: currentCurrency,
        parentDoc: selectedVariant ? product : undefined,
      })
    : resolveItemPrice(selectedVariant ?? product, {
        targetCurrency: currentCurrency,
        parentDoc: selectedVariant ? product : undefined,
      })

  const isSellable = isProductSellable(product)
  const hasStock = isInStockInventory(effectiveInventory)
  const isAvailableInCurrency = resolvedPrice.available !== false
  const inStock = isSellable && hasStock && isAvailableInCurrency
  const lowStock = inStock && isLowStockInventory(effectiveInventory)
  const maxPurchasableQty = getMaxPurchasableQuantity(effectiveInventory)

  React.useEffect(() => {
    if (maxPurchasableQty != null && maxPurchasableQty > 0 && quantity > maxPurchasableQty) {
      setQuantity(maxPurchasableQty)
    }
  }, [maxPurchasableQty, quantity])
  const unavailableStatusLabel = !isSellable
    ? dir === 'rtl'
      ? 'غير متاح للبيع'
      : 'Not Available for Sale'
    : hasStock && !isAvailableInCurrency
      ? dir === 'rtl'
        ? `غير متاح بعملة ${currentCurrency}`
        : `Unavailable in ${currentCurrency}`
      : dir === 'rtl'
        ? 'غير متوفر'
        : 'Out of Stock'
  const unavailableButtonLabel = !isSellable
    ? dir === 'rtl'
      ? 'غير متاح للبيع'
      : 'Not Available'
    : hasStock && !isAvailableInCurrency
      ? dir === 'rtl'
        ? `غير متاح بـ ${currentCurrency}`
        : `Unavailable (${currentCurrency})`
      : 'Out of Stock'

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
    const itemKey = String(selectedVariant ? `${id}_${selectedVariant.id}` : id)
    const isItemShippable = isProductShippable(product)

    const isSub = Boolean(product.isSubscription)
    addCartItem({
      id: itemKey,
      productId: String(id),
      slug: slug || String(id),
      title: title || 'Product',
      variantId: selectedVariant ? String(selectedVariant.id) : null,
      variantTitle: selectedVariant?.title ?? null,
      price: resolvedPrice.amountSmallest || 0,
      compareAtPrice: resolvedPrice.compareAtAmountSmallest,
      currency: resolvedPrice.currency,
      thumbnail: resolveRenderableMedia(selectedVariant?.image, thumbnail, currentImage),
      maxInventory: maxPurchasableQty,
      quantity,
      shippable: isItemShippable,
      requiresShipping: isItemShippable,
      shippingRule: product.shippingRule ?? null,
      isSubscription: isSub,
      ...(isSub ? { subscriptionInterval: (product.subscriptionInterval as any) || 'month' } : {}),
    })

    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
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

  const currentImage = allImages[selectedImageIdx]

  return (
    <article className="pt-20 pb-20">
      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <div className="container py-4">
        <Breadcrumb>
          <BreadcrumbListIcon>
            <BreadcrumbItemIcon>
              <BreadcrumbLinkIcon asChild>
                <Link href="/">{t('common.home', 'Home')}</Link>
              </BreadcrumbLinkIcon>
            </BreadcrumbItemIcon>
            <BreadcrumbSeparatorIcon />
            <BreadcrumbItemIcon>
              <BreadcrumbLinkIcon asChild>
                <Link href="/products">{t('products.title', 'Products')}</Link>
              </BreadcrumbLinkIcon>
            </BreadcrumbItemIcon>
            {Array.isArray(categories) &&
              categories.length > 0 &&
              categories[0] &&
              typeof categories[0] === 'object' && (
                <>
                  <BreadcrumbSeparatorIcon />
                  <BreadcrumbItemIcon>
                    <BreadcrumbLinkIcon asChild>
                      <Link
                        href={`/products?category=${encodeURIComponent(
                          String((categories[0] as { id?: string | number | null }).id ?? ''),
                        )}`}
                      >
                        {(categories[0] as { title?: string | null }).title}
                      </Link>
                    </BreadcrumbLinkIcon>
                  </BreadcrumbItemIcon>
                </>
              )}
            <BreadcrumbSeparatorIcon />
            <BreadcrumbItemIcon>
              <BreadcrumbPageIcon>
                {title && title.length > 40 ? title.slice(0, 40) + '…' : title}
              </BreadcrumbPageIcon>
            </BreadcrumbItemIcon>
          </BreadcrumbListIcon>
        </Breadcrumb>
      </div>

      {/* ── Product layout: gallery + info ────────────────────────── */}
      <div className="container grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-start">
        {/* Gallery */}
        <div className="flex flex-col gap-3">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border bg-muted">
            {currentImage ? (
              <MediaRenderer src={currentImage as any} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <PackageIcon className="size-16 opacity-20" aria-hidden />
              </div>
            )}

            {/* Wishlist & Share floating buttons */}
            <div className="absolute top-3 end-3 z-10 flex items-center gap-2">
              <div className="flex items-center justify-center size-10 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70">
                <ProductShareDialog
                  productId={id}
                  title={title || ''}
                  url={shareUrl}
                  className="size-full justify-center rounded-full p-0 bg-transparent text-muted-foreground dark:text-white hover:bg-transparent hover:text-primary dark:hover:text-primary [&_svg]:size-[18px]"
                />
              </div>
              <div className="flex items-center justify-center size-10 rounded-full bg-background/90 backdrop-blur-md shadow-md border border-border/60 hover:bg-background hover:scale-110 active:scale-95 transition-all dark:bg-card/90 dark:border-white/40 dark:hover:border-white/70">
                <Favourite
                  targetCollection="products"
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

            {allImages.length > 1 && (
              <>
                <button
                  onClick={() => setSelectedImageIdx((i) => Math.max(0, i - 1))}
                  className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur shadow hover:bg-background transition-colors"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  onClick={() => setSelectedImageIdx((i) => Math.min(allImages.length - 1, i + 1))}
                  className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur shadow hover:bg-background transition-colors"
                  aria-label="Next image"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails */}
          {allImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {allImages.map((img, i) => (
                <button
                  key={i}
                  onClick={() => handleSelectImage(i)}
                  className={cn(
                    'shrink-0 h-16 w-16 overflow-hidden rounded-lg border-2 transition-colors',
                    i === selectedImageIdx
                      ? 'border-primary'
                      : 'border-border hover:border-primary/50',
                  )}
                  aria-label={`Image ${i + 1}`}
                >
                  <MediaRenderer src={img as any} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col gap-5">
          {/* Category pills */}
          {categoriesList.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {categoriesList.map((cat: any, i: number) => {
                if (typeof cat !== 'object' || !cat) return null
                return (
                  <span
                    key={i}
                    className="rounded-full px-3 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)',
                      color: 'var(--primary)',
                    }}
                  >
                    {(cat as { title?: string | null }).title}
                  </span>
                )
              })}
            </div>
          )}

          <h1 className="text-2xl font-bold leading-snug text-foreground lg:text-3xl">{title}</h1>

          {/* Rating Summary Pill (clickable, jumps to reviews tab) */}
          {reviewsEnabled !== false && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('reviews')
                const el = document.getElementById('product-tabs-section')
                if (el) el.scrollIntoView({ behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-80 transition-opacity w-fit -mt-2"
              aria-label="View product reviews"
            >
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <StarIcon
                    key={star}
                    className={cn(
                      'size-4',
                      star <= Math.round(product.social?.ratingsAverage ?? 5)
                        ? 'fill-amber-400 text-amber-400'
                        : 'fill-muted text-muted-foreground/30',
                    )}
                  />
                ))}
              </div>
              {product.social?.ratingsAverage != null && (
                <span className="text-sm font-bold text-foreground">
                  {Number(product.social.ratingsAverage).toFixed(1)}
                </span>
              )}
              <span className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                {product.social?.ratingsCount
                  ? `(${product.social.ratingsCount} ${product.social.ratingsCount === 1 ? 'review' : 'reviews'})`
                  : 'Customer Reviews'}
              </span>
            </button>
          )}

          {/* Short Description */}
          {shortDesc && (
            <p className="text-base text-muted-foreground leading-relaxed -mt-1 whitespace-pre-wrap">
              {shortDesc}
            </p>
          )}

          {/* Price & Discount */}
          <Price
            amount={resolvedPrice.available ? resolvedPrice.amountSmallest : null}
            compareAtAmount={resolvedPrice.available ? resolvedPrice.compareAtAmountSmallest : null}
            currency={resolvedPrice.available ? resolvedPrice.currency : activeCurrency}
            priceClassName="text-3xl font-extrabold text-primary"
            compareAtClassName="text-base"
          />

          {/* Stock status */}
          <div className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
                inStock
                  ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                  : 'bg-destructive/10 text-destructive dark:bg-destructive/25 dark:text-red-400',
              )}
            >
              <span
                className={cn('size-1.5 rounded-full', inStock ? 'bg-green-500' : 'bg-destructive')}
              />
              {inStock
                ? lowStock
                  ? `Only ${effectiveInventory} left in stock`
                  : 'In Stock'
                : unavailableStatusLabel}
            </span>
          </div>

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
                    Select Option:{' '}
                    <span className="font-normal text-muted-foreground">
                      {variantsList.find((v) => String(v.id) === String(selectedVariantId))?.title}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {variantsList.map((v) => {
                      const variantImg = v.image
                      const vPrice = currencyCtx
                        ? currencyCtx.resolvePrice(v, {
                            targetCurrency: currentCurrency,
                            parentDoc: product,
                          })
                        : resolveItemPrice(v, {
                            targetCurrency: currentCurrency,
                            parentDoc: product,
                          })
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
                            <span className="text-[10px] text-destructive uppercase font-semibold">
                              (Out of stock)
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

          {/* Quantity selector */}
          {enableEcommerce && (
            <div className="flex items-center gap-3">
              <p className="text-sm font-semibold text-foreground">Quantity:</p>
              <div className="flex items-center rounded-lg border border-border overflow-hidden">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 hover:bg-muted transition-colors text-sm"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="min-w-10 text-center text-sm font-semibold">{quantity}</span>
                <button
                  onClick={() =>
                    setQuantity((q) =>
                      maxPurchasableQty != null ? Math.min(maxPurchasableQty, q + 1) : q + 1,
                    )
                  }
                  disabled={maxPurchasableQty != null && quantity >= maxPurchasableQty}
                  className="px-3 py-2 hover:bg-muted transition-colors text-sm"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-3">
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
            {enableEcommerce && (
              <div className="flex flex-col gap-3 sm:flex-row">
                <AsaasButton
                  onClick={handleAddToCart}
                  variant={inCartQty > 0 ? 'secondary' : 'outline'}
                  size="medium"
                  label={
                    !inStock
                      ? unavailableButtonLabel
                      : inCartQty > 0
                        ? `In Cart (${inCartQty})`
                        : 'Add to Cart'
                  }
                  disabled={!inStock}
                  className="flex-1"
                  dir="ltr"
                  icon={
                    inStock ? (
                      inCartQty > 0 ? (
                        <CheckIcon className="size-4 text-emerald-500" aria-hidden />
                      ) : (
                        <ShoppingCartIcon className="size-4" aria-hidden />
                      )
                    ) : undefined
                  }
                  iconPosition="left"
                />
                <AsaasButton
                  onClick={handleBuyNow}
                  variant="primary"
                  size="medium"
                  label={!inStock ? unavailableButtonLabel : 'Buy Now'}
                  disabled={!inStock}
                  className="flex-1"
                  dir="ltr"
                  icon={inStock ? <Zap className="size-4" aria-hidden /> : undefined}
                  iconPosition="left"
                />
              </div>
            )}

          </div>
        </div>
      </div>

      {/* ── Tabs: Description / Reviews / Shipping Details ───────────────────────────── */}
      <div className="container mt-16" id="product-tabs-section">
        <div className="border-b border-border flex gap-0 overflow-x-auto overflow-y-hidden">
          {[
            {
              id: 'description' as const,
              label: t('products.description') || 'Description',
            },
            ...(reviewsEnabled !== false
              ? [
                  {
                    id: 'reviews' as const,
                    label: t('products.reviews') || 'Reviews',
                  },
                ]
              : []),
            ...(isShippable
              ? [
                  {
                    id: 'shipping' as const,
                    label: t('products.shippingDetails') || 'Shipping Details',
                  },
                ]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-5 py-3 text-sm font-medium transition-colors border-b-2 -mb-px shrink-0',
                activeTab === tab.id
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="py-8">
          {activeTab === 'description' && (
            <div className="prose dark:prose-invert max-w-none">
              {product.description ? (
                typeof product.description === 'object' &&
                product.description !== null &&
                'root' in product.description ? (
                  <RichTextRenderer data={product.description as any} />
                ) : typeof product.description === 'string' ? (
                  <MultilineText
                    element="p"
                    text={product.description}
                    className="text-muted-foreground"
                  />
                ) : null
              ) : (
                <p className="text-muted-foreground">
                  {t('products.noDescription') || 'No description available.'}
                </p>
              )}
            </div>
          )}

          {reviewsEnabled !== false && activeTab === 'reviews' && (
            <div className="flex flex-col gap-6">
              <RatingSummary targetCollection="products" targetDoc={String(id)} />
              <div className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-primary shrink-0" />
                <span>
                  <strong>Verified Purchases Only:</strong> Only verified customers who have
                  purchased this product can submit a review and rating.
                </span>
              </div>
              <div id="social-reviews">
                <ReviewsSection targetCollection="products" targetDoc={String(id)} />
              </div>
            </div>
          )}

          {isShippable && activeTab === 'shipping' && (
            <ProductShippingDetails product={product} shippingZones={shippingZones} />
          )}
        </div>
      </div>
    </article>
  )
}

export default SingleProduct
