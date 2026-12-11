import 'only-server'

import { getPayload, type Payload } from 'payload'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}
import { getItemPrice } from '../../payments/currency/getItemPrice.service'
import { getActiveRates } from '../../payments/currency/fxSync.service'
import { hasVariantOwnPricing } from '../../payments/currency/resolveItemPrice'
import { isProductShippable } from '../utils/shippable'
import { isProductSellable } from '../utils/sellable'
import { getMaxPurchasableQuantity, isInStockInventory } from '../utils/inventory'
import { buildOptionToVariantTypeMapFromPayload } from '../utils/syncVariantVisibility'
import { isVariantMatchingProductTypes } from '../utils/variantVisibility'
import { extractMediaList, resolveRenderableMedia } from '../utils/productGallery'

function extractUnpopulatedMediaId(media: any): string | null {
  if (!media || resolveRenderableMedia(media)) return null
  if (typeof media === 'string') {
    const trimmed = media.trim()
    return trimmed && trimmed !== '/default/no_image.jpg' ? trimmed : null
  }
  if (typeof media === 'number' && Number.isFinite(media)) {
    return String(media)
  }
  if (typeof media === 'object') {
    const rawId = media.id ?? media._id ?? media.value
    if (rawId != null) return String(rawId)
  }
  return null
}

function findPopulatedMediaInProduct(product: any, mediaId: string): any {
  const candidates = extractMediaList([product?.thumbnail, product?.gallery, product?.images])
  return (
    candidates.find((item) => {
      const key = item?.id ?? item?._id
      return key != null && String(key) === mediaId && resolveRenderableMedia(item)
    }) ?? null
  )
}

async function resolveSyncedCartThumbnail(
  payload: Payload,
  product: any,
  variant: any,
): Promise<any> {
  if (variant?.image) {
    const directVariantMedia = resolveRenderableMedia(variant.image)
    if (directVariantMedia) return directVariantMedia

    const rawVariantMediaId = extractUnpopulatedMediaId(variant.image)
    if (rawVariantMediaId) {
      const embeddedMatch = findPopulatedMediaInProduct(product, rawVariantMediaId)
      if (embeddedMatch) return embeddedMatch

      const hydratedMedia = await payload
        .findByID({
          collection: 'product-media' as any,
          id: rawVariantMediaId,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      const resolvedMedia = resolveRenderableMedia(hydratedMedia)
      if (resolvedMedia) return resolvedMedia

      if (variant?.id != null) {
        const hydratedVariant = await payload
          .findByID({
            collection: 'variants' as any,
            id: String(variant.id),
            depth: 1,
            overrideAccess: true,
          })
          .catch(() => null)
        const resolvedFromVariant = resolveRenderableMedia(hydratedVariant?.image)
        if (resolvedFromVariant) return resolvedFromVariant
      }
    }
  }

  const directProductMedia = resolveRenderableMedia(
    product?.thumbnail,
    product?.gallery,
    product?.images,
  )
  if (directProductMedia) return directProductMedia

  const rawProductThumbId = extractUnpopulatedMediaId(product?.thumbnail)
  if (rawProductThumbId) {
    const hydratedThumb = await payload
      .findByID({
        collection: 'product-media' as any,
        id: rawProductThumbId,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
    const resolvedThumb = resolveRenderableMedia(hydratedThumb)
    if (resolvedThumb) return resolvedThumb
  }

  return null
}

export interface CartSyncItemInput {
  id: string
  productId: string
  variantId?: string | null
  quantity: number
  currency?: string
}

export interface CartSyncItemOutput {
  id: string
  productId: string
  variantId?: string | null
  title: string
  variantTitle?: string | null
  slug: string
  price: number
  compareAtPrice?: number | null
  currency: string
  maxInventory?: number | null
  thumbnail?: any
  shippable?: boolean
  requiresShipping?: boolean
  shippingRule?: string | null
  isSubscription?: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  exists: boolean
  isAvailable: boolean
}

export interface CartSyncResult {
  items: CartSyncItemOutput[]
}

/**
 * Pure helper to evaluate cart item stock and availability based on resolved price and inventory.
 */
export function evaluateCartItemAvailability({
  product,
  variant,
  resolvedPrice,
}: {
  product: any
  variant?: any
  resolvedPrice: { available: boolean; amountSmallest?: number; currency?: string }
}): { isAvailable: boolean; price: number; currency?: string } {
  const hasVariants =
    Boolean(product?.enableVariants) ||
    (Array.isArray(product?.variants) && product.variants.length > 0) ||
    (Array.isArray(product?.variants?.docs) && product.variants.docs.length > 0)

  if (hasVariants && !variant) {
    return {
      isAvailable: false,
      price: 0,
      currency: resolvedPrice?.currency,
    }
  }

  const inventory = variant ? (variant.inventory ?? null) : (product.inventory ?? null)
  const isSellable = isProductSellable(product)
  const isPublished = product._status ? product._status !== 'draft' : true
  const inStock = isInStockInventory(inventory)
  const isAvailable =
    isSellable &&
    isPublished &&
    inStock &&
    Boolean(resolvedPrice?.available) &&
    typeof resolvedPrice?.amountSmallest === 'number' &&
    resolvedPrice.amountSmallest >= 0

  return {
    isAvailable,
    price: isAvailable ? resolvedPrice.amountSmallest || 0 : 0,
    currency: resolvedPrice.currency,
  }
}

/**
 * Server-Side Cart Synchronization Service
 *
 * Fetches authoritative, up-to-date pricing, inventory, titles, and media
 * directly from the database for items currently stored in the client's cart.
 */
export async function syncCartItems({
  items,
  preferredCurrency = 'USD',
  payload: passedPayload,
}: {
  items: CartSyncItemInput[]
  preferredCurrency?: string
  payload?: Payload
}): Promise<CartSyncResult> {
  if (!Array.isArray(items) || items.length === 0) {
    return { items: [] }
  }

  const payload = passedPayload ?? (await getResolvedPayload())

  const uniqueProductIds = Array.from(
    new Set(items.map((i) => String(i.productId || i.id)).filter(Boolean)),
  )

  // Fetch all related products in a single batch
  const productsMap = new Map<string, any>()

  try {
    const batchResult = await payload
      .find({
        collection: 'products' as any,
        where: {
          id: { in: uniqueProductIds },
        },
        depth: 2,
        overrideAccess: true,
        pagination: false,
      })
      .catch(() => null)

    if (batchResult?.docs) {
      for (const doc of batchResult.docs) {
        productsMap.set(String(doc.id), doc)
      }
    }
  } catch {
    // Continue to individual lookups if batch query fails
  }

  // Process each cart item against database state
  const syncedItems: CartSyncItemOutput[] = []
  const resolvedEntries: Array<
    | { kind: 'missing'; item: CartSyncItemInput; rawId: string }
    | {
        kind: 'found'
        item: CartSyncItemInput
        product: any
        variant: any
        targetCurrency: string
      }
  > = []

  const variantsToResolveMap: any[] = []

  for (const item of items) {
    const rawId = String(item.productId || item.id)
    let product = productsMap.get(rawId)

    // Fallback lookup if not found in batch
    if (!product) {
      try {
        product = await payload
          .findByID({
            collection: 'products' as any,
            id: rawId,
            depth: 2,
            overrideAccess: true,
          })
          .catch(() => null)

        if (product) {
          productsMap.set(rawId, product)
        }
      } catch {
        product = null
      }
    }

    if (!product) {
      resolvedEntries.push({ kind: 'missing', item, rawId })
      continue
    }

    // Resolve variant if variantId is provided
    let variant: any = null
    if (item.variantId) {
      if (Array.isArray(product.variants)) {
        variant = product.variants.find((v: any) => String(v.id) === String(item.variantId))
      } else if (Array.isArray(product.variants?.docs)) {
        variant = product.variants.docs.find((v: any) => String(v.id) === String(item.variantId))
      }
      if (!variant) {
        try {
          variant = await payload
            .findByID({
              collection: 'variants' as any,
              id: String(item.variantId),
              depth: 2,
              overrideAccess: true,
            })
            .catch(() => null)
        } catch {
          variant = null
        }
      }
      if (variant) {
        variantsToResolveMap.push(variant)
      }
    }

    const targetCurrency = (preferredCurrency || item.currency || 'USD').toUpperCase()
    resolvedEntries.push({ kind: 'found', item, product, variant, targetCurrency })
  }

  const [optionToTypeMap, activeRates] = await Promise.all([
    variantsToResolveMap.length > 0
      ? buildOptionToVariantTypeMapFromPayload(payload, variantsToResolveMap)
      : Promise.resolve(new Map<string, string>()),
    resolvedEntries.some((e) => e.kind === 'found')
      ? getActiveRates(payload)
      : Promise.resolve(null),
  ])

  const storeBaseCurrency = (activeRates?.base || 'USD').toUpperCase()

  for (const entry of resolvedEntries) {
    if (entry.kind === 'missing') {
      const { item, rawId } = entry
      syncedItems.push({
        id: item.id,
        productId: rawId,
        variantId: item.variantId ? String(item.variantId) : null,
        title: '',
        variantTitle: null,
        slug: '',
        price: 0,
        compareAtPrice: null,
        currency: item.currency || preferredCurrency,
        maxInventory: 0,
        thumbnail: null,
        exists: false,
        isAvailable: false,
      })
      continue
    }

    const { item, product, variant, targetCurrency } = entry

    // If a variantId was requested but the variant no longer exists or is hidden/mismatched, mark unavailable immediately
    if (
      item.variantId &&
      (!variant || !isVariantMatchingProductTypes(variant, product.variantTypes, optionToTypeMap))
    ) {
      syncedItems.push({
        id: item.id,
        productId: String(product.id),
        variantId: String(item.variantId),
        title: product.title || 'Product',
        variantTitle: null,
        slug: product.slug || String(product.id),
        price: 0,
        compareAtPrice: null,
        currency: targetCurrency,
        maxInventory: 0,
        thumbnail: await resolveSyncedCartThumbnail(payload, product, null),
        exists: true,
        isAvailable: false,
      })
      continue
    }

    // When a variant does not define its own pricing, inherit pricing from its parent product.
    // Otherwise resolve strictly against the variant (without falling back across fixed currencies in manual mode).
    const inheritParentPrice = Boolean(variant && !hasVariantOwnPricing(variant, storeBaseCurrency))
    let resolvedPrice = await getItemPrice(variant ?? product, {
      targetCurrency,
      payload,
      ...(inheritParentPrice ? { parentDoc: product } : {}),
    })
    if (
      !resolvedPrice.available &&
      variant &&
      (inheritParentPrice || activeRates?.mode !== 'manual')
    ) {
      resolvedPrice = await getItemPrice(product, { targetCurrency, payload })
    }

    const inventory = variant ? (variant.inventory ?? null) : (product.inventory ?? null)
    const { isAvailable, price } = evaluateCartItemAvailability({
      product,
      variant,
      resolvedPrice,
    })

    const isShippable = isProductShippable(product)

    const isSubscription = Boolean(product.isSubscription)
    const subscriptionInterval = isSubscription
      ? (product.subscriptionInterval as 'day' | 'week' | 'month' | 'year') || 'month'
      : undefined

    syncedItems.push({
      id: item.id,
      productId: String(product.id),
      variantId: item.variantId ? String(item.variantId) : null,
      title: product.title || 'Product',
      variantTitle: variant?.title ?? null,
      slug: product.slug || String(product.id),
      price,
      compareAtPrice: resolvedPrice.compareAtAmountSmallest ?? null,
      currency: resolvedPrice.currency || targetCurrency,
      maxInventory: getMaxPurchasableQuantity(inventory),
      thumbnail: await resolveSyncedCartThumbnail(payload, product, variant),
      shippable: isShippable,
      requiresShipping: isShippable,
      shippingRule: product.shippingRule ?? null,
      isSubscription,
      subscriptionInterval,
      exists: true,
      isAvailable,
    })
  }

  return { items: syncedItems }
}
