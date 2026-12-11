import { formatAmount } from '../../core'

/**
 * Retrieves delivery rate from currency rates map in smallest units (cents/pence/halalas).
 * Returns the rate for the requested currency if explicitly configured, or null if not set.
 * Does NOT fall back to USD/EUR - each currency must have its own rate configured.
 *
 * All values are assumed to already be in smallest units (as entered by admin per field labels).
 */
export function getRateForCurrency(
  rates: Record<string, any> | undefined,
  currency: string,
): number | null {
  if (!rates) return null
  const currUpper = currency.toUpperCase()
  const key = `rate${currUpper}`

  if (typeof rates[key] === 'number') {
    return Math.round(rates[key])
  }

  // Currency rate not configured
  return null
}

/**
 * Retrieves free shipping threshold from thresholds map in smallest units (cents/pence/halalas).
 * Returns the threshold for the requested currency if explicitly configured, or null if not set.
 * Does NOT fall back to USD/EUR - each currency must have its own threshold configured.
 *
 * All values are assumed to already be in smallest units (as entered by admin per field labels).
 */
export function getFreeThresholdForCurrency(
  thresholds: Record<string, any> | undefined,
  currency: string,
): number | null {
  if (!thresholds) return null
  const currUpper = currency.toUpperCase()
  const key = `freeAbove${currUpper}`

  if (typeof thresholds[key] === 'number') {
    return Math.round(thresholds[key])
  }

  // Currency threshold not configured
  return null
}

/**
 * Computes and formats a delivery rate for display, exactly matching the checkout presentation.
 * Returns `rateNotConfigured: true` if the currency doesn't have a rate set.
 */
export function resolveDeliveryMethodPricing(params: {
  method: {
    pricingType?: 'flat' | 'free_over_amount' | 'free' | string
    rates?: Record<string, any>
    freeThresholds?: Record<string, any>
  }
  currency: string
  subtotal?: number // in smallest units
  locale?: string
}): {
  cost: number // in smallest units (cents/halalas)
  formattedCost: string // e.g. "$5.00" or "FREE"
  isFree: boolean
  freeThreshold: number | null // in smallest units
  formattedThreshold: string | null
  rateNotConfigured?: boolean // true if currency rate is not set
} {
  const { method, currency, subtotal = 0, locale } = params
  const pricingType = (method.pricingType || 'flat') as 'flat' | 'free_over_amount' | 'free'

  const freeThreshold = getFreeThresholdForCurrency(method.freeThresholds, currency)
  const formattedThreshold =
    freeThreshold != null ? formatAmount(freeThreshold, currency, locale) : null

  if (pricingType === 'free') {
    return {
      cost: 0,
      formattedCost: 'FREE',
      isFree: true,
      freeThreshold,
      formattedThreshold,
    }
  }

  const baseCost = getRateForCurrency(method.rates, currency)

  // If rate is not configured for this currency, indicate that
  if (baseCost === null) {
    return {
      cost: 0,
      formattedCost: 'N/A',
      isFree: false,
      freeThreshold,
      formattedThreshold,
      rateNotConfigured: true,
    }
  }

  if (pricingType === 'free_over_amount' && freeThreshold != null && subtotal >= freeThreshold) {
    return {
      cost: 0,
      formattedCost: 'FREE',
      isFree: true,
      freeThreshold,
      formattedThreshold,
    }
  }

  const isFree = baseCost === 0
  const formattedCost = isFree ? 'FREE' : formatAmount(baseCost, currency, locale)

  return {
    cost: baseCost,
    formattedCost,
    isFree,
    freeThreshold,
    formattedThreshold,
  }
}
