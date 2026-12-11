import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { toSmallestUnit, getCurrencyDecimals, formatAmount, getCountryByCode } from '../../core'
import { getRateForCurrency, getFreeThresholdForCurrency } from '../utils/shippingRates'

export { getRateForCurrency, getFreeThresholdForCurrency }

export interface DeliveryOption {
  zoneId: string
  zoneName: string
  zoneType: 'local' | 'regional' | 'international' | 'rest_of_world'
  methodTitle: string
  methodCode: string
  description?: string
  estimatedDays?: string
  /** Cost in the currency's smallest unit (cents/pence e.g. 500 = $5.00), matching product prices */
  cost: number
  /** Cost in the currency's smallest unit (cents/pence e.g. 500 = $5.00) */
  costInSmallestUnit: number
  currency: string
  formattedCost: string
  isFree: boolean
  pricingType: 'flat' | 'free_over_amount' | 'free'
}

export interface DeliveryCalculationResult {
  isDigitalOnly: boolean
  zoneId?: string
  zoneName?: string
  options: DeliveryOption[]
  defaultOption?: DeliveryOption
  noShippingAvailable?: boolean
  message?: string
}

/**
 * Normalizes a country string or code into an ISO uppercase code
 */
export function normalizeCountryCode(country?: string | null): string {
  if (!country || !country.trim()) return ''
  const c = country.trim().toUpperCase()
  if (c.length === 2) return c

  const matched = getCountryByCode(country)
  if (matched) return matched.flagCode.toUpperCase()

  return c.slice(0, 2)
}

/**
 * Core engine to calculate eligible delivery methods and costs for a given order destination.
 */
export async function calculateDeliveryOptions(params: {
  countryCode: string
  currency: string
  subtotal: number // in smallest currency unit (e.g. 2500 for $25.00)
  cartItemProductIds?: string[]
}): Promise<DeliveryCalculationResult> {
  const { countryCode, currency, subtotal, cartItemProductIds = [] } = params
  const payload = await getResolvedPayload()
  const normCountry = normalizeCountryCode(countryCode)
  const curr = currency.toUpperCase()

  // 1. Check if all items are digital / non-shippable
  if (cartItemProductIds.length === 0) {
    return {
      isDigitalOnly: true,
      options: [
        {
          zoneId: 'digital',
          zoneName: 'Digital Delivery',
          zoneType: 'local',
          methodTitle: 'Digital Product / Service (No Delivery)',
          methodCode: 'digital',
          description: 'No physical delivery required for digital or service items.',
          estimatedDays: 'Instant',
          cost: 0,
          costInSmallestUnit: 0,
          currency: curr,
          formattedCost: 'FREE',
          isFree: true,
          pricingType: 'free',
        },
      ],
    }
  }

  let productDocs: any = null
  if (cartItemProductIds.length > 0) {
    try {
      productDocs = await payload.find({
        collection: 'products' as any,
        where: {
          id: { in: cartItemProductIds },
        },
        limit: 100,
        depth: 0,
      })

      const allDigital =
        productDocs.docs.length > 0 &&
        productDocs.docs.every(
          (p: any) =>
            p.shippable === false ||
            p.shippingRule === 'digital' ||
            p.shippingRule === 'excluded' ||
            p.shippingRule === 'none',
        )

      if (allDigital) {
        return {
          isDigitalOnly: true,
          options: [
            {
              zoneId: 'digital',
              zoneName: 'Digital Delivery',
              zoneType: 'local',
              methodTitle: 'Digital Product (Instant Access)',
              methodCode: 'digital',
              description: 'Digital items are delivered electronically immediately upon purchase.',
              estimatedDays: 'Instant',
              cost: 0,
              costInSmallestUnit: 0,
              currency: curr,
              formattedCost: 'FREE',
              isFree: true,
              pricingType: 'free',
            },
          ],
        }
      }
    } catch (err) {
      payload.logger.warn(`[DeliveryCalculator] Error checking digital products: ${err}`)
    }
  }

  // 2. Fetch all active shipping zones
  let shippingZones: any[] = []
  try {
    const zonesRes = await payload.find({
      collection: 'shipping-zones' as any,
      where: {
        enabled: { equals: true },
      },
      limit: 100,
      depth: 0,
    })
    shippingZones = zonesRes.docs
  } catch (err) {
    payload.logger.warn(`[DeliveryCalculator] Error querying shipping zones: ${err}`)
  }

  // 3. Fallback default methods if no shipping zones configured in DB
  if (shippingZones.length === 0) {
    const standardCost = toSmallestUnit(5, curr) // 500 cents ($5.00)
    const expressCost = toSmallestUnit(15, curr) // 1500 cents ($15.00)
    return {
      isDigitalOnly: false,
      zoneName: 'Standard Shipping',
      options: [
        {
          zoneId: 'default',
          zoneName: 'Standard Shipping',
          zoneType: 'local',
          methodTitle: 'Standard Doorstep Delivery',
          methodCode: 'standard',
          estimatedDays: '2-4 business days',
          cost: standardCost,
          costInSmallestUnit: standardCost,
          currency: curr,
          formattedCost: formatAmount(standardCost, curr),
          isFree: false,
          pricingType: 'flat',
        },
        {
          zoneId: 'default',
          zoneName: 'Express Shipping',
          zoneType: 'local',
          methodTitle: 'Express Courier Delivery',
          methodCode: 'express',
          estimatedDays: '1-2 business days',
          cost: expressCost,
          costInSmallestUnit: expressCost,
          currency: curr,
          formattedCost: formatAmount(expressCost, curr),
          isFree: false,
          pricingType: 'flat',
        },
      ],
    }
  }

  // 4. Filter eligible shipping zones against product custom and excluded shipping rules
  let eligibleZones = shippingZones
  if (productDocs?.docs && productDocs.docs.length > 0) {
    for (const p of productDocs.docs) {
      if (
        p.shippingRule === 'custom' &&
        Array.isArray(p.allowedShippingZones) &&
        p.allowedShippingZones.length > 0
      ) {
        const allowedIds = new Set(
          p.allowedShippingZones.map((z: any) =>
            typeof z === 'object' && z !== null ? String(z.id) : String(z),
          ),
        )
        eligibleZones = eligibleZones.filter((z: any) => allowedIds.has(String(z.id)))
      }
      if (Array.isArray(p.excludedShippingZones) && p.excludedShippingZones.length > 0) {
        const excludedIds = new Set(
          p.excludedShippingZones.map((z: any) =>
            typeof z === 'object' && z !== null ? String(z.id) : String(z),
          ),
        )
        eligibleZones = eligibleZones.filter((z: any) => !excludedIds.has(String(z.id)))
      }
    }
  }

  // 5. Find matching shipping zone for the country
  // Exact match in countries list > 'rest_of_world' zone > '*' country entry
  let matchedZone = eligibleZones.find((z: any) => {
    if (!Array.isArray(z.countries)) return false
    return z.countries.some((c: string) => normalizeCountryCode(c) === normCountry)
  })

  if (!matchedZone) {
    matchedZone = eligibleZones.find(
      (z: any) =>
        z.zoneType === 'rest_of_world' || (Array.isArray(z.countries) && z.countries.includes('*')),
    )
  }

  // Check for any special delivery method configured on products
  const specialProducts = productDocs?.docs?.filter((p: any) => Boolean(p.hasSpecialDelivery)) || []
  let specialOption: DeliveryOption | undefined
  if (specialProducts.length > 0) {
    const p = specialProducts[0]
    const isFree = p.specialDeliveryType === 'free'
    const price = isFree ? 0 : Number(p.specialDeliveryPrice) || 0
    const priceSmallest = toSmallestUnit(price, curr)
    specialOption = {
      zoneId: 'special',
      zoneName: 'Special Delivery',
      zoneType: 'local',
      methodTitle:
        p.specialDeliveryTitle || (isFree ? 'Free Delivery' : 'Special Product Delivery'),
      methodCode: 'special_delivery',
      description: p.specialDeliveryDescription || undefined,
      estimatedDays: p.specialDeliveryDays || undefined,
      cost: priceSmallest,
      costInSmallestUnit: priceSmallest,
      currency: curr,
      formattedCost: isFree ? 'FREE' : formatAmount(priceSmallest, curr),
      isFree,
      pricingType: isFree ? 'free' : 'flat',
    }

    if (p.specialDeliveryExclusive) {
      return {
        isDigitalOnly: false,
        zoneName: 'Special Delivery',
        options: [specialOption],
        defaultOption: specialOption,
      }
    }
  }

  if (!matchedZone) {
    if (specialOption) {
      return {
        isDigitalOnly: false,
        zoneName: 'Special Delivery',
        options: [specialOption],
        defaultOption: specialOption,
      }
    }

    return {
      isDigitalOnly: false,
      noShippingAvailable: true,
      options: [],
      defaultOption: undefined,
      message: 'No shipping method available to your country.',
    }
  }

  // 6. Compute delivery methods for the matched zone
  const methods = Array.isArray(matchedZone.methods)
    ? matchedZone.methods.filter((m: any) => m.enabled !== false)
    : []

  if (methods.length === 0) {
    if (specialOption) {
      return {
        isDigitalOnly: false,
        zoneName: 'Special Delivery',
        options: [specialOption],
        defaultOption: specialOption,
      }
    }

    return {
      isDigitalOnly: false,
      noShippingAvailable: true,
      zoneId: String(matchedZone.id),
      zoneName: matchedZone.name,
      options: [],
      defaultOption: undefined,
      message: 'No shipping method available to your country.',
    }
  }

  const options: DeliveryOption[] = methods
    .map((m: any) => {
      const pricingType = (m.pricingType || 'flat') as 'flat' | 'free_over_amount' | 'free'
      let cost: number | null = 0
      let isFree = false

      if (pricingType === 'free') {
        cost = 0
        isFree = true
      } else if (pricingType === 'free_over_amount') {
        const threshold = getFreeThresholdForCurrency(m.freeThresholds, curr)
        if (threshold != null && subtotal >= threshold) {
          cost = 0
          isFree = true
        } else {
          cost = getRateForCurrency(m.rates, curr)
          // If rate is not configured for this currency, skip this method
          if (cost === null) return null
          isFree = cost === 0
        }
      } else {
        cost = getRateForCurrency(m.rates, curr)
        // If rate is not configured for this currency, skip this method
        if (cost === null) return null
        isFree = cost === 0
      }

      const formattedCost = isFree ? 'FREE' : formatAmount(cost, curr)

      return {
        zoneId: String(matchedZone.id),
        zoneName: matchedZone.name || 'Shipping Zone',
        zoneType: matchedZone.zoneType || 'local',
        methodTitle: m.title || 'Delivery',
        methodCode: m.code || 'delivery',
        description: m.description || undefined,
        estimatedDays: m.estimatedDays || undefined,
        cost,
        costInSmallestUnit: cost,
        currency: curr,
        formattedCost,
        isFree,
        pricingType,
      }
    })
    .filter((option: DeliveryOption | null): option is DeliveryOption => option !== null)

  if (specialOption) {
    options.unshift(specialOption)
  }

  // Select cheapest or first as default option
  const defaultOption =
    options.length > 0 ? [...options].sort((a, b) => a.cost - b.cost)[0] : undefined

  return {
    isDigitalOnly: false,
    noShippingAvailable: options.length === 0,
    zoneId: String(matchedZone.id),
    zoneName: matchedZone.name,
    options,
    defaultOption,
    message: options.length === 0 ? 'No shipping method available to your country.' : undefined,
  }
}
