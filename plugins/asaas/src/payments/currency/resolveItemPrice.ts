import { applyRounding, fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { formatAmount } from '../../core/utils/formatPrice'
import type { CurrencyConversionMode, RoundingMode } from './resolvePrice'

export interface ResolvedItemPrice {
  /** Whether the price was successfully resolved and is available for purchase. */
  available: boolean
  /** Major unit amount (e.g. 100.00, 29.99, 12.345). 0 when unavailable. */
  amount: number
  /** Integer smallest unit amount (e.g. 10000, 2999, 12345). 0 when unavailable. */
  amountSmallest: number
  /** Currency code under which the price is resolved (e.g. 'SAR', 'EUR', 'USD'). */
  currency: string
  /** Formatted localized currency string (e.g. "£29.99", "100.00 ر.س"). */
  formatted: string
  /** Whether a discount compare-at price is available and greater than amount. */
  hasDiscount: boolean
  /** Original compare-at price in major units, or null. */
  compareAtAmount: number | null
  /** Original compare-at price in integer smallest units, or null. */
  compareAtAmountSmallest: number | null
  /** Formatted compare-at price string, or null. */
  formattedCompare: string | null
  /** Integer discount percentage (0-100). */
  discountPercent: number
  /** How this price was resolved. */
  resolutionType:
    | 'base_identity'
    | 'explicit_triad'
    | 'fx_converted'
    | 'base_fallback'
    | 'parent_inherited'
    | 'unavailable'
  /** True when converted via static rates lookup table or live FX API. */
  isConverted: boolean
  /** Active exchange rate applied during FX conversion, if converted. */
  rateApplied?: number
  /** Reason code when price is unavailable. */
  unavailableReason?: string
}

export interface ResolveItemPriceOptions {
  /** Target ISO currency code. Defaults to store defaultCurrency if omitted. */
  targetCurrency?: string
  /** Base currency of the store. Defaults to 'USD' or settings.defaultCurrency. */
  baseCurrency?: string
  /** Conversion mode: 'manual' | 'static_rates' | 'live_api'. Defaults to 'manual'. */
  conversionMode?: CurrencyConversionMode
  /** Rate lookup table where rates[CUR] = units of CUR per 1 unit of baseCurrency. */
  rates?: Record<string, number | undefined> | null
  /** Decimals-aware rounding mode for FX converted prices. Defaults to 'roundTo99'. */
  roundingMode?: RoundingMode
  /** Percentage spread markup applied to FX conversions (e.g. 2.0). */
  spreadPercent?: number
  /** Allowed currencies for the store. If targetCurrency is not allowed, returns unavailable. */
  enabledCurrencies?: readonly string[]
  /** Optional locale for string formatting (e.g. 'en', 'ar'). */
  locale?: string
  /** Whether zero is accepted as a valid free price. Defaults to false. */
  allowZero?: boolean
  /** Fallback to base currency when target conversion cannot be performed. Defaults to false. */
  fallbackToBase?: boolean
  /** When item is a raw number, whether it is in integer smallest units (cents). Defaults to true. */
  isSmallestUnit?: boolean
  /**
   * Parent product document to inherit pricing from when the item (variant)
   * does not have its own explicit per-currency triad pricing.
   * Only used when conversionMode === 'manual' and the item has no explicit price.
   */
  parentDoc?: Record<string, any> | null
  /** Optional pre-fetched WebsiteSettings object to automatically populate options. */
  settings?: any
}

/**
 * Checks whether a variant document defines its own per-currency triad pricing.
 * When `false`, the variant inherits pricing from its parent product.
 */
export function hasVariantOwnPricing(
  variant: Record<string, any> | null | undefined,
  storeUpper: string,
): boolean {
  if (!variant || typeof variant !== 'object') return false

  for (const [key, value] of Object.entries(variant)) {
    if (key.startsWith('priceIn') && key.endsWith('Enabled') && value === true) {
      const priceKey = key.slice(0, -'Enabled'.length)
      const amount = variant[priceKey]
      if (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0) {
        return true
      }
    }
  }

  const baseEnabled = variant[`priceIn${storeUpper}Enabled`]
  const basePrice = variant[`priceIn${storeUpper}`]
  if (
    baseEnabled !== false &&
    typeof basePrice === 'number' &&
    Number.isFinite(basePrice) &&
    basePrice >= 0
  ) {
    return true
  }

  return false
}

function unavailableResult(currency: string, reason: string): ResolvedItemPrice {
  return {
    available: false,
    amount: 0,
    amountSmallest: 0,
    currency,
    formatted: '—',
    hasDiscount: false,
    compareAtAmount: null,
    compareAtAmountSmallest: null,
    formattedCompare: null,
    discountPercent: 0,
    resolutionType: 'unavailable',
    isConverted: false,
    unavailableReason: reason,
  }
}

/**
 * Resolves the base price and optional compare-at discount in integer smallest units from any item
 * (Product, Course, Service, Variant, or custom object).
 */
function extractItemBaseSmallest(
  item: unknown,
  baseCurrency: string,
  rates?: Record<string, number | undefined> | null,
  isSmallestUnit: boolean = true,
  conversionMode: CurrencyConversionMode = 'manual',
): { baseSmallest: number | null; baseCompareSmallest: number | null } {
  if (item == null) return { baseSmallest: null, baseCompareSmallest: null }

  // Case 1: item is a number
  if (typeof item === 'number') {
    if (!Number.isFinite(item) || item < 0) return { baseSmallest: null, baseCompareSmallest: null }
    const rawSmallest = isSmallestUnit ? Math.round(item) : toSmallestUnit(item, baseCurrency)
    return { baseSmallest: rawSmallest, baseCompareSmallest: null }
  }

  if (typeof item !== 'object') return { baseSmallest: null, baseCompareSmallest: null }

  const doc = item as Record<string, any>
  const baseUpper = baseCurrency.toUpperCase()

  // 1. Direct priceIn<BASE> (must not be explicitly disabled via priceIn<BASE>Enabled === false)
  const baseKey = `priceIn${baseUpper}`
  const baseEnabledKey = `priceIn${baseUpper}Enabled`
  if (
    doc[baseEnabledKey] !== false &&
    typeof doc[baseKey] === 'number' &&
    Number.isFinite(doc[baseKey]) &&
    doc[baseKey] >= 0
  ) {
    const smallest = Math.round(doc[baseKey])
    let compareSmallest: number | null = null
    const compKey = `compareAtPriceIn${baseUpper}`
    if (
      typeof doc[compKey] === 'number' &&
      Number.isFinite(doc[compKey]) &&
      doc[compKey] > smallest
    ) {
      compareSmallest = Math.round(doc[compKey])
    }
    return { baseSmallest: smallest, baseCompareSmallest: compareSmallest }
  }

  // 2. storePrice / compareAtPrice (canonical payable property in smallest units)
  if (
    typeof doc.storePrice === 'number' &&
    Number.isFinite(doc.storePrice) &&
    doc.storePrice >= 0
  ) {
    const smallest = Math.round(doc.storePrice)
    let compareSmallest: number | null = null
    if (
      typeof doc.compareAtPrice === 'number' &&
      Number.isFinite(doc.compareAtPrice) &&
      doc.compareAtPrice > smallest
    ) {
      compareSmallest = Math.round(doc.compareAtPrice)
    }
    return { baseSmallest: smallest, baseCompareSmallest: compareSmallest }
  }

  // 3. Major units (scalar price + currency fields, e.g. Pattern A collections)
  if (typeof doc.price === 'number' && Number.isFinite(doc.price) && doc.price >= 0) {
    const currency =
      typeof doc.currency === 'string' && doc.currency.trim()
        ? doc.currency.trim().toUpperCase()
        : baseUpper
    const smallest = toSmallestUnit(doc.price, currency)
    let compareSmallest: number | null = null
    if (
      typeof doc.compareAtPrice === 'number' &&
      Number.isFinite(doc.compareAtPrice) &&
      doc.compareAtPrice > doc.price
    ) {
      compareSmallest = toSmallestUnit(doc.compareAtPrice, currency)
    }
    // If currency equals baseUpper, we have our base
    if (currency === baseUpper) {
      return { baseSmallest: smallest, baseCompareSmallest: compareSmallest }
    }
    // Otherwise convert from currency to baseUpper only in automated FX modes
    if (
      conversionMode !== 'manual' &&
      rates &&
      typeof rates[currency] === 'number' &&
      rates[currency]! > 0
    ) {
      const derivedBase = toSmallestUnit(doc.price / rates[currency]!, baseUpper)
      return {
        baseSmallest: derivedBase,
        baseCompareSmallest: compareSmallest
          ? toSmallestUnit(
              fromSmallestUnit(compareSmallest, currency) / rates[currency]!,
              baseUpper,
            )
          : null,
      }
    }
  }

  // Never fabricate a missing base triad price from another currency:
  // both manual mode and backend resolvePrice() require an explicit base price when priceIn<BASE> is missing.
  return { baseSmallest: null, baseCompareSmallest: null }
}

function resolveLowestVariantTriadPrice(
  item: unknown,
  targetCurrency: string,
  allowZero: boolean,
  locale: string | undefined,
): ResolvedItemPrice | null {
  if (!item || typeof item !== 'object') return null
  const doc = item as Record<string, any>
  const rawVariants = Array.isArray(doc.variants)
    ? doc.variants
    : Array.isArray(doc.variants?.docs)
      ? doc.variants.docs
      : null

  if (!rawVariants || rawVariants.length === 0) return null

  const pricedVariants = rawVariants.filter((v: any) => {
    if (!v || typeof v !== 'object') return false
    const vPrice = v[`priceIn${targetCurrency}`]
    const vEnabled = v[`priceIn${targetCurrency}Enabled`]
    return (
      typeof vPrice === 'number' &&
      Number.isFinite(vPrice) &&
      (vPrice > 0 || (allowZero && vPrice === 0)) &&
      vEnabled !== false
    )
  })

  if (pricedVariants.length === 0) return null

  const sorted = [...pricedVariants].sort(
    (a: any, b: any) => a[`priceIn${targetCurrency}`] - b[`priceIn${targetCurrency}`],
  )
  const minVariant = sorted[0]
  const smallest = Math.round(minVariant[`priceIn${targetCurrency}`])
  const triadCompare =
    typeof minVariant[`compareAtPriceIn${targetCurrency}`] === 'number' &&
    Number.isFinite(minVariant[`compareAtPriceIn${targetCurrency}`]) &&
    minVariant[`compareAtPriceIn${targetCurrency}`] > smallest
      ? Math.round(minVariant[`compareAtPriceIn${targetCurrency}`])
      : null
  const hasDiscount = triadCompare != null
  const discountPercent = hasDiscount
    ? Math.round(((triadCompare! - smallest) / triadCompare!) * 100)
    : 0

  return {
    available: true,
    amount: fromSmallestUnit(smallest, targetCurrency),
    amountSmallest: smallest,
    currency: targetCurrency,
    formatted: formatAmount(smallest, targetCurrency, locale),
    hasDiscount,
    compareAtAmount: hasDiscount ? fromSmallestUnit(triadCompare!, targetCurrency) : null,
    compareAtAmountSmallest: hasDiscount ? triadCompare : null,
    formattedCompare: hasDiscount ? formatAmount(triadCompare!, targetCurrency, locale) : null,
    discountPercent,
    resolutionType: 'explicit_triad',
    isConverted: false,
  }
}

/**
 * Universal Isomorphic Item Price Resolver
 *
 * Resolves any catalog document (Product, Variant, Course, Service) or raw price into `targetCurrency`
 * strictly conforming to `money-contract.md`:
 *
 * - When `conversionMode === 'static_rates'` (Lookup Table) or `conversionMode === 'live_api'`:
 *   Automated FX conversion from `baseCurrency` ALWAYS overrides any manual fixed per-currency prices.
 * - When `conversionMode === 'manual'` ("Fixed Price Per Currency"):
 *   Explicit per-currency prices (`priceIn<targetCurrency>`) are strictly required. Unpriced items return unavailable.
 */
export function resolveItemPrice(
  item: unknown,
  options: ResolveItemPriceOptions = {},
): ResolvedItemPrice {
  const settings = options.settings
  const baseCurrency = (options.baseCurrency || settings?.defaultCurrency || 'USD')
    .trim()
    .toUpperCase()

  const targetCurrency = (options.targetCurrency || baseCurrency).trim().toUpperCase()

  const rawMode = options.conversionMode || settings?.currencyConversionMode
  const conversionMode: CurrencyConversionMode =
    rawMode === 'static_rates' || rawMode === 'live_api' ? rawMode : 'manual'

  let rates: Record<string, number | undefined> | null = options.rates ?? null
  if (!rates && settings) {
    if (conversionMode === 'static_rates' && Array.isArray(settings.staticRates)) {
      rates = {}
      for (const row of settings.staticRates) {
        if (
          row?.currency &&
          typeof row?.rate === 'number' &&
          Number.isFinite(row.rate) &&
          row.rate > 0
        ) {
          rates[String(row.currency).trim().toUpperCase()] = row.rate
        }
      }
    } else if (conversionMode === 'live_api' && settings.fxApiConfig?.cachedRates) {
      rates = {}
      for (const [code, r] of Object.entries(settings.fxApiConfig.cachedRates)) {
        const num = typeof r === 'number' ? r : Number(r)
        if (Number.isFinite(num) && num > 0) {
          rates[code.trim().toUpperCase()] = num
        }
      }
    }
  }

  const roundingMode: RoundingMode =
    options.roundingMode || (settings?.roundingMode as RoundingMode) || 'roundTo99'

  const spreadPercent =
    typeof options.spreadPercent === 'number' && Number.isFinite(options.spreadPercent)
      ? options.spreadPercent
      : typeof settings?.fxApiConfig?.spreadPercent === 'number' &&
          Number.isFinite(settings.fxApiConfig.spreadPercent)
        ? settings.fxApiConfig.spreadPercent
        : 0

  const enabledCurrencies =
    options.enabledCurrencies || settings?.supportedCurrencies || settings?.currencies

  const allowZero = options.allowZero !== false
  const locale = options.locale

  // Enabled currency gate
  if (enabledCurrencies && enabledCurrencies.length > 0) {
    const allowedSet = new Set(enabledCurrencies.map((c: string) => String(c).trim().toUpperCase()))
    if (!allowedSet.has(targetCurrency)) {
      return unavailableResult(targetCurrency, 'currency_disabled')
    }
  }

  const isSmallestUnit = options.isSmallestUnit !== false

  // Extract base amounts
  const { baseSmallest, baseCompareSmallest } = extractItemBaseSmallest(
    item,
    baseCurrency,
    rates,
    isSmallestUnit,
    conversionMode,
  )
  const isBasePriced =
    baseSmallest !== null && (baseSmallest > 0 || (allowZero && baseSmallest === 0))

  // Identity short-circuit: target equals base
  if (targetCurrency === baseCurrency) {
    if (!isBasePriced) {
      // Inherit from parentDoc when variant defines no own pricing
      if (
        conversionMode === 'manual' &&
        options.parentDoc &&
        typeof options.parentDoc === 'object' &&
        !hasVariantOwnPricing(item as Record<string, any>, baseCurrency)
      ) {
        const { baseSmallest: pBase, baseCompareSmallest: pComp } = extractItemBaseSmallest(
          options.parentDoc as Record<string, any>,
          baseCurrency,
          rates,
          isSmallestUnit,
          conversionMode,
        )
        const pPriced = pBase !== null && (pBase > 0 || (allowZero && pBase === 0))
        if (pPriced) {
          const hasDiscount = pComp != null && pComp > pBase!
          const discountPercent = hasDiscount ? Math.round(((pComp! - pBase!) / pComp!) * 100) : 0
          return {
            available: true,
            amount: fromSmallestUnit(pBase!, targetCurrency),
            amountSmallest: pBase!,
            currency: targetCurrency,
            formatted: formatAmount(pBase!, targetCurrency, locale),
            hasDiscount,
            compareAtAmount: hasDiscount ? fromSmallestUnit(pComp!, targetCurrency) : null,
            compareAtAmountSmallest: hasDiscount ? pComp : null,
            formattedCompare: hasDiscount ? formatAmount(pComp!, targetCurrency, locale) : null,
            discountPercent,
            resolutionType: 'parent_inherited',
            isConverted: false,
          }
        }
      }
      if (!options.parentDoc) {
        const minVariantResult = resolveLowestVariantTriadPrice(
          item,
          targetCurrency,
          allowZero,
          locale,
        )
        if (minVariantResult) {
          return minVariantResult
        }
      }
      return unavailableResult(baseCurrency, 'unpriced')
    }
    const hasDiscount = baseCompareSmallest != null && baseCompareSmallest > baseSmallest!
    const discountPercent = hasDiscount
      ? Math.round(((baseCompareSmallest! - baseSmallest!) / baseCompareSmallest!) * 100)
      : 0

    return {
      available: true,
      amount: fromSmallestUnit(baseSmallest!, targetCurrency),
      amountSmallest: baseSmallest!,
      currency: targetCurrency,
      formatted: formatAmount(baseSmallest!, targetCurrency, locale),
      hasDiscount,
      compareAtAmount: hasDiscount ? fromSmallestUnit(baseCompareSmallest!, targetCurrency) : null,
      compareAtAmountSmallest: hasDiscount ? baseCompareSmallest : null,
      formattedCompare: hasDiscount
        ? formatAmount(baseCompareSmallest!, targetCurrency, locale)
        : null,
      discountPercent,
      resolutionType: 'base_identity',
      isConverted: false,
    }
  }

  // 1. Manual mode ("Fixed Price Per Currency"): strictly requires explicit per-currency price
  if (conversionMode === 'manual') {
    if (typeof item === 'number') {
      // Scalar numerical amounts are concrete amounts, not catalog documents requiring per-currency overrides
      return {
        available: true,
        amount: fromSmallestUnit(baseSmallest!, targetCurrency),
        amountSmallest: baseSmallest!,
        currency: targetCurrency,
        formatted: formatAmount(baseSmallest!, targetCurrency, locale),
        hasDiscount: false,
        compareAtAmount: null,
        compareAtAmountSmallest: null,
        formattedCompare: null,
        discountPercent: 0,
        resolutionType: 'base_identity',
        isConverted: false,
      }
    }

    if (item && typeof item === 'object') {
      const doc = item as Record<string, any>
      const triadPrice = doc[`priceIn${targetCurrency}`]
      const triadEnabled = doc[`priceIn${targetCurrency}Enabled`]

      if (
        typeof triadPrice === 'number' &&
        Number.isFinite(triadPrice) &&
        (triadPrice > 0 || (allowZero && triadPrice === 0)) &&
        triadEnabled !== false
      ) {
        const smallest = Math.round(triadPrice)
        const triadCompare =
          typeof doc[`compareAtPriceIn${targetCurrency}`] === 'number' &&
          Number.isFinite(doc[`compareAtPriceIn${targetCurrency}`]) &&
          doc[`compareAtPriceIn${targetCurrency}`] > smallest
            ? Math.round(doc[`compareAtPriceIn${targetCurrency}`])
            : null
        const hasDiscount = triadCompare != null
        const discountPercent = hasDiscount
          ? Math.round(((triadCompare! - smallest) / triadCompare!) * 100)
          : 0

        return {
          available: true,
          amount: fromSmallestUnit(smallest, targetCurrency),
          amountSmallest: smallest,
          currency: targetCurrency,
          formatted: formatAmount(smallest, targetCurrency, locale),
          hasDiscount,
          compareAtAmount: hasDiscount ? fromSmallestUnit(triadCompare!, targetCurrency) : null,
          compareAtAmountSmallest: hasDiscount ? triadCompare : null,
          formattedCompare: hasDiscount
            ? formatAmount(triadCompare!, targetCurrency, locale)
            : null,
          discountPercent,
          resolutionType: 'explicit_triad',
          isConverted: false,
        }
      }

      // If this document is a parent product with variants, check if any variant is explicitly priced in targetCurrency
      const minVariantResult = resolveLowestVariantTriadPrice(
        doc,
        targetCurrency,
        allowZero,
        locale,
      )
      if (minVariantResult) {
        return minVariantResult
      }
    }

    // No explicit price in target currency in manual mode
    if (options.fallbackToBase && isBasePriced) {
      return {
        available: true,
        amount: fromSmallestUnit(baseSmallest!, baseCurrency),
        amountSmallest: baseSmallest!,
        currency: baseCurrency,
        formatted: formatAmount(baseSmallest!, baseCurrency, locale),
        hasDiscount: false,
        compareAtAmount: null,
        compareAtAmountSmallest: null,
        formattedCompare: null,
        discountPercent: 0,
        resolutionType: 'base_fallback',
        isConverted: false,
      }
    }

    // parentDoc inheritance: when item is a variant with no own pricing,
    // fall back to the parent product's triad pricing in manual mode.
    if (
      options.parentDoc &&
      typeof options.parentDoc === 'object' &&
      !hasVariantOwnPricing(item as Record<string, any>, baseCurrency)
    ) {
      const parent = options.parentDoc as Record<string, any>

      // Manual override triad on parentDoc
      const pTriadPrice = parent[`priceIn${targetCurrency}`]
      const pTriadEnabled = parent[`priceIn${targetCurrency}Enabled`]
      if (
        typeof pTriadPrice === 'number' &&
        Number.isFinite(pTriadPrice) &&
        (pTriadPrice > 0 || (allowZero && pTriadPrice === 0)) &&
        pTriadEnabled !== false
      ) {
        const smallest = Math.round(pTriadPrice)
        const pTriadCompare =
          typeof parent[`compareAtPriceIn${targetCurrency}`] === 'number' &&
          Number.isFinite(parent[`compareAtPriceIn${targetCurrency}`]) &&
          parent[`compareAtPriceIn${targetCurrency}`] > smallest
            ? Math.round(parent[`compareAtPriceIn${targetCurrency}`])
            : null
        const hasDiscount = pTriadCompare != null
        const discountPercent = hasDiscount
          ? Math.round(((pTriadCompare! - smallest) / pTriadCompare!) * 100)
          : 0
        return {
          available: true,
          amount: fromSmallestUnit(smallest, targetCurrency),
          amountSmallest: smallest,
          currency: targetCurrency,
          formatted: formatAmount(smallest, targetCurrency, locale),
          hasDiscount,
          compareAtAmount: hasDiscount ? fromSmallestUnit(pTriadCompare!, targetCurrency) : null,
          compareAtAmountSmallest: hasDiscount ? pTriadCompare : null,
          formattedCompare: hasDiscount
            ? formatAmount(pTriadCompare!, targetCurrency, locale)
            : null,
          discountPercent,
          resolutionType: 'parent_inherited',
          isConverted: false,
        }
      }
    }

    return unavailableResult(targetCurrency, 'manual_mode_no_override')
  }

  // 2. Automated conversion modes (static_rates / live_api):
  // STRICTLY OVERRIDES any manual per-currency product prices using the lookup table / FX rates!
  if (!isBasePriced) {
    if (
      options.parentDoc &&
      typeof options.parentDoc === 'object' &&
      !hasVariantOwnPricing(item as Record<string, any>, baseCurrency)
    ) {
      return resolveItemPrice(options.parentDoc, { ...options, parentDoc: undefined })
    }
    return unavailableResult(targetCurrency, 'unpriced')
  }

  const rate = rates?.[targetCurrency]
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    if (options.fallbackToBase && isBasePriced) {
      return {
        available: true,
        amount: fromSmallestUnit(baseSmallest!, baseCurrency),
        amountSmallest: baseSmallest!,
        currency: baseCurrency,
        formatted: formatAmount(baseSmallest!, baseCurrency, locale),
        hasDiscount: false,
        compareAtAmount: null,
        compareAtAmountSmallest: null,
        formattedCompare: null,
        discountPercent: 0,
        resolutionType: 'base_fallback',
        isConverted: false,
      }
    }
    return unavailableResult(targetCurrency, 'missing_rate')
  }

  if (baseSmallest === 0 && allowZero) {
    return {
      available: true,
      amount: 0,
      amountSmallest: 0,
      currency: targetCurrency,
      formatted: formatAmount(0, targetCurrency, locale),
      hasDiscount: false,
      compareAtAmount: null,
      compareAtAmountSmallest: null,
      formattedCompare: null,
      discountPercent: 0,
      resolutionType: 'fx_converted',
      isConverted: true,
      rateApplied: rate,
    }
  }

  const baseMajor = fromSmallestUnit(baseSmallest!, baseCurrency)
  const spreadMultiplier = 1 + (spreadPercent || 0) / 100
  const convertedMajor = baseMajor * rate * spreadMultiplier
  const roundedMajor =
    roundingMode && roundingMode !== 'none'
      ? applyRounding(convertedMajor, roundingMode, targetCurrency)
      : convertedMajor
  const targetSmallest = toSmallestUnit(roundedMajor, targetCurrency)

  let targetCompareSmallest: number | null = null
  let targetCompareMajor: number | null = null
  let hasDiscount = false
  let discountPercent = 0
  let formattedCompare: string | null = null

  if (baseCompareSmallest != null && baseCompareSmallest > baseSmallest!) {
    const compBaseMajor = fromSmallestUnit(baseCompareSmallest, baseCurrency)
    const compConvertedMajor = compBaseMajor * rate * spreadMultiplier
    targetCompareMajor =
      roundingMode && roundingMode !== 'none'
        ? applyRounding(compConvertedMajor, roundingMode, targetCurrency)
        : compConvertedMajor
    targetCompareSmallest = toSmallestUnit(targetCompareMajor, targetCurrency)
    if (targetCompareSmallest > targetSmallest) {
      hasDiscount = true
      formattedCompare = formatAmount(targetCompareSmallest, targetCurrency, locale)
      discountPercent = Math.round(
        ((targetCompareSmallest - targetSmallest) / targetCompareSmallest) * 100,
      )
    }
  }

  return {
    available: true,
    amount: roundedMajor,
    amountSmallest: targetSmallest,
    currency: targetCurrency,
    formatted: formatAmount(targetSmallest, targetCurrency, locale),
    hasDiscount,
    compareAtAmount: hasDiscount ? targetCompareMajor : null,
    compareAtAmountSmallest: hasDiscount ? targetCompareSmallest : null,
    formattedCompare,
    discountPercent,
    resolutionType: 'fx_converted',
    isConverted: true,
    rateApplied: rate,
  }
}
