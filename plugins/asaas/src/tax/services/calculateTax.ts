/**
 * Tax Calculation Engine
 *
 * Core tax calculation logic supporting:
 * - Multiple tax configurations
 * - Per-line item tax calculation
 * - Regional tax rate resolution
 * - Tax exemption checking
 * - Shipping tax calculation
 * - Per-line rounding (HMRC compliant)
 * - Plugin hook integration
 */

import type {
  TaxSettings,
  TaxConfig,
  TaxRegionalRate,
  TaxAddress,
  TaxableItem,
  TaxCalculationContext,
  TaxCalculationResult,
  TaxLineItem,
  TaxRoundingMode,
  TaxPluginOptions,
  TaxCustomer,
} from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Rounding Utilities
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Round a number based on the specified rounding mode.
 *
 * @param value - Value to round
 * @param precision - Number of decimal places
 * @param mode - Rounding mode
 * @returns Rounded value
 */
export function roundTax(value: number, precision: number, mode: TaxRoundingMode): number {
  const factor = Math.pow(10, precision)
  const shifted = value * factor

  switch (mode) {
    case 'up':
      return Math.ceil(shifted) / factor
    case 'down':
      return Math.floor(shifted) / factor
    case 'half-even': {
      // Banker's rounding: round half to nearest even number
      const rounded = Math.round(shifted)
      if (Math.abs(shifted - Math.floor(shifted) - 0.5) < Number.EPSILON) {
        // Exactly half - round to even
        return (Math.floor(shifted) % 2 === 0 ? Math.floor(shifted) : Math.ceil(shifted)) / factor
      }
      return rounded / factor
    }
    case 'half-up':
    default:
      return Math.round(shifted) / factor
  }
}

/**
 * Convert from smallest currency unit (e.g., cents) to major unit (e.g., dollars).
 */
export function fromSmallestUnit(amount: number): number {
  return amount / 100
}

/**
 * Convert to smallest currency unit (e.g., cents).
 */
export function toSmallestUnit(amount: number): number {
  return Math.round(amount * 100)
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Rate Resolution
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Check if a tax applies to the given item type.
 */
function taxAppliesToItem(tax: TaxConfig, item: TaxableItem): boolean {
  const productType = item.productType ?? 'physical'
  switch (productType) {
    case 'physical':
      return tax.applyToPhysicalProducts
    case 'digital':
      return tax.applyToDigitalProducts
    case 'service':
      return tax.applyToServices
    default:
      return false
  }
}

/**
 * Resolve the tax rate for an item within a specific tax configuration.
 */
export function resolveTaxRateForTax(
  item: TaxableItem,
  address: TaxAddress | null | undefined,
  tax: TaxConfig,
): { rate: number; name: string; compound: boolean } | null {
  // Check if tax applies to this item type
  if (!taxAppliesToItem(tax, item)) {
    return null
  }

  // If item is exempt, no tax
  if (item.taxExempt) {
    return null
  }

  // Check regional rates first
  if (tax.enableRegionalRates && tax.regionalRates?.length) {
    const matchedRate = findMatchingRegionalRate(address, tax.regionalRates)
    if (matchedRate) {
      return {
        rate: matchedRate.rate,
        name: matchedRate.name,
        compound: matchedRate.compound,
      }
    }
  }

  // Check tax classes
  if (tax.enableTaxClasses && item.taxClass && tax.taxClasses?.length) {
    const taxClass = tax.taxClasses.find((tc) => tc.slug === item.taxClass)
    if (taxClass) {
      return {
        rate: taxClass.rate,
        name: `${tax.name} - ${taxClass.name}`,
        compound: false,
      }
    }
  }

  // Fall back to tax's default rate
  return {
    rate: tax.rate,
    name: tax.name,
    compound: false,
  }
}

/**
 * Find the best matching regional rate for an address.
 */
function findMatchingRegionalRate(
  address: TaxAddress | null | undefined,
  rates: TaxRegionalRate[],
): TaxRegionalRate | null {
  if (!address) {
    // No address - find default rate
    return rates.find((r) => r.isDefault) ?? null
  }

  // Score rates by match specificity
  const scoredRates = rates.map((rate) => ({
    rate,
    score: calculateRateMatchScore(rate, address),
  }))

  // Filter to only rates that match and sort by score (highest first), then priority
  const matchingRates = scoredRates
    .filter((sr) => sr.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return b.rate.priority - a.rate.priority
    })

  if (matchingRates.length > 0) {
    return matchingRates[0].rate
  }

  // Fall back to default rate
  return rates.find((r) => r.isDefault) ?? null
}

/**
 * Calculate how well a rate matches an address.
 * Higher score = better match.
 */
function calculateRateMatchScore(rate: TaxRegionalRate, address: TaxAddress): number {
  let score = 0

  // Country match (required for any location-based match)
  if (rate.country) {
    if (address.country?.toUpperCase() !== rate.country.toUpperCase()) {
      return 0 // Country mismatch - no match
    }
    score += 100
  }

  // Region match
  if (rate.region) {
    if (!address.state || address.state.toUpperCase() !== rate.region.toUpperCase()) {
      return rate.country ? 0 : 0 // Region specified but doesn't match
    }
    score += 50
  }

  // Postal code pattern match
  if (rate.postalCodePattern && address.postalCode) {
    try {
      const regex = new RegExp(rate.postalCodePattern, 'i')
      if (regex.test(address.postalCode)) {
        score += 25
      } else if (rate.postalCodePattern) {
        return 0 // Pattern specified but doesn't match
      }
    } catch {
      // Invalid regex - ignore postal code matching
    }
  }

  // If no location criteria, it's a catch-all rate
  if (!rate.country && !rate.region && !rate.postalCodePattern) {
    score = 1 // Lowest priority
  }

  return score
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Exemption Checking
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Check if the customer is exempt from a specific tax.
 */
export function checkTaxExemptionForTax(
  customer: TaxCustomer | null | undefined,
  tax: TaxConfig,
): { exempt: boolean; reason?: string } {
  // No exemption checking enabled for this tax
  if (!tax.enableExemptions) {
    return { exempt: false }
  }

  // Customer marked as exempt
  if (customer?.taxExempt) {
    return {
      exempt: true,
      reason: customer.taxExemptionNumber
        ? `Tax exempt: ${customer.taxExemptionNumber}`
        : 'Customer is tax exempt',
    }
  }

  // Check role-based exemptions
  if (tax.exemptionRoles?.length && customer?.roles?.length) {
    const exemptRole = customer.roles.find((role) => tax.exemptionRoles?.includes(role))
    if (exemptRole) {
      return {
        exempt: true,
        reason: `Exempt by role: ${exemptRole}`,
      }
    }
  }

  return { exempt: false }
}

/**
 * Check if the customer or order is tax exempt (for all taxes).
 */
export function checkTaxExemption(context: TaxCalculationContext): {
  exempt: boolean
  reason?: string
} {
  const { customer, settings } = context

  // Tax disabled = effectively exempt
  if (!settings.taxEnabled) {
    return { exempt: true, reason: 'Tax is disabled' }
  }

  // Customer marked as globally exempt
  if (customer?.taxExempt) {
    return {
      exempt: true,
      reason: customer.taxExemptionNumber
        ? `Tax exempt: ${customer.taxExemptionNumber}`
        : 'Customer is tax exempt',
    }
  }

  return { exempt: false }
}

// ─────────────────────────────────────────────────────────────────────────────
// Line Item Tax Calculation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate tax for a single line item across all applicable taxes.
 */
export function calculateLineItemTax(
  item: TaxableItem,
  context: TaxCalculationContext,
): TaxLineItem[] {
  const { settings, shippingAddress, billingAddress, customer } = context
  const address = shippingAddress ?? billingAddress
  const taxLines: TaxLineItem[] = []

  if (!settings.taxes?.length) {
    return taxLines
  }

  // Calculate tax for each enabled tax configuration
  for (const tax of settings.taxes) {
    if (!tax.enabled) continue

    // Check exemption for this specific tax
    const exemption = checkTaxExemptionForTax(customer, tax)
    if (exemption.exempt) continue

    // Resolve the rate for this item
    const rateInfo = resolveTaxRateForTax(item, address, tax)
    if (!rateInfo || rateInfo.rate === 0) continue

    const { rate, name, compound } = rateInfo
    const { roundPerLine, taxRoundingMode, taxRoundingPrecision } = settings

    // Calculate taxable amount and tax
    let taxableAmount: number
    let taxAmount: number

    if (tax.calculationMode === 'inclusive') {
      // Price includes tax - extract tax from total
      const rateMultiplier = 1 + rate / 100
      taxableAmount = item.totalPrice / rateMultiplier
      taxAmount = item.totalPrice - taxableAmount
    } else {
      // Price excludes tax - add tax to total
      taxableAmount = item.totalPrice
      taxAmount = item.totalPrice * (rate / 100)
    }

    // Round if per-line rounding is enabled
    if (roundPerLine) {
      taxAmount = roundTax(taxAmount, taxRoundingPrecision, taxRoundingMode)
    }

    taxLines.push({
      name: `${name} (${rate}%)`,
      rate,
      taxableAmount: Math.round(taxableAmount),
      taxAmount: Math.round(taxAmount),
      isCompound: compound,
      taxClass: item.taxClass,
      taxSlug: tax.slug,
    })
  }

  return taxLines
}

// ─────────────────────────────────────────────────────────────────────────────
// Shipping Tax Calculation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate tax on shipping costs across all applicable taxes.
 */
export function calculateShippingTax(
  context: TaxCalculationContext,
  itemTaxLines: TaxLineItem[],
): TaxLineItem[] {
  const { settings, shippingCost, customer } = context
  const shippingTaxLines: TaxLineItem[] = []

  if (!shippingCost || !settings.taxes?.length) {
    return shippingTaxLines
  }

  // Calculate shipping tax for each enabled tax
  for (const tax of settings.taxes) {
    if (!tax.enabled || !tax.applyToShipping) continue

    // Check exemption for this specific tax
    const exemption = checkTaxExemptionForTax(customer, tax)
    if (exemption.exempt) continue

    // Determine shipping tax rate
    let shippingRate: number
    let rateName: string

    switch (tax.shippingTaxBehavior) {
      case 'custom':
        shippingRate = tax.customShippingRate ?? tax.rate
        rateName = `Shipping ${tax.name}`
        break

      case 'highest_product_rate': {
        // Use highest product rate from this specific tax
        const taxItemLines = itemTaxLines.filter((line) => line.taxSlug === tax.slug)
        if (taxItemLines.length > 0) {
          const highest = taxItemLines.reduce(
            (max, line) => (line.rate > max.rate ? line : max),
            taxItemLines[0],
          )
          shippingRate = highest.rate
          rateName = `Shipping (${highest.rate}%)`
        } else {
          shippingRate = tax.rate
          rateName = `Shipping ${tax.name}`
        }
        break
      }

      case 'tax_rate':
      default:
        shippingRate = tax.rate
        rateName = `Shipping ${tax.name}`
        break
    }

    if (shippingRate === 0) continue

    const { roundPerLine, taxRoundingMode, taxRoundingPrecision } = settings

    // Calculate shipping tax
    let taxableAmount: number
    let taxAmount: number

    if (tax.calculationMode === 'inclusive') {
      const rateMultiplier = 1 + shippingRate / 100
      taxableAmount = shippingCost / rateMultiplier
      taxAmount = shippingCost - taxableAmount
    } else {
      taxableAmount = shippingCost
      taxAmount = shippingCost * (shippingRate / 100)
    }

    if (roundPerLine) {
      taxAmount = roundTax(taxAmount, taxRoundingPrecision, taxRoundingMode)
    }

    shippingTaxLines.push({
      name: rateName,
      rate: shippingRate,
      taxableAmount: Math.round(taxableAmount),
      taxAmount: Math.round(taxAmount),
      isCompound: false,
      isShipping: true,
      taxSlug: tax.slug,
    })
  }

  return shippingTaxLines
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Tax Calculation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate tax for an entire order/cart.
 *
 * @param context - Tax calculation context
 * @param pluginOptions - Optional plugin hooks
 * @returns Complete tax calculation result
 *
 * @example
 * ```ts
 * const result = await calculateTax({
 *   items: [
 *     { id: '1', name: 'Product', quantity: 2, unitPrice: 1000, totalPrice: 2000 }
 *   ],
 *   shippingCost: 500,
 *   currency: 'GBP',
 *   settings: await getTaxSettings(payload),
 *   payload,
 * })
 *
 * console.log(result.totalTaxAmount) // Tax in smallest unit (e.g., pence)
 * ```
 */
export async function calculateTax(
  context: TaxCalculationContext,
  pluginOptions?: TaxPluginOptions,
): Promise<TaxCalculationResult> {
  // Apply beforeCalculateTax hook if provided
  let processedContext = context
  if (pluginOptions?.beforeCalculateTax) {
    processedContext = await pluginOptions.beforeCalculateTax(context)
  }

  // If a custom calculator is provided, use it
  if (pluginOptions?.taxCalculator) {
    const result = await pluginOptions.taxCalculator(processedContext)
    // Apply afterCalculateTax hook
    if (pluginOptions?.afterCalculateTax) {
      return pluginOptions.afterCalculateTax(result, processedContext)
    }
    return result
  }

  // Default calculation
  const result = await calculateTaxDefault(processedContext, pluginOptions)

  // Apply afterCalculateTax hook if provided
  if (pluginOptions?.afterCalculateTax) {
    return pluginOptions.afterCalculateTax(result, processedContext)
  }

  return result
}

/**
 * Default tax calculation implementation.
 */
async function calculateTaxDefault(
  context: TaxCalculationContext,
  pluginOptions?: TaxPluginOptions,
): Promise<TaxCalculationResult> {
  const { items, settings } = context

  // Check for order-level exemption
  const exemption = checkTaxExemption(context)
  if (exemption.exempt) {
    return {
      taxLines: [],
      totalTaxAmount: 0,
      taxInclusive: false,
      effectiveRate: 0,
      metadata: { exemptionReason: exemption.reason },
    }
  }

  // Collect all tax lines
  const allTaxLines: TaxLineItem[] = []

  // Calculate tax for each item
  for (const item of items) {
    // Use custom rate resolver if provided
    if (pluginOptions?.taxRateResolver) {
      const resolved = await pluginOptions.taxRateResolver(
        item,
        context.shippingAddress,
        settings,
        context.payload,
      )
      if (resolved) {
        const taxLine = calculateLineItemTaxWithRate(
          item,
          resolved.rate,
          resolved.name,
          settings,
          resolved.taxSlug,
        )
        if (taxLine) {
          allTaxLines.push(taxLine)
        }
        continue
      }
    }

    const itemTaxLines = calculateLineItemTax(item, context)
    allTaxLines.push(...itemTaxLines)
  }

  // Calculate shipping tax
  const shippingTaxLines = calculateShippingTax(context, allTaxLines)
  allTaxLines.push(...shippingTaxLines)

  // Aggregate tax lines by tax slug and rate
  const aggregatedLines = aggregateTaxLines(allTaxLines)

  // Build final result
  const totalTaxAmount = aggregatedLines.reduce((sum, line) => sum + line.taxAmount, 0)
  const totalTaxableAmount = aggregatedLines.reduce((sum, line) => sum + line.taxableAmount, 0)
  const shippingTaxAmount = shippingTaxLines.reduce((sum, line) => sum + line.taxAmount, 0)

  // Calculate effective rate
  const effectiveRate = totalTaxableAmount > 0 ? (totalTaxAmount / totalTaxableAmount) * 100 : 0

  // Check if any tax is inclusive
  const taxInclusive =
    settings.taxes?.some((tax) => tax.enabled && tax.calculationMode === 'inclusive') ?? false

  // Apply final rounding if not rounding per line
  let finalTaxAmount = totalTaxAmount
  if (!settings.roundPerLine) {
    finalTaxAmount = roundTax(
      totalTaxAmount,
      settings.taxRoundingPrecision,
      settings.taxRoundingMode,
    )
  }

  return {
    taxLines: aggregatedLines,
    totalTaxAmount: Math.round(finalTaxAmount),
    taxInclusive,
    effectiveRate: Math.round(effectiveRate * 100) / 100,
    shippingTaxAmount: Math.round(shippingTaxAmount),
  }
}

/**
 * Calculate line item tax with a specific rate (for custom resolvers).
 */
function calculateLineItemTaxWithRate(
  item: TaxableItem,
  rate: number,
  name: string,
  settings: TaxSettings,
  taxSlug?: string,
): TaxLineItem | null {
  if (rate === 0) {
    return null
  }

  const { roundPerLine, taxRoundingMode, taxRoundingPrecision } = settings

  // Default to exclusive if no taxes defined (custom resolver scenario)
  const taxableAmount = item.totalPrice
  let taxAmount = item.totalPrice * (rate / 100)

  if (roundPerLine) {
    taxAmount = roundTax(taxAmount, taxRoundingPrecision, taxRoundingMode)
  }

  return {
    name: `${name} (${rate}%)`,
    rate,
    taxableAmount: Math.round(taxableAmount),
    taxAmount: Math.round(taxAmount),
    isCompound: false,
    taxClass: item.taxClass,
    taxSlug,
  }
}

/**
 * Aggregate tax lines by tax slug and rate.
 */
function aggregateTaxLines(lines: TaxLineItem[]): TaxLineItem[] {
  const map = new Map<string, TaxLineItem>()

  for (const line of lines) {
    // Create a unique key based on tax slug, rate, compound status, and shipping status
    const key = `${line.taxSlug ?? 'default'}-${line.rate}-${line.isCompound ? 'compound' : 'standard'}-${line.isShipping ? 'shipping' : 'product'}`

    const existing = map.get(key)
    if (existing) {
      existing.taxableAmount += line.taxableAmount
      existing.taxAmount += line.taxAmount
    } else {
      map.set(key, { ...line })
    }
  }

  return Array.from(map.values())
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate price with tax for display.
 *
 * @param priceWithoutTax - Price in smallest currency unit
 * @param rate - Tax rate percentage
 * @returns Price including tax
 */
export function calculatePriceWithTax(priceWithoutTax: number, rate: number): number {
  return Math.round(priceWithoutTax * (1 + rate / 100))
}

/**
 * Calculate price without tax for display.
 *
 * @param priceWithTax - Price in smallest currency unit
 * @param rate - Tax rate percentage
 * @returns Price excluding tax
 */
export function calculatePriceWithoutTax(priceWithTax: number, rate: number): number {
  return Math.round(priceWithTax / (1 + rate / 100))
}

/**
 * Extract tax amount from an inclusive price.
 *
 * @param priceWithTax - Price in smallest currency unit
 * @param rate - Tax rate percentage
 * @returns Tax amount
 */
export function extractTaxFromPrice(priceWithTax: number, rate: number): number {
  const priceWithoutTax = calculatePriceWithoutTax(priceWithTax, rate)
  return priceWithTax - priceWithoutTax
}

/**
 * Format tax amount for display.
 *
 * @param amount - Amount in smallest currency unit
 * @param currency - Currency code
 * @param locale - Locale for formatting
 * @returns Formatted string
 */
export function formatTaxAmount(amount: number, currency: string, locale = 'en-GB'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount / 100)
}

/**
 * Get total tax rate for an item (sum of all applicable taxes).
 * Useful for displaying combined rate to customers.
 */
export function getTotalTaxRateForItem(
  item: TaxableItem,
  address: TaxAddress | null | undefined,
  settings: TaxSettings,
): number {
  if (!settings.taxEnabled || !settings.taxes?.length) {
    return 0
  }

  let totalRate = 0

  for (const tax of settings.taxes) {
    if (!tax.enabled) continue

    const rateInfo = resolveTaxRateForTax(item, address, tax)
    if (rateInfo) {
      totalRate += rateInfo.rate
    }
  }

  return totalRate
}
