import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'

export type ServicePaymentMode = 'free' | 'pay_on_arrival' | 'deposit' | 'full'

export type RawServicePaymentRequirement = ServicePaymentMode | 'none' | null | undefined

export type ReservationPaymentStatus =
  | 'free'
  | 'unpaid'
  | 'deposit_paid'
  | 'fully_paid'
  | 'refunded'

export interface ComputedServiceBookingPricing {
  mode: ServicePaymentMode
  fullPrice: number
  fullPriceSmallest: number
  /** Upfront online charge due at checkout (`0` for `free` and `pay_on_arrival`). */
  depositAmount: number
  depositAmountSmallest: number
  /** Remaining amount payable on arrival (`fullPrice` for `pay_on_arrival`, remainder for `deposit`, `0` otherwise). */
  balanceDue: number
  balanceDueSmallest: number
  depositPercent: number | null
  isFree: boolean
  isPayOnArrival: boolean
  isDeposit: boolean
  isFullPayment: boolean
  /** True only when online checkout payment is required right now (`full` or `deposit` with amount > 0). */
  requiresOnlineCheckout: boolean
  currencyAvailable: boolean
  currency: string
}

export interface PriceResolverResult {
  available?: boolean
  amount?: number
  amountSmallest?: number
  smallestUnitAmount?: number
  currency?: string
  formatted?: string
}

export type ServicePriceResolver = (
  itemOrAmount: unknown,
  options?: { targetCurrency?: string; isSmallestUnit?: boolean },
) => PriceResolverResult

const PRICE_TRIAD_KEY_RE = /^priceIn([A-Z]{3})$/

/**
 * Returns `true` if a service document defines at least one active positive price
 * across the canonical 31-currency triad (`priceIn<CUR>`) or legacy scalar fields.
 */
export function hasAnyPositiveServicePrice(
  service: Record<string, any> | null | undefined,
): boolean {
  if (!service || typeof service !== 'object') return false

  for (const key of Object.keys(service)) {
    const match = PRICE_TRIAD_KEY_RE.exec(key)
    if (!match) continue
    const code = match[1]
    const rawVal = Number(service[key])
    if (!Number.isFinite(rawVal) || rawVal <= 0) continue
    const enabledKey = `priceIn${code}Enabled`
    if (Object.prototype.hasOwnProperty.call(service, enabledKey) && service[enabledKey] === false) {
      continue
    }
    return true
  }

  if (typeof service.priceAmount === 'number' && Number.isFinite(service.priceAmount) && service.priceAmount > 0) {
    return true
  }
  if (typeof service.price === 'number' && Number.isFinite(service.price) && service.price > 0) {
    return true
  }

  return false
}

/**
 * Normalizes a service's `paymentRequirement` (including legacy `'none'`) into one of
 * the 4 canonical booking payment modes:
 * - `'free'`: completely free service ($0 total, $0 due on arrival)
 * - `'pay_on_arrival'`: no online payment now, full price due on arrival
 * - `'deposit'`: partial upfront online payment, remainder due on arrival
 * - `'full'`: full payment required online upfront
 */
export function normalizeServicePaymentMode(
  service: Record<string, any> | null | undefined,
): ServicePaymentMode {
  if (!service || typeof service !== 'object') return 'free'

  const raw = service.paymentRequirement as RawServicePaymentRequirement
  if (raw === 'free' || raw === 'pay_on_arrival' || raw === 'deposit' || raw === 'full') {
    return raw
  }

  if (raw === 'none') {
    return hasAnyPositiveServicePrice(service) ? 'pay_on_arrival' : 'free'
  }

  return hasAnyPositiveServicePrice(service) ? 'full' : 'free'
}

/**
 * Resolves a service's complete frontend/wizard pricing breakdown consistently across
 * ServiceCard, ServiceDetail, FeaturedService, and BookingWizard.
 */
export function computeServiceBookingPricing(args: {
  service: Record<string, any> | null | undefined
  activeCurrency?: string | null
  resolvePrice?: ServicePriceResolver
}): ComputedServiceBookingPricing {
  const { service, activeCurrency, resolvePrice } = args
  const upperCurrency = (activeCurrency || 'USD').trim().toUpperCase() || 'USD'

  if (!service || typeof service !== 'object') {
    return {
      mode: 'free',
      fullPrice: 0,
      fullPriceSmallest: 0,
      depositAmount: 0,
      depositAmountSmallest: 0,
      balanceDue: 0,
      balanceDueSmallest: 0,
      depositPercent: null,
      isFree: true,
      isPayOnArrival: false,
      isDeposit: false,
      isFullPayment: false,
      requiresOnlineCheckout: false,
      currencyAvailable: true,
      currency: upperCurrency,
    }
  }

  const mode = normalizeServicePaymentMode(service)

  if (mode === 'free') {
    return {
      mode: 'free',
      fullPrice: 0,
      fullPriceSmallest: 0,
      depositAmount: 0,
      depositAmountSmallest: 0,
      balanceDue: 0,
      balanceDueSmallest: 0,
      depositPercent: null,
      isFree: true,
      isPayOnArrival: false,
      isDeposit: false,
      isFullPayment: false,
      requiresOnlineCheckout: false,
      currencyAvailable: true,
      currency: upperCurrency,
    }
  }

  const resolved: PriceResolverResult = resolvePrice
    ? resolvePrice(service, { targetCurrency: upperCurrency })
    : (() => {
        const enabledKey = `priceIn${upperCurrency}Enabled`
        const priceKey = `priceIn${upperCurrency}`
        const hasEnabledFlag = Object.prototype.hasOwnProperty.call(service, enabledKey)
        const enabled = hasEnabledFlag ? service[enabledKey] === true : true
        const rawSmallest = Number(service[priceKey])
        if (enabled && Number.isFinite(rawSmallest) && rawSmallest >= 0 && priceKey in service) {
          return {
            available: rawSmallest > 0,
            amount: fromSmallestUnit(Math.round(rawSmallest), upperCurrency),
            amountSmallest: Math.round(rawSmallest),
            currency: upperCurrency,
          }
        }
        return {
          available: false,
          amount: 0,
          amountSmallest: 0,
          currency: upperCurrency,
        }
      })()

  const currency = (resolved.currency || upperCurrency).toUpperCase()

  if (!resolved.available) {
    return {
      mode,
      fullPrice: 0,
      fullPriceSmallest: 0,
      depositAmount: 0,
      depositAmountSmallest: 0,
      balanceDue: 0,
      balanceDueSmallest: 0,
      depositPercent: null,
      isFree: false,
      isPayOnArrival: mode === 'pay_on_arrival',
      isDeposit: mode === 'deposit',
      isFullPayment: mode === 'full',
      requiresOnlineCheckout: false,
      currencyAvailable: false,
      currency,
    }
  }

  const rawPrice = Math.max(0, Number(resolved.amount ?? 0) || 0)
  const rawPriceSmallest =
    typeof resolved.amountSmallest === 'number' && Number.isFinite(resolved.amountSmallest)
      ? Math.max(0, Math.round(resolved.amountSmallest))
      : typeof resolved.smallestUnitAmount === 'number' && Number.isFinite(resolved.smallestUnitAmount)
        ? Math.max(0, Math.round(resolved.smallestUnitAmount))
        : toSmallestUnit(rawPrice, currency)

  if (mode === 'pay_on_arrival' || rawPriceSmallest === 0) {
    return {
      mode: mode === 'pay_on_arrival' ? 'pay_on_arrival' : 'free',
      fullPrice: rawPrice,
      fullPriceSmallest: rawPriceSmallest,
      depositAmount: 0,
      depositAmountSmallest: 0,
      balanceDue: mode === 'pay_on_arrival' ? rawPrice : 0,
      balanceDueSmallest: mode === 'pay_on_arrival' ? rawPriceSmallest : 0,
      depositPercent: null,
      isFree: rawPriceSmallest === 0 && mode !== 'pay_on_arrival',
      isPayOnArrival: mode === 'pay_on_arrival',
      isDeposit: false,
      isFullPayment: false,
      requiresOnlineCheckout: false,
      currencyAvailable: true,
      currency,
    }
  }

  if (mode === 'deposit') {
    const rawDepositVal = Number(service.depositAmount)
    if (Number.isFinite(rawDepositVal) && rawDepositVal > 0) {
      let depositAmountSmallest = 0
      let depositAmount = 0
      let depositPercent: number | null = null

      if (service.depositType === 'percentage') {
        const pct = Math.min(100, Math.max(0, rawDepositVal))
        depositPercent = pct
        depositAmountSmallest = Math.round((rawPriceSmallest * pct) / 100)
        depositAmount = Math.min((rawPrice * pct) / 100, rawPrice)
      } else {
        const rawFixedSmallest = Math.max(0, Math.round(rawDepositVal))
        const resolvedDeposit = resolvePrice
          ? resolvePrice(rawFixedSmallest, {
              targetCurrency: currency,
              isSmallestUnit: true,
            })
          : undefined
        const effectiveFixedSmallest =
          resolvedDeposit &&
          resolvedDeposit.available &&
          typeof resolvedDeposit.amountSmallest === 'number'
            ? resolvedDeposit.amountSmallest
            : rawFixedSmallest
        depositAmountSmallest = Math.min(rawPriceSmallest, effectiveFixedSmallest)
        depositAmount = Math.min(fromSmallestUnit(depositAmountSmallest, currency), rawPrice)
      }

      const balanceDueSmallest = Math.max(0, rawPriceSmallest - depositAmountSmallest)
      const balanceDue = Math.max(0, rawPrice - depositAmount)

      return {
        mode: 'deposit',
        fullPrice: rawPrice,
        fullPriceSmallest: rawPriceSmallest,
        depositAmount,
        depositAmountSmallest,
        balanceDue,
        balanceDueSmallest,
        depositPercent,
        isFree: false,
        isPayOnArrival: false,
        isDeposit: true,
        isFullPayment: false,
        requiresOnlineCheckout: depositAmountSmallest > 0,
        currencyAvailable: true,
        currency,
      }
    }
  }

  return {
    mode: 'full',
    fullPrice: rawPrice,
    fullPriceSmallest: rawPriceSmallest,
    depositAmount: rawPrice,
    depositAmountSmallest: rawPriceSmallest,
    balanceDue: 0,
    balanceDueSmallest: 0,
    depositPercent: null,
    isFree: false,
    isPayOnArrival: false,
    isDeposit: false,
    isFullPayment: true,
    requiresOnlineCheckout: rawPriceSmallest > 0,
    currencyAvailable: true,
    currency,
  }
}

/**
 * Resolves the effective reservation payment status, distinguishing historical `'unpaid'`
 * zero-balance bookings as `'free'` when no payment was made and nothing is owed on arrival.
 */
export function resolveEffectiveReservationPaymentStatus(args: {
  paymentStatus?: string | null
  amountPaid?: number | null
  remainingBalance?: number | null
}): ReservationPaymentStatus {
  const raw = args.paymentStatus
  const paid = Number(args.amountPaid) || 0
  const remaining = Number(args.remainingBalance) || 0

  if (raw === 'free' || raw === 'deposit_paid' || raw === 'fully_paid' || raw === 'refunded') {
    return raw
  }

  if (raw === 'unpaid') {
    return paid <= 0 && remaining <= 0 ? 'free' : 'unpaid'
  }

  if (paid > 0) {
    return remaining > 0 ? 'deposit_paid' : 'fully_paid'
  }

  return remaining > 0 ? 'unpaid' : 'free'
}

/**
 * Localized human-readable label for reservation payment statuses across confirmation,
 * account history, admin calendar, and emails.
 */
export function getBookingPaymentStatusLabel(
  status: string | null | undefined,
  locale = 'en',
  amounts?: { amountPaid?: number | null; remainingBalance?: number | null },
): string {
  const isAr = locale === 'ar'
  const effective = resolveEffectiveReservationPaymentStatus({
    paymentStatus: status,
    amountPaid: amounts?.amountPaid,
    remainingBalance: amounts?.remainingBalance,
  })

  switch (effective) {
    case 'free':
      return isAr ? 'مجاني (بدون رسوم)' : 'Free (No Charge)'
    case 'deposit_paid':
      return isAr ? 'تم دفع العربون' : 'Deposit Paid'
    case 'fully_paid':
      return isAr ? 'مدفوع بالكامل' : 'Fully Paid'
    case 'refunded':
      return isAr ? 'تم الاسترداد' : 'Refunded'
    case 'unpaid':
    default:
      return isAr ? 'الدفع عند الحضور' : 'Pay on Arrival'
  }
}
