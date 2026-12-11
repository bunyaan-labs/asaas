import type { Payload } from 'payload'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import type { PayableItem } from '../types/payable'

export interface ValidatePricingOrFallbackParams {
  payload?: Payload
  user?: any
  /** Claimed payment total in integer smallest currency units */
  amount: number
  /** ISO 4217 currency code */
  currency: string
  /** Raw or parsed checkout item list */
  items?: any[]
  /** Delivery fee in integer smallest currency units */
  deliveryFeeInSmallestUnit?: number
  /** Tax amount in integer smallest currency units */
  taxAmountInSmallestUnit?: number
  /** Optional coupon code to re-validate authoritatively on the server */
  couponCode?: string
  /** Optional voucher code to re-validate authoritatively on the server */
  voucherCode?: string
  /** Optional pinned FX rate table */
  ratesSnapshot?: Record<string, number | undefined> | null
}

export interface ValidatePricingOrFallbackResult {
  valid: boolean
  calculatedAmount?: number
  subtotalInSmallestUnit?: number
  couponCode?: string
  discountAmountInSmallestUnit?: number
  discountAmountInBaseUnit?: number
  voucherCode?: string
  voucherId?: string
  voucherAmountInSmallestUnit?: number
  voucherAmountInBaseUnit?: number
  requiresAnyShipping?: boolean
  payableItems?: PayableItem[]
  error?: string
}

/**
 * Decoupled server-side pricing verification for payment gateway actions.
 *
 * Delegates to the polymorphic `validateCheckoutPricing` service whenever items
 * are attached so client-supplied totals, disabled currencies, and unavailable
 * items are authoritatively rejected before creating gateway intents or orders.
 */
export async function validatePricingOrFallback(
  params: ValidatePricingOrFallbackParams,
): Promise<ValidatePricingOrFallbackResult> {
  if (typeof params.amount !== 'number' || !Number.isFinite(params.amount) || params.amount < 0) {
    return { valid: false, error: 'Invalid payment amount' }
  }

  if (!Array.isArray(params.items) || params.items.length === 0) {
    return { valid: true, calculatedAmount: Math.round(params.amount) }
  }

  try {
    const mod = await import('../../ecommerce/services/validateCheckoutPricing.service').catch(
      () => null,
    )
    if (mod && typeof mod.validateCheckoutPricing === 'function') {
      const resolvedPayload = params.payload ?? (await getResolvedPayload())
      const result = await mod.validateCheckoutPricing({
        payload: resolvedPayload,
        items: params.items,
        currency: params.currency,
        deliveryFeeInSmallestUnit: params.deliveryFeeInSmallestUnit,
        taxAmountInSmallestUnit: params.taxAmountInSmallestUnit,
        couponCode: params.couponCode,
        voucherCode: params.voucherCode,
        claimedAmountInSmallestUnit: Math.round(params.amount),
        ratesSnapshot: params.ratesSnapshot,
        user: params.user,
      })

      return {
        valid: result.isValid,
        calculatedAmount: result.totalInSmallestUnit,
        subtotalInSmallestUnit: result.subtotalInSmallestUnit,
        couponCode: result.couponCode,
        discountAmountInSmallestUnit: result.discountAmountInSmallestUnit,
        discountAmountInBaseUnit: result.discountAmountInBaseUnit,
        voucherCode: result.voucherCode,
        voucherId: result.voucherId,
        voucherAmountInSmallestUnit: result.voucherAmountInSmallestUnit,
        voucherAmountInBaseUnit: result.voucherAmountInBaseUnit,
        requiresAnyShipping: result.requiresAnyShipping,
        payableItems: result.payableItems,
        error: result.error,
      }
    }
  } catch (err: unknown) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Checkout price verification failed.',
    }
  }

  return { valid: true, calculatedAmount: Math.round(params.amount) }
}
