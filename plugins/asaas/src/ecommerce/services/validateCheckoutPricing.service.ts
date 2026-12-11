import 'only-server'

import type { Payload } from 'payload'
import { validateCoupon } from '@bunyaan/payload-marketing'
import { CURRENCY_MAP, resolveStoreEnabledCurrencies } from '../../core/static/currencies'
import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { docToPayableItem } from '../../payments/adapters/docToPayableItem'
import { getActiveRates } from '../../payments/currency/fxSync.service'
import { getPayableRegistry } from '../../payments/registry/payableRegistry'
import {
  normalizeCheckoutItemInput,
  type NormalizedCheckoutLineInput,
} from '../../payments/services/payableLifecycle.service'
import type { PayableItem, PayableItemType } from '../../payments/types/payable'
import { isInStockInventory, isInfiniteInventory } from '../utils/inventory'
import { buildOptionToVariantTypeMapFromPayload } from '../utils/syncVariantVisibility'
import { isVariantMatchingProductTypes } from '../utils/variantVisibility'

export interface CheckoutItemInput {
  /** Polymorphic collection slug (defaults to `'products'`, or `'services'` when `serviceId` is set) */
  collection?: string
  id?: string
  productId?: string
  serviceId?: string
  variantId?: string | null
  quantity?: number
  /** Service deposit toggle when `service.paymentRequirement === 'deposit'` */
  payDeposit?: boolean
  isDeposit?: boolean
  reservationId?: string
  slotStart?: string
}

export interface ValidatedCheckoutLineItem {
  id: string
  collection: string
  type: PayableItemType
  title: string
  quantity: number
  /** Authoritative unit price in integer smallest currency units */
  unitPriceInSmallestUnit: number
  /** Authoritative line total (`unitPriceInSmallestUnit * quantity`) in integer smallest units */
  lineTotalInSmallestUnit: number
  /** Unit price converted to major units for display/notifications */
  unitPriceInBaseUnit: number
  /** Line total converted to major units for display/notifications */
  lineTotalInBaseUnit: number
  requiresShipping: boolean
  taxable: boolean
  variantId?: string | null
}

export interface PriceValidationResult {
  isValid: boolean
  currency: string
  /** Authoritative grand total in integer smallest currency units */
  totalInSmallestUnit: number
  /** Authoritative items subtotal in integer smallest currency units */
  subtotalInSmallestUnit: number
  /** Validated delivery fee in integer smallest currency units */
  deliveryFeeInSmallestUnit: number
  /** Validated tax amount in integer smallest currency units */
  taxAmountInSmallestUnit: number
  /** Server-validated coupon code (uppercase) if a coupon was applied */
  couponCode?: string
  /** Authoritative coupon discount in integer smallest currency units */
  discountAmountInSmallestUnit: number
  /** Authoritative coupon discount in major currency units */
  discountAmountInBaseUnit: number
  /** Server-validated voucher code (uppercase) if a voucher was applied */
  voucherCode?: string
  /** Server-validated voucher ID if a voucher was applied */
  voucherId?: string
  /** Authoritative voucher discount in integer smallest currency units */
  voucherAmountInSmallestUnit: number
  /** Authoritative voucher discount in major currency units */
  voucherAmountInBaseUnit: number
  /** Grand total in major currency units */
  totalInBaseUnit: number
  /** Items subtotal in major currency units */
  subtotalInBaseUnit: number
  /** Delivery fee in major currency units */
  deliveryFeeInBaseUnit: number
  /** True if at least one line item requires physical shipping */
  requiresAnyShipping: boolean
  /** Canonical polymorphic PayableItems resolved for this checkout */
  payableItems: PayableItem[]
  /** Active or pinned FX rate map used during validation */
  pinnedRates: Record<string, number>
  items: ValidatedCheckoutLineItem[]
  error?: string
}

export interface ValidateCheckoutPricingParams {
  payload: Payload
  items: Array<CheckoutItemInput | string>
  currency: string
  /** Delivery fee in integer smallest currency units (preferred) */
  deliveryFeeInSmallestUnit?: number
  /** Legacy delivery fee in major currency units (used only when `deliveryFeeInSmallestUnit` is omitted) */
  deliveryFeeInBaseUnit?: number
  /** Tax amount in integer smallest currency units */
  taxAmountInSmallestUnit?: number
  /** Optional coupon code to re-validate authoritatively against the server subtotal */
  couponCode?: string
  /** Optional voucher code to re-validate authoritatively against the server subtotal */
  voucherCode?: string
  /** Client-claimed grand total in integer smallest currency units; rejected on mismatch */
  claimedAmountInSmallestUnit?: number
  /** Optional pinned FX rate table shown to the customer at checkout start (§5.6) */
  ratesSnapshot?: Record<string, number | undefined> | null
  /** Optional authenticated user passed into `PayableCollectionConfig.validateAvailability` */
  user?: any
}

function buildInvalidResult(currency: string, error: string): PriceValidationResult {
  return {
    isValid: false,
    currency,
    totalInSmallestUnit: 0,
    subtotalInSmallestUnit: 0,
    deliveryFeeInSmallestUnit: 0,
    taxAmountInSmallestUnit: 0,
    discountAmountInSmallestUnit: 0,
    discountAmountInBaseUnit: 0,
    voucherAmountInSmallestUnit: 0,
    voucherAmountInBaseUnit: 0,
    totalInBaseUnit: 0,
    subtotalInBaseUnit: 0,
    deliveryFeeInBaseUnit: 0,
    requiresAnyShipping: false,
    payableItems: [],
    pinnedRates: {},
    items: [],
    error,
  }
}

/**
 * Polymorphic Server-Side Cart & Checkout Pricing Validation Service (`docs/money-contract.md` §10).
 *
 * - Resolves items across ANY registered payable collection (`products`, `services`, or custom
 *   developer collections such as `courses` registered via `asaasPlugin({ payable })`).
 * - Batches database reads (`where: { id: { in: [...] } }`) — 1 query per distinct collection
 *   plus at most 1 batch query for `variants` (zero N+1 `findByID` loops).
 * - Resolves authoritative integer smallest-unit prices via `resolvePrice()` + active/pinned FX rates.
 * - Rejects disabled currencies, unpriced items, out-of-stock items, and tampered client totals.
 */
export async function validateCheckoutPricing({
  payload,
  items,
  currency,
  deliveryFeeInSmallestUnit,
  deliveryFeeInBaseUnit = 0,
  taxAmountInSmallestUnit = 0,
  couponCode,
  voucherCode,
  claimedAmountInSmallestUnit,
  ratesSnapshot,
  user,
}: ValidateCheckoutPricingParams): Promise<PriceValidationResult> {
  const currUpper = (currency || '').trim().toUpperCase()
  if (!currUpper || !CURRENCY_MAP[currUpper]) {
    return buildInvalidResult(
      currUpper || 'USD',
      `Unsupported or invalid checkout currency "${currency}".`,
    )
  }

  if (!Array.isArray(items) || items.length === 0) {
    return buildInvalidResult(currUpper, 'Cannot validate pricing for an empty cart.')
  }

  let registry: Readonly<Record<string, any>>
  try {
    registry = getPayableRegistry(payload)
  } catch (err: unknown) {
    return buildInvalidResult(
      currUpper,
      err instanceof Error ? err.message : 'Payable registry is not initialised.',
    )
  }

  // 1. Normalize line items & verify every collection slug is registered
  const normalizedLines: NormalizedCheckoutLineInput[] = []
  for (const rawItem of items) {
    if (
      rawItem &&
      typeof rawItem === 'object' &&
      'quantity' in rawItem &&
      (!Number.isFinite(Number((rawItem as any).quantity)) ||
        Number((rawItem as any).quantity) <= 0)
    ) {
      return buildInvalidResult(currUpper, 'Invalid item quantity in checkout payload.')
    }

    const normalized = normalizeCheckoutItemInput(rawItem)
    if (!normalized) {
      return buildInvalidResult(currUpper, 'Invalid item reference in checkout payload.')
    }

    if (!Object.prototype.hasOwnProperty.call(registry, normalized.collection)) {
      return buildInvalidResult(
        currUpper,
        `Collection "${normalized.collection}" is not registered as a payable collection.`,
      )
    }

    normalizedLines.push(normalized)
  }

  // 2. Group unique IDs per collection + unique variant IDs for batched queries
  const idsByCollection = new Map<string, Set<string>>()
  const variantIds = new Set<string>()

  for (const line of normalizedLines) {
    if (!idsByCollection.has(line.collection)) {
      idsByCollection.set(line.collection, new Set())
    }
    idsByCollection.get(line.collection)!.add(line.id)

    if (line.collection === 'products' && line.variantId) {
      variantIds.add(line.variantId)
    }
  }

  // 3. Batch-fetch settings, FX rates, variants, and collection documents in parallel
  const hasFindGlobal = typeof payload.findGlobal === 'function'

  const [settingsDoc, fxState, variantsRes, ...collectionBatches] = await Promise.all([
    hasFindGlobal
      ? payload
          .findGlobal({
            slug: 'settings' as any,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)
      : Promise.resolve(null),
    hasFindGlobal
      ? getActiveRates(payload).catch(() => ({
          base: 'USD',
          rates: {} as Record<string, number>,
          fetchedAt: null,
          isStale: false,
          mode: 'manual' as const,
          spreadPercent: 0,
          roundingMode: 'none' as const,
        }))
      : Promise.resolve({
          base: 'USD',
          rates: {} as Record<string, number>,
          fetchedAt: null,
          isStale: false,
          mode: 'manual' as const,
          spreadPercent: 0,
          roundingMode: 'none' as const,
        }),
    variantIds.size > 0
      ? payload
          .find({
            collection: 'variants' as any,
            where: { id: { in: Array.from(variantIds) } },
            limit: variantIds.size,
            pagination: false,
            depth: 1,
            overrideAccess: true,
          })
          .catch(() => null)
      : Promise.resolve(null),
    ...Array.from(idsByCollection.entries()).map(async ([slug, idSet]) => {
      const ids = Array.from(idSet)
      const res = await payload
        .find({
          collection: slug as any,
          where: { id: { in: ids } },
          limit: ids.length,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      return [slug, res?.docs ?? []] as const
    }),
  ])

  const enabledCurrencies = settingsDoc
    ? resolveStoreEnabledCurrencies(settingsDoc as Record<string, any>)
    : undefined

  if (enabledCurrencies && enabledCurrencies.length > 0 && !enabledCurrencies.includes(currUpper)) {
    return buildInvalidResult(
      currUpper,
      `Currency "${currUpper}" is not enabled for checkout in store settings.`,
    )
  }

  const effectiveRates: Record<string, number> = {}
  const rawRatesSource = ratesSnapshot !== undefined ? ratesSnapshot : fxState.rates
  if (rawRatesSource && typeof rawRatesSource === 'object') {
    for (const [k, v] of Object.entries(rawRatesSource)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        effectiveRates[k.toUpperCase()] = v
      }
    }
  }

  const variantsMap = new Map<string, Record<string, any>>()
  for (const v of variantsRes?.docs ?? []) {
    if (v && typeof v === 'object') {
      variantsMap.set(String((v as any).id), v as Record<string, any>)
    }
  }

  const docsByCollection = new Map<string, Map<string, Record<string, any>>>()
  for (const [slug, docs] of collectionBatches) {
    const map = new Map<string, Record<string, any>>()
    for (const d of docs) {
      if (d && typeof d === 'object') {
        map.set(String((d as any).id), d as Record<string, any>)
      }
    }
    docsByCollection.set(slug, map)
  }

  const variantsForOptionLookup: any[] = Array.from(variantsMap.values())
  for (const line of normalizedLines) {
    if (line.collection === 'products' && line.variantId && !variantsMap.has(line.variantId)) {
      const productDoc = docsByCollection.get('products')?.get(line.id)
      const rawInline = Array.isArray(productDoc?.variants)
        ? productDoc.variants
        : Array.isArray(productDoc?.variants?.docs)
          ? productDoc.variants.docs
          : []
      const inlineVariant = rawInline.find(
        (v: any) => v && typeof v === 'object' && String(v.id) === String(line.variantId),
      )
      if (inlineVariant) variantsForOptionLookup.push(inlineVariant)
    }
  }
  const optionToTypeMap =
    variantsForOptionLookup.length > 0
      ? await buildOptionToVariantTypeMapFromPayload(payload, variantsForOptionLookup)
      : new Map<string, string>()

  // 4. Validate availability & resolve PayableItems
  const payableItems: PayableItem[] = []
  const validatedItems: ValidatedCheckoutLineItem[] = []
  let subtotalInSmallestUnit = 0

  for (const line of normalizedLines) {
    const config = registry[line.collection]
    const doc = docsByCollection.get(line.collection)?.get(line.id)

    if (!doc) {
      return buildInvalidResult(
        currUpper,
        `Item "${line.id}" in "${line.collection}" does not exist or is no longer available.`,
      )
    }

    let variantDoc: Record<string, any> | null = null
    if (line.collection === 'products' && !line.variantId) {
      const rawInlineVariants = Array.isArray(doc.variants)
        ? doc.variants
        : Array.isArray(doc.variants?.docs)
          ? doc.variants.docs
          : []
      if (Boolean(doc.enableVariants) || rawInlineVariants.length > 0) {
        const title = doc.title || line.id
        return buildInvalidResult(
          currUpper,
          `Please select a variation for "${title}" before checkout.`,
        )
      }
    }

    if (line.collection === 'products' && line.variantId) {
      variantDoc = variantsMap.get(line.variantId) ?? null
      if (!variantDoc) {
        // Also check inline populated variants on the product document if present
        const rawInline = Array.isArray(doc.variants)
          ? doc.variants
          : Array.isArray(doc.variants?.docs)
            ? doc.variants.docs
            : []
        variantDoc =
          (rawInline.find(
            (v: any) => v && typeof v === 'object' && String(v.id) === String(line.variantId),
          ) as Record<string, any> | undefined) ?? null
      }

      if (!variantDoc) {
        return buildInvalidResult(
          currUpper,
          `Variant "${line.variantId}" was not found for product "${doc.title || line.id}".`,
        )
      }

      if (!isVariantMatchingProductTypes(variantDoc, doc.variantTypes, optionToTypeMap)) {
        return buildInvalidResult(
          currUpper,
          `Variant "${line.variantId}" is no longer available for product "${doc.title || line.id}".`,
        )
      }

      if (
        !isInfiniteInventory(variantDoc.inventory) &&
        (!isInStockInventory(variantDoc.inventory) ||
          (typeof variantDoc.inventory === 'number' && variantDoc.inventory < line.quantity))
      ) {
        const title = doc.title || line.id
        return buildInvalidResult(
          currUpper,
          typeof variantDoc.inventory === 'number' && variantDoc.inventory <= 0
            ? `Selected variant for "${title}" is out of stock.`
            : `Only ${variantDoc.inventory} left in stock for selected variant of "${title}".`,
        )
      }
    }

    if (typeof config.validateAvailability === 'function') {
      const availability = variantDoc
        ? await config.validateAvailability(doc, line.quantity, user, { variant: variantDoc })
        : await config.validateAvailability(doc, line.quantity, user)
      if (!availability?.ok) {
        return buildInvalidResult(
          currUpper,
          availability?.reason ||
            `Item "${doc[config.titleField || 'title'] || line.id}" is currently unavailable.`,
        )
      }
    }

    let payableItem: PayableItem
    try {
      payableItem = await docToPayableItem(config, {
        doc,
        collectionSlug: line.collection,
        quantity: line.quantity,
        targetCurrency: currUpper,
        storeCurrency: fxState.base,
        conversionMode: fxState.mode,
        rates: effectiveRates,
        spreadPercent: fxState.spreadPercent,
        roundingMode: fxState.roundingMode,
        enabledCurrencies,
        variant: variantDoc,
        itemInput: line,
      })
    } catch (err: unknown) {
      return buildInvalidResult(
        currUpper,
        err instanceof Error
          ? err.message
          : `Failed to resolve price in ${currUpper} for "${line.collection}:${line.id}".`,
      )
    }

    const lineTotalInSmallestUnit = payableItem.unitAmount * line.quantity
    subtotalInSmallestUnit += lineTotalInSmallestUnit
    payableItems.push(payableItem)

    validatedItems.push({
      id: payableItem.id,
      collection: payableItem.collection,
      type: payableItem.type,
      title: payableItem.subtitle
        ? `${payableItem.title} (${payableItem.subtitle})`
        : payableItem.title,
      quantity: line.quantity,
      unitPriceInSmallestUnit: payableItem.unitAmount,
      lineTotalInSmallestUnit,
      unitPriceInBaseUnit: fromSmallestUnit(payableItem.unitAmount, currUpper),
      lineTotalInBaseUnit: fromSmallestUnit(lineTotalInSmallestUnit, currUpper),
      requiresShipping: payableItem.requiresShipping,
      taxable: payableItem.taxable,
      variantId: payableItem.variantId ?? null,
    })
  }

  // 5. Re-validate coupon and voucher based on discountRedemptionMode setting
  let validatedCouponCode: string | undefined
  let discountAmountInSmallestUnit = 0
  let discountAmountInBaseUnit = 0
  let validatedVoucherCode: string | undefined
  let validatedVoucherId: string | undefined
  let voucherAmountInSmallestUnit = 0
  let voucherAmountInBaseUnit = 0

  const rawCouponCode = typeof couponCode === 'string' ? couponCode.trim() : ''
  const rawVoucherCode = typeof voucherCode === 'string' ? voucherCode.trim() : ''

  // Fetch discount redemption mode from Marketing Settings
  let discountRedemptionMode: 'exclusive' | 'voucher_first' | 'coupon_first' = 'exclusive'
  try {
    const { getMarketingSettings } = await import('@bunyaan/payload-marketing')
    const marketingSettings = await getMarketingSettings(payload)
    discountRedemptionMode = marketingSettings.discountRedemptionMode || 'exclusive'
  } catch {
    // Marketing plugin not available, default to exclusive
  }

  // Check if both coupon and voucher are provided when mode is exclusive
  if (discountRedemptionMode === 'exclusive' && rawCouponCode && rawVoucherCode) {
    return buildInvalidResult(
      currUpper,
      'You can only apply either a coupon code or a gift card, not both. Please remove one to continue.',
    )
  }

  // Apply discounts based on the redemption mode
  if (discountRedemptionMode === 'voucher_first') {
    // Voucher first, then coupon on remainder
    if (rawVoucherCode) {
      try {
        const { validateVoucher } = await import('@bunyaan/payload-marketing')
        const voucherResult = await validateVoucher({
          payload,
          code: rawVoucherCode,
          subtotal: fromSmallestUnit(subtotalInSmallestUnit, currUpper),
          userId: user?.id ? String(user.id) : undefined,
          targetCurrency: currUpper,
        })

        if (!voucherResult.valid) {
          return buildInvalidResult(currUpper, voucherResult.error)
        }

        validatedVoucherCode = voucherResult.code
        validatedVoucherId = voucherResult.voucherId
        voucherAmountInSmallestUnit = Math.min(
          subtotalInSmallestUnit,
          Math.max(0, toSmallestUnit(voucherResult.applicableAmount, currUpper)),
        )
        voucherAmountInBaseUnit = fromSmallestUnit(voucherAmountInSmallestUnit, currUpper)
      } catch {
        // Voucher validation not available
      }
    }

    // Calculate remaining after voucher for coupon
    const afterVoucherSubtotal = Math.max(0, subtotalInSmallestUnit - voucherAmountInSmallestUnit)

    if (rawCouponCode && afterVoucherSubtotal > 0) {
      const couponResult = await validateCoupon({
        payload,
        code: rawCouponCode,
        subtotal: fromSmallestUnit(afterVoucherSubtotal, currUpper),
      })

      if (!couponResult.valid) {
        return buildInvalidResult(currUpper, couponResult.error)
      }

      validatedCouponCode = couponResult.code
      discountAmountInSmallestUnit = Math.min(
        afterVoucherSubtotal,
        Math.max(0, toSmallestUnit(couponResult.discountAmount, currUpper)),
      )
      discountAmountInBaseUnit = fromSmallestUnit(discountAmountInSmallestUnit, currUpper)
    }
  } else {
    // coupon_first (default) or exclusive mode - coupon first, then voucher on remainder
    if (rawCouponCode) {
      const couponResult = await validateCoupon({
        payload,
        code: rawCouponCode,
        subtotal: fromSmallestUnit(subtotalInSmallestUnit, currUpper),
      })

      if (!couponResult.valid) {
        return buildInvalidResult(currUpper, couponResult.error)
      }

      validatedCouponCode = couponResult.code
      discountAmountInSmallestUnit = Math.min(
        subtotalInSmallestUnit,
        Math.max(0, toSmallestUnit(couponResult.discountAmount, currUpper)),
      )
      discountAmountInBaseUnit = fromSmallestUnit(discountAmountInSmallestUnit, currUpper)
    }

    // Calculate remaining after coupon for voucher
    const afterCouponSubtotal = Math.max(0, subtotalInSmallestUnit - discountAmountInSmallestUnit)

    if (rawVoucherCode && afterCouponSubtotal > 0) {
      try {
        const { validateVoucher } = await import('@bunyaan/payload-marketing')
        const voucherResult = await validateVoucher({
          payload,
          code: rawVoucherCode,
          subtotal: fromSmallestUnit(afterCouponSubtotal, currUpper),
          userId: user?.id ? String(user.id) : undefined,
          targetCurrency: currUpper,
        })

        if (!voucherResult.valid) {
          return buildInvalidResult(currUpper, voucherResult.error)
        }

        validatedVoucherCode = voucherResult.code
        validatedVoucherId = voucherResult.voucherId
        voucherAmountInSmallestUnit = Math.min(
          afterCouponSubtotal,
          Math.max(0, toSmallestUnit(voucherResult.applicableAmount, currUpper)),
        )
        voucherAmountInBaseUnit = fromSmallestUnit(voucherAmountInSmallestUnit, currUpper)
      } catch {
        // Voucher validation not available
      }
    }
  }

  // Calculate total discounts (coupon + voucher)
  const totalDiscountInSmallestUnit = discountAmountInSmallestUnit + voucherAmountInSmallestUnit
  const discountedSubtotalInSmallestUnit = Math.max(
    0,
    subtotalInSmallestUnit - totalDiscountInSmallestUnit,
  )

  const requiresAnyShipping = payableItems.some((item) => item.requiresShipping)

  const resolvedDeliverySmallest =
    typeof deliveryFeeInSmallestUnit === 'number' && Number.isFinite(deliveryFeeInSmallestUnit)
      ? Math.max(0, Math.round(deliveryFeeInSmallestUnit))
      : toSmallestUnit(Math.max(0, Number(deliveryFeeInBaseUnit) || 0), currUpper)

  const effectiveDeliverySmallest = requiresAnyShipping ? resolvedDeliverySmallest : 0

  const resolvedTaxSmallest =
    typeof taxAmountInSmallestUnit === 'number' && Number.isFinite(taxAmountInSmallestUnit)
      ? Math.max(0, Math.round(taxAmountInSmallestUnit))
      : 0

  const totalInSmallestUnit =
    discountedSubtotalInSmallestUnit + effectiveDeliverySmallest + resolvedTaxSmallest

  const subtotalInBaseUnit = fromSmallestUnit(subtotalInSmallestUnit, currUpper)
  const resolvedDeliveryMajor = fromSmallestUnit(effectiveDeliverySmallest, currUpper)
  const totalInBaseUnit = fromSmallestUnit(totalInSmallestUnit, currUpper)

  // 6. Verify client-claimed amount if supplied (`docs/money-contract.md` §10.7)
  if (claimedAmountInSmallestUnit !== undefined && claimedAmountInSmallestUnit !== null) {
    const claimedRounded = Math.round(Number(claimedAmountInSmallestUnit))
    if (!Number.isFinite(claimedRounded) || claimedRounded !== totalInSmallestUnit) {
      return {
        isValid: false,
        currency: currUpper,
        totalInSmallestUnit,
        subtotalInSmallestUnit,
        deliveryFeeInSmallestUnit: effectiveDeliverySmallest,
        taxAmountInSmallestUnit: resolvedTaxSmallest,
        ...(validatedCouponCode ? { couponCode: validatedCouponCode } : {}),
        discountAmountInSmallestUnit,
        discountAmountInBaseUnit,
        ...(validatedVoucherCode
          ? { voucherCode: validatedVoucherCode, voucherId: validatedVoucherId }
          : {}),
        voucherAmountInSmallestUnit,
        voucherAmountInBaseUnit,
        totalInBaseUnit,
        subtotalInBaseUnit,
        deliveryFeeInBaseUnit: resolvedDeliveryMajor,
        requiresAnyShipping,
        payableItems,
        pinnedRates: effectiveRates,
        items: validatedItems,
        error: `Price mismatch: client claimed ${claimedRounded} (${currUpper} smallest unit), authoritative server total is ${totalInSmallestUnit}. Please refresh your cart and try again.`,
      }
    }
  }

  return {
    isValid: true,
    currency: currUpper,
    totalInSmallestUnit,
    subtotalInSmallestUnit,
    deliveryFeeInSmallestUnit: effectiveDeliverySmallest,
    taxAmountInSmallestUnit: resolvedTaxSmallest,
    ...(validatedCouponCode ? { couponCode: validatedCouponCode } : {}),
    discountAmountInSmallestUnit,
    discountAmountInBaseUnit,
    ...(validatedVoucherCode
      ? { voucherCode: validatedVoucherCode, voucherId: validatedVoucherId }
      : {}),
    voucherAmountInSmallestUnit,
    voucherAmountInBaseUnit,
    totalInBaseUnit,
    subtotalInBaseUnit,
    deliveryFeeInBaseUnit: resolvedDeliveryMajor,
    requiresAnyShipping,
    payableItems,
    pinnedRates: effectiveRates,
    items: validatedItems,
  }
}
