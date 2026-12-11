import type { RoundingMode } from '../../core/utils/currency'
import { resolvePrice, type CurrencyConversionMode } from '../../payments/currency/resolvePrice'
import { hasVariantOwnPricing } from '../../payments/currency/resolveItemPrice'
import type { PayableItem } from '../../payments/types/payable'
import { isProductShippable } from '../utils/shippable'

export interface ProductPayableOptions {
  /** Optional variant document ID */
  variantId?: string | null
  /** Optional pre-fetched variant document (used by batched checkout validation to avoid N+1 queries) */
  variant?: Record<string, any> | null
  /** Line-item quantity (defaults to `1`) */
  quantity?: number
  /** Customer / checkout target ISO 4217 currency */
  targetCurrency: string
  /** Store default ISO 4217 currency from `WebsiteSettings.defaultCurrency` */
  storeCurrency: string
  /** Store FX conversion mode (defaults to `'manual'`) */
  conversionMode?: CurrencyConversionMode
  /** Store-base FX rate map (`1 <storeCurrency> = X <targetCurrency>`) */
  rates?: Record<string, number | undefined> | null
  /** Optional FX markup spread percentage */
  spreadPercent?: number
  /** Optional rounding rule after FX conversion */
  roundingMode?: RoundingMode
  /** Optional allowlist of store-enabled ISO 4217 currency codes */
  enabledCurrencies?: string[]
  /** Override collection slug if products collection was renamed (defaults to `'products'`) */
  collectionSlug?: string
}

function extractImageUrl(media: unknown): string | null {
  if (!media) return null
  if (typeof media === 'string') {
    return media.startsWith('/') || media.startsWith('http') ? media : null
  }
  if (typeof media === 'object') {
    const obj = media as Record<string, any>
    if (typeof obj.url === 'string' && obj.url) return obj.url
    if (obj.image) return extractImageUrl(obj.image)
  }
  return null
}

function extractVariantFromProduct(
  product: Record<string, any>,
  variantId: string,
): Record<string, any> | null {
  const rawVariants = product?.variants
  const list: any[] = Array.isArray(rawVariants)
    ? rawVariants
    : Array.isArray(rawVariants?.docs)
      ? rawVariants.docs
      : []

  for (const entry of list) {
    if (entry && typeof entry === 'object' && String(entry.id) === String(variantId)) {
      return entry as Record<string, any>
    }
  }
  return null
}

/**
 * Canonical adapter converting a Payload `products` document (and optional `variants` document)
 * into a {@link PayableItem}.
 *
 * Normative `docs/money-contract.md` guarantees:
 * - `product.priceIn<CUR>` and `variant.priceIn<CUR>` are ALREADY stored in integer smallest units;
 *   `toSmallestUnit` is NEVER called on them (preventing 100× / 1000× inflation).
 * - Never reads non-existent `variant.priceInCents` or unsafe `product.price`.
 * - Strictly honours `priceIn<CUR>Enabled` and store FX rules via `resolvePrice()`.
 */
export function productToPayableItem(
  product: Record<string, any>,
  opts: ProductPayableOptions,
): PayableItem {
  if (!product || typeof product !== 'object') {
    throw new Error('[productToPayableItem] Invalid product document.')
  }

  const targetUpper = (opts.targetCurrency || '').trim().toUpperCase()
  const storeUpper = (opts.storeCurrency || '').trim().toUpperCase()
  if (!targetUpper || !storeUpper) {
    throw new Error('[productToPayableItem] Both targetCurrency and storeCurrency are required.')
  }

  const quantity = Math.max(1, Math.floor(Number(opts.quantity ?? 1) || 1))
  const productTitle = String(product.title || product.name || product.id || 'Product')

  let resolvedVariant: Record<string, any> | null = null
  const requestedVariantId = opts.variantId ? String(opts.variantId) : null

  if (opts.variant && typeof opts.variant === 'object') {
    if (requestedVariantId && String(opts.variant.id) !== requestedVariantId) {
      throw new Error(
        `Variant mismatch for product "${productTitle}": expected "${requestedVariantId}", received "${opts.variant.id}".`,
      )
    }
    resolvedVariant = opts.variant
  } else if (requestedVariantId) {
    resolvedVariant = extractVariantFromProduct(product, requestedVariantId)
    if (!resolvedVariant) {
      throw new Error(
        `Variant "${requestedVariantId}" was not found for product "${productTitle}".`,
      )
    }
  }

  const priceSource =
    resolvedVariant && hasVariantOwnPricing(resolvedVariant, storeUpper) ? resolvedVariant : product

  const priceResult = resolvePrice({
    overrides: priceSource,
    targetCurrency: targetUpper,
    baseCurrency: storeUpper,
    mode: opts.conversionMode ?? 'manual',
    rates: opts.rates,
    spreadPercent: opts.spreadPercent,
    roundingMode: opts.roundingMode,
    enabledCurrencies: opts.enabledCurrencies,
  })

  if (!priceResult.available) {
    throw new Error(
      `Product "${productTitle}" is not available for purchase in ${targetUpper} (${priceResult.unavailableReason}).`,
    )
  }

  let compareAtAmount: number | null = null
  if (!priceResult.isConverted) {
    const enabledVal = priceSource[`priceIn${targetUpper}Enabled`]
    const rawCompare = priceSource[`compareAtPriceIn${targetUpper}`]
    if (
      (enabledVal === true || (targetUpper === storeUpper && enabledVal !== false)) &&
      typeof rawCompare === 'number' &&
      Number.isFinite(rawCompare) &&
      rawCompare > priceResult.smallestUnitAmount
    ) {
      compareAtAmount = Math.round(rawCompare)
    }
  }

  const isShippable = isProductShippable(product)

  const taxable = product.taxable !== false

  const variantTitle =
    resolvedVariant && typeof resolvedVariant.title === 'string' && resolvedVariant.title.trim()
      ? resolvedVariant.title.trim()
      : undefined

  const imageUrl =
    extractImageUrl(resolvedVariant?.image) ??
    extractImageUrl(product.thumbnail) ??
    extractImageUrl(Array.isArray(product.gallery) ? product.gallery[0] : null) ??
    extractImageUrl(Array.isArray(product.images) ? product.images[0] : null) ??
    extractImageUrl(product.meta?.image)

  const isSubscription = Boolean(product.isSubscription)
  const subscriptionInterval = isSubscription
    ? (product.subscriptionInterval as 'day' | 'week' | 'month' | 'year') || 'month'
    : undefined

  return {
    id: String(product.id),
    collection: opts.collectionSlug || 'products',
    type: isSubscription ? 'subscription' : 'product',
    title: productTitle,
    subtitle: variantTitle,
    imageUrl,
    unitAmount: priceResult.smallestUnitAmount,
    compareAtAmount,
    currency: targetUpper,
    quantity,
    shippable: isShippable,
    requiresShipping: isShippable,
    taxable,
    variantId: resolvedVariant ? String(resolvedVariant.id) : requestedVariantId,
    metadata: {
      slug: product.slug ?? null,
      sku: resolvedVariant?.sku ?? product.sku ?? null,
      priceSource: priceResult.isConverted
        ? 'converted'
        : targetUpper === storeUpper
          ? 'base'
          : 'override',
      appliedRate: priceResult.rateUsed ?? null,
      shippingRule: product.shippingRule ?? null,
      isSubscription,
      subscriptionInterval,
    },
  }
}
