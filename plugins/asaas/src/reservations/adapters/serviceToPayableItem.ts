import type { RoundingMode } from '../../core/utils/currency'
import { resolvePrice, type CurrencyConversionMode } from '../../payments/currency/resolvePrice'
import type { PayableItem } from '../../payments/types/payable'
import { normalizeServicePaymentMode } from '../utils/servicePayment'

export interface ServicePayableOptions {
  /** Customer / checkout target ISO 4217 currency */
  targetCurrency: string
  /** Store default ISO 4217 currency (required; determines which triad fields to use as the base) */
  storeCurrency: string
  /** Quantity / number of seats or appointments (defaults to `1`) */
  quantity?: number
  /**
   * When `service.paymentRequirement === 'deposit'`, whether to charge only the upfront deposit
   * (`true`, default) or the full service price (`false`).
   */
  payDeposit?: boolean
  /** Optional reservation hold / booking document ID */
  reservationId?: string
  /** Optional ISO timestamp of the booked slot */
  slotStart?: string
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
  /** Override collection slug if services collection was renamed (defaults to `'services'`) */
  collectionSlug?: string
}

function extractServiceImageUrl(service: Record<string, any>): string | null {
  const candidate = service?.image ?? service?.thumbnail ?? service?.coverImage
  if (!candidate) return null
  if (typeof candidate === 'string') {
    return candidate.startsWith('/') || candidate.startsWith('http') ? candidate : null
  }
  if (typeof candidate === 'object' && typeof (candidate as any).url === 'string') {
    return (candidate as any).url
  }
  return null
}

/**
 * Canonical adapter converting a Payload `services` document (`payload-reserve`)
 * into a {@link PayableItem}.
 *
 * Normative `docs/money-contract.md` guarantees (post-multi-currency fix):
 * - `service.priceIn<CUR>`, `service.priceIn<CUR>Enabled`, and `service.compareAtPriceIn<CUR>`
 *   are stored in **integer smallest units** — `toSmallestUnit` is NEVER called on them.
 * - `service.depositAmount` (fixed type) is stored in **integer smallest units** — same rule applies.
 * - `resolvePrice()` handles per-currency resolution, FX conversion, and `Enabled` gate.
 * - Services never require physical shipping (`requiresShipping: false` by default).
 */
export function serviceToPayableItem(
  service: Record<string, any>,
  opts: ServicePayableOptions,
): PayableItem {
  if (!service || typeof service !== 'object') {
    throw new Error('[serviceToPayableItem] Invalid service document.')
  }

  const targetUpper = (opts.targetCurrency || '').trim().toUpperCase()
  const storeUpper = (opts.storeCurrency || 'USD').trim().toUpperCase()

  if (!targetUpper || !storeUpper) {
    throw new Error('[serviceToPayableItem] Both targetCurrency and storeCurrency are required.')
  }

  const quantity = Math.max(1, Math.floor(Number(opts.quantity ?? 1) || 1))
  const serviceTitle = String(service.name || service.title || service.id || 'Service')
  const paymentMode = normalizeServicePaymentMode(service)
  const isShippable =
    typeof service.shippable === 'boolean'
      ? service.shippable
      : typeof service.requiresShipping === 'boolean'
        ? service.requiresShipping
        : false

  if (paymentMode === 'free') {
    return {
      id: String(service.id),
      collection: opts.collectionSlug || 'services',
      type: 'service',
      title: serviceTitle,
      imageUrl: extractServiceImageUrl(service),
      unitAmount: 0,
      compareAtAmount: null,
      currency: targetUpper,
      quantity,
      shippable: isShippable,
      requiresShipping: isShippable,
      taxable: false,
      metadata: {
        fullPrice: 0,
        remainingBalance: 0,
        serviceBaseCurrency: storeUpper,
        paymentRequirement: 'free',
        isDeposit: false,
        duration: service.duration ?? null,
        reservationId: opts.reservationId ?? null,
        slotStart: opts.slotStart ?? null,
      },
    }
  }

  // Resolve the full price via the canonical triad fields (priceIn<CUR> / priceIn<CUR>Enabled)
  const priceResult = resolvePrice({
    overrides: service,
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
      `Service "${serviceTitle}" is not available for purchase in ${targetUpper} (${priceResult.unavailableReason}).`,
    )
  }

  const fullPriceInTargetSmallest = priceResult.smallestUnitAmount

  // Resolve compare-at price for direct (non-FX-converted) pricing
  let compareAtInTargetSmallest: number | null = null
  if (!priceResult.isConverted) {
    const enabledVal = service[`priceIn${targetUpper}Enabled`]
    const rawCompare = service[`compareAtPriceIn${targetUpper}`]
    if (
      (enabledVal === true || (targetUpper === storeUpper && enabledVal !== false)) &&
      typeof rawCompare === 'number' &&
      Number.isFinite(rawCompare) &&
      rawCompare > fullPriceInTargetSmallest
    ) {
      compareAtInTargetSmallest = Math.round(rawCompare)
    }
  }

  const isDepositCharge = paymentMode === 'deposit' && opts.payDeposit !== false

  let unitAmount = 0
  if (paymentMode === 'pay_on_arrival') {
    unitAmount = 0
  } else if (
    paymentMode === 'full' ||
    (paymentMode === 'deposit' && opts.payDeposit === false)
  ) {
    unitAmount = fullPriceInTargetSmallest
  } else if (isDepositCharge) {
    const rawDeposit = Math.max(0, Number(service.depositAmount ?? 0))
    if (!Number.isFinite(rawDeposit)) {
      throw new Error(`Service "${serviceTitle}" has an invalid deposit amount.`)
    }

    if (service.depositType === 'percentage') {
      const pct = Math.min(100, Math.max(0, rawDeposit))
      unitAmount = Math.round((fullPriceInTargetSmallest * pct) / 100)
    } else {
      // Fixed deposit is stored in integer smallest units (same contract as priceIn<CUR>)
      const fixedDepositSmallest = Math.round(rawDeposit)

      if (targetUpper === storeUpper) {
        unitAmount = Math.min(fullPriceInTargetSmallest, fixedDepositSmallest)
      } else {
        // For converted currencies, apply the same FX rate to the fixed deposit amount
        const depositResult = resolvePrice({
          baseAmount: fixedDepositSmallest,
          isSmallestUnit: true,
          overrides: null,
          baseCurrency: storeUpper,
          targetCurrency: targetUpper,
          mode: opts.conversionMode ?? 'manual',
          rates: opts.rates,
          spreadPercent: opts.spreadPercent,
          roundingMode: opts.roundingMode,
          enabledCurrencies: opts.enabledCurrencies,
        })
        if (!depositResult.available && fixedDepositSmallest > 0) {
          throw new Error(
            `Service "${serviceTitle}" deposit cannot be converted to ${targetUpper} (${depositResult.unavailableReason}).`,
          )
        }
        unitAmount = Math.min(
          fullPriceInTargetSmallest,
          depositResult.available ? depositResult.smallestUnitAmount : fixedDepositSmallest,
        )
      }
    }
  }

  const remainingBalanceInSmallestUnit = Math.max(0, fullPriceInTargetSmallest - unitAmount)

  return {
    id: String(service.id),
    collection: opts.collectionSlug || 'services',
    type: 'service',
    title: serviceTitle,
    subtitle: isDepositCharge
      ? 'Deposit'
      : paymentMode === 'pay_on_arrival'
        ? 'Pay on Arrival'
        : undefined,
    imageUrl: extractServiceImageUrl(service),
    unitAmount,
    compareAtAmount: compareAtInTargetSmallest,
    currency: targetUpper,
    quantity,
    shippable: isShippable,
    requiresShipping: isShippable,
    taxable: service.taxable !== false,
    metadata: {
      fullPrice: fullPriceInTargetSmallest,
      remainingBalance: remainingBalanceInSmallestUnit,
      serviceBaseCurrency: storeUpper,
      paymentRequirement: paymentMode,
      isDeposit: isDepositCharge,
      duration: service.duration ?? null,
      reservationId: opts.reservationId ?? null,
      slotStart: opts.slotStart ?? null,
    },
  }
}
