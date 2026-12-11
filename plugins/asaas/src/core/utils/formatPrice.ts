import { CURRENCY_SYMBOLS, CURRENCY_DECIMALS, getCurrencyMeta } from '../static/currencies'

export interface PriceEntry {
  currency?: string | null
  price?: number | null
}

export interface ProductPriceSource {
  prices?: PriceEntry[] | null
  comparePrices?: PriceEntry[] | null
  priceInUSD?: number | null
  priceInEUR?: number | null
  priceInGBP?: number | null
  priceInSAR?: number | null
  priceInAED?: number | null
  priceInKWD?: number | null
  priceInQAR?: number | null
  priceInBHD?: number | null
  priceInOMR?: number | null
  priceInJOD?: number | null
  priceInEGP?: number | null
  priceInCAD?: number | null
  priceInAUD?: number | null
  priceInJPY?: number | null
  compareAtPriceInUSD?: number | null
  compareAtPriceInEUR?: number | null
  compareAtPriceInGBP?: number | null
  compareAtPriceInSAR?: number | null
  compareAtPriceInAED?: number | null
  compareAtPrice?: number | null
  originalPrice?: number | null
  [key: string]: any
}

export interface ProductPriceInfo {
  priceFormatted: string
  originalPriceFormatted: string | null
  discountPercent: number | null
  isOnSale: boolean
  currency: string
  rawPrice: number | null
  rawOriginalPrice: number | null
}

/**
 * Extracts raw amount in cents for a given currency from a product or prices array.
 */
export function getRawPrice(
  source: ProductPriceSource | PriceEntry[] | number | null | undefined,
  preferredCurrency = 'USD',
): { amount: number | null; currency: string } {
  if (source == null) return { amount: null, currency: preferredCurrency }

  const currUpper = preferredCurrency.toUpperCase()

  if (typeof source === 'number') {
    return { amount: source, currency: currUpper }
  }

  if (Array.isArray(source)) {
    const entry = source.find((p) => p?.currency?.toUpperCase() === currUpper) || source[0]
    return {
      amount: entry?.price ?? null,
      currency: entry?.currency?.toUpperCase() || currUpper,
    }
  }

  // Check product.prices array
  if (Array.isArray(source.prices) && source.prices.length > 0) {
    const entry =
      source.prices.find((p) => p?.currency?.toUpperCase() === currUpper) || source.prices[0]
    if (entry?.price != null) {
      return {
        amount: entry.price,
        currency: entry.currency?.toUpperCase() || currUpper,
      }
    }
  }

  // Check priceIn<CURRENCY>
  const specificKey = `priceIn${currUpper}`
  if (typeof source[specificKey] === 'number') {
    return { amount: source[specificKey], currency: currUpper }
  }

  // Fallback to any priceIn* field
  for (const key of Object.keys(source)) {
    if (key.startsWith('priceIn') && !key.endsWith('Enabled') && typeof source[key] === 'number') {
      const code = key.replace('priceIn', '').toUpperCase()
      return { amount: source[key], currency: code }
    }
  }

  return { amount: null, currency: currUpper }
}

/**
 * Extracts raw compare-at / original price in cents if a discount is active.
 */
export function getRawComparePrice(
  source: ProductPriceSource | null | undefined,
  preferredCurrency = 'USD',
): { amount: number | null; currency: string } {
  if (!source || typeof source !== 'object') return { amount: null, currency: preferredCurrency }

  const currUpper = preferredCurrency.toUpperCase()

  // 1. Check comparePrices array
  if (Array.isArray(source.comparePrices) && source.comparePrices.length > 0) {
    const entry =
      source.comparePrices.find((p) => p?.currency?.toUpperCase() === currUpper) ||
      source.comparePrices[0]
    if (entry?.price != null) {
      return {
        amount: entry.price,
        currency: entry.currency?.toUpperCase() || currUpper,
      }
    }
  }

  // 2. Check compareAtPriceIn<CURRENCY>
  const specificKey = `compareAtPriceIn${currUpper}`
  if (typeof source[specificKey] === 'number' && source[specificKey]! > 0) {
    return { amount: source[specificKey]!, currency: currUpper }
  }

  // 3. Check originalPriceIn<CURRENCY>
  const origKey = `originalPriceIn${currUpper}`
  if (typeof source[origKey] === 'number' && source[origKey]! > 0) {
    return { amount: source[origKey]!, currency: currUpper }
  }

  // 4. Fallback to any compareAtPriceIn* or originalPriceIn* field
  for (const key of Object.keys(source)) {
    if (
      (key.startsWith('compareAtPriceIn') || key.startsWith('originalPriceIn')) &&
      !key.endsWith('Enabled') &&
      typeof source[key] === 'number' &&
      source[key] > 0
    ) {
      const code = key.replace(/^(compareAtPriceIn|originalPriceIn)/, '').toUpperCase()
      return { amount: source[key], currency: code }
    }
  }

  // 5. Direct compareAtPrice or originalPrice
  if (typeof source.compareAtPrice === 'number' && source.compareAtPrice > 0) {
    return { amount: source.compareAtPrice, currency: currUpper }
  }
  if (typeof source.originalPrice === 'number' && source.originalPrice > 0) {
    return { amount: source.originalPrice, currency: currUpper }
  }

  return { amount: null, currency: currUpper }
}

/**
 * Returns comprehensive pricing information including current price, strike-through original price,
 * discount percentage, and sale status.
 */
export function getProductPriceInfo(
  source: ProductPriceSource | PriceEntry[] | number | null | undefined,
  preferredCurrency = 'USD',
): ProductPriceInfo {
  const { amount: rawPrice, currency } = getRawPrice(source, preferredCurrency)
  const isObject = source && typeof source === 'object' && !Array.isArray(source)
  const compareRes = isObject
    ? getRawComparePrice(source as ProductPriceSource, currency)
    : { amount: null, currency }
  const rawOriginalPrice = compareRes.amount

  const priceFormatted = rawPrice != null ? formatAmount(rawPrice, currency) : ''
  let originalPriceFormatted: string | null = null
  let discountPercent: number | null = null
  let isOnSale = false

  if (rawPrice != null && rawOriginalPrice != null && rawOriginalPrice > rawPrice) {
    originalPriceFormatted = formatAmount(rawOriginalPrice, currency)
    discountPercent = Math.round(((rawOriginalPrice - rawPrice) / rawOriginalPrice) * 100)
    isOnSale = discountPercent > 0
  }

  return {
    priceFormatted,
    originalPriceFormatted,
    discountPercent,
    isOnSale,
    currency,
    rawPrice,
    rawOriginalPrice,
  }
}

/**
 * Simple format price helper (retained for backward compatibility)
 */
export function formatPrice(
  source: ProductPriceSource | PriceEntry[] | number | null | undefined,
  preferredCurrency = 'USD',
): string {
  const { priceFormatted } = getProductPriceInfo(source, preferredCurrency)
  return priceFormatted
}

export function formatAmount(amountInCents: number, currencyCode: string, locale?: string): string {
  const code = (currencyCode || '').toUpperCase()
  const decimals = CURRENCY_DECIMALS[code] ?? 2
  const meta = getCurrencyMeta(code)
  const symbol = meta?.symbol ?? CURRENCY_SYMBOLS[code] ?? code
  const value = (amountInCents / Math.pow(10, decimals)).toFixed(decimals)

  // Grouping is locale-aware when a locale is supplied; digit system is left to the
  // runtime's default so existing surfaces keep their numerals. See money-contract §7/§11.
  const grouped = locale
    ? Number(value).toLocaleString(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : value

  // Symbol placement comes from the currency registry (never an ad-hoc RTL list).
  const space = meta?.spaceSeparated ? ' ' : ''
  if (meta?.placement === 'suffix') {
    return `${grouped}${space}${symbol}`
  }

  return `${symbol}${space}${grouped}`
}
