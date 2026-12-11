'use server'

import {
  calculateDeliveryOptions,
  type DeliveryCalculationResult,
} from '@/ecommerce/services/deliveryCalculator.service'

/**
 * Server action to calculate available delivery options based on shipping country and cart subtotal.
 */
export async function getDeliveryOptionsAction(params: {
  countryCode: string
  currency: string
  /** Subtotal in the currency's smallest unit (e.g. 2500 for $25.00), matching product prices */
  subtotal: number
  cartItemProductIds?: string[]
}): Promise<{
  success: boolean
  data?: DeliveryCalculationResult
  error?: string
}> {
  try {
    const { countryCode = 'US', currency = 'USD', subtotal = 0, cartItemProductIds = [] } = params

    const result = await calculateDeliveryOptions({
      countryCode,
      currency,
      subtotal,
      cartItemProductIds,
    })

    return {
      success: true,
      data: result,
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to calculate delivery options',
    }
  }
}
