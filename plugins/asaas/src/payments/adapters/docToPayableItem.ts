import { toSmallestUnit } from '../../core/utils/currency'
import { resolvePrice } from '../currency/resolvePrice'
import type {
  PayableCollectionConfig,
  PayableItem,
  ResolvePayableItemArgs,
} from '../types/payable'

function extractGenericImageUrl(doc: Record<string, any>): string | null {
  const candidates = [doc?.thumbnail, doc?.coverImage, doc?.bannerImage, doc?.image, doc?.meta?.image]
  for (const candidate of candidates) {
    if (!candidate) continue
    if (typeof candidate === 'string') {
      if (candidate.startsWith('/') || candidate.startsWith('http')) return candidate
      continue
    }
    if (typeof candidate === 'object') {
      const obj = candidate as Record<string, any>
      if (typeof obj.url === 'string' && obj.url) return obj.url
      if (obj.media && typeof obj.media === 'object' && typeof obj.media.url === 'string') {
        return obj.media.url
      }
      if (obj.image && typeof obj.image === 'object' && typeof obj.image.url === 'string') {
        return obj.image.url
      }
    }
  }
  return null
}

/**
 * Default adapter resolving any custom {@link PayableCollectionConfig} document
 * (e.g. `courses`, `events`, `tickets`, `donations`) into a {@link PayableItem}.
 *
 * Supports both official developer pricing patterns (`docs/money-contract.md` §2.2, Plan §11):
 * 1. **Canonical Multi-Currency Triad (`payableFields()`)**: resolves `priceIn<CUR>`,
 *    `compareAtPriceIn<CUR>`, and `priceIn<CUR>Enabled` directly in integer smallest units.
 * 2. **Scalar Base-Currency Field (`config.priceField`)**: reads `doc[config.priceField]` +
 *    `doc[config.currencyField ?? 'currency']` (converting via `toSmallestUnit` only when
 *    `config.priceUnit === 'major'`) and passes through `resolvePrice()`.
 */
export async function docToPayableItem<TDoc extends Record<string, any> = Record<string, any>>(
  config: PayableCollectionConfig<TDoc>,
  args: ResolvePayableItemArgs<TDoc>,
): Promise<PayableItem> {
  if (typeof config.resolvePayableItem === 'function') {
    return await config.resolvePayableItem(args)
  }

  const {
    doc,
    collectionSlug,
    quantity: rawQuantity,
    targetCurrency,
    storeCurrency,
    conversionMode,
    rates,
    spreadPercent,
    roundingMode,
    enabledCurrencies,
  } = args

  if (!doc || typeof doc !== 'object') {
    throw new Error(`[docToPayableItem] Invalid document for collection "${collectionSlug}".`)
  }

  const targetUpper = (targetCurrency || '').trim().toUpperCase()
  const storeUpper = (storeCurrency || '').trim().toUpperCase()
  if (!targetUpper || !storeUpper) {
    throw new Error(
      `[docToPayableItem] Both targetCurrency and storeCurrency are required for "${collectionSlug}".`,
    )
  }

  const quantity = Math.max(1, Math.floor(Number(rawQuantity ?? 1) || 1))
  const titleKey = config.titleField || 'title'
  const rawTitle = doc[titleKey] ?? doc.title ?? doc.name ?? doc.id ?? collectionSlug
  const title =
    typeof rawTitle === 'object' && rawTitle !== null
      ? String(rawTitle.en ?? Object.values(rawTitle)[0] ?? doc.id)
      : String(rawTitle)

  let priceResult
  if (config.priceField) {
    const rawScalar = doc[config.priceField]
    if (typeof rawScalar !== 'number' || !Number.isFinite(rawScalar) || rawScalar < 0) {
      throw new Error(
        `Item "${title}" in "${collectionSlug}" does not have a valid "${config.priceField}" price.`,
      )
    }
    const currencyKey = config.currencyField || 'currency'
    const baseCurrency = (
      typeof doc[currencyKey] === 'string' && doc[currencyKey].trim()
        ? doc[currencyKey]
        : storeUpper
    )
      .trim()
      .toUpperCase()

    const baseSmallest =
      config.priceUnit === 'major'
        ? toSmallestUnit(rawScalar, baseCurrency)
        : Math.round(rawScalar)

    priceResult = resolvePrice({
      overrides: doc,
      baseAmount: baseSmallest,
      isSmallestUnit: true,
      baseCurrency,
      targetCurrency: targetUpper,
      mode: conversionMode,
      rates,
      spreadPercent,
      roundingMode,
      enabledCurrencies,
    })
  } else {
    priceResult = resolvePrice({
      overrides: doc,
      targetCurrency: targetUpper,
      baseCurrency: storeUpper,
      mode: conversionMode,
      rates,
      spreadPercent,
      roundingMode,
      enabledCurrencies,
    })
  }

  if (!priceResult.available) {
    throw new Error(
      `Item "${title}" in "${collectionSlug}" is not available for purchase in ${targetUpper} (${priceResult.unavailableReason}).`,
    )
  }

  let compareAtAmount: number | null = null
  if (!priceResult.isConverted) {
    const enabledVal = doc[`priceIn${targetUpper}Enabled`]
    const rawCompare = doc[`compareAtPriceIn${targetUpper}`]
    if (
      (enabledVal === true || (targetUpper === storeUpper && enabledVal !== false)) &&
      typeof rawCompare === 'number' &&
      Number.isFinite(rawCompare) &&
      rawCompare > priceResult.smallestUnitAmount
    ) {
      compareAtAmount = Math.round(rawCompare)
    }
  }

  const isShippable =
    typeof config.shippable === 'function'
      ? Boolean(config.shippable(doc))
      : typeof config.shippable === 'boolean'
        ? config.shippable
        : typeof config.requiresShipping === 'function'
          ? Boolean(config.requiresShipping(doc))
          : typeof config.requiresShipping === 'boolean'
            ? config.requiresShipping
            : typeof doc.shippable === 'boolean'
              ? doc.shippable
              : Boolean(doc.requiresShipping)

  const taxable =
    typeof config.taxable === 'function'
      ? Boolean(config.taxable(doc))
      : typeof config.taxable === 'boolean'
        ? config.taxable
        : doc.taxable !== false

  return {
    id: String(doc.id),
    collection: collectionSlug,
    type: config.itemType,
    title,
    imageUrl: extractGenericImageUrl(doc),
    unitAmount: priceResult.smallestUnitAmount,
    compareAtAmount,
    currency: targetUpper,
    quantity,
    shippable: isShippable,
    requiresShipping: isShippable,
    taxable,
    metadata: {
      slug: doc.slug ?? null,
      priceSource: priceResult.isConverted
        ? 'converted'
        : targetUpper === storeUpper
          ? 'base'
          : 'override',
      appliedRate: priceResult.rateUsed ?? null,
    },
  }
}
