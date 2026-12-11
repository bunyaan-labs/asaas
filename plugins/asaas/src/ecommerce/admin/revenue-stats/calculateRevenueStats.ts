import { applyRounding, fromSmallestUnit } from '../../../core/utils/currency'
import { resolveItemPrice } from '../../../payments/currency/resolveItemPrice'
import type { CurrencyConversionMode } from '../../../payments/currency/resolvePrice'
import { computeServiceBookingPricing } from '../../../reservations/utils/servicePayment'
import {
  startOfToday,
  startOfYesterday,
  startOfWeek,
  subWeeks,
  startOfMonth,
  subMonths,
  startOfYear,
  subYears,
  subDays,
  format,
} from 'date-fns'

export type StatPeriod = { amount: number; sales: number; newSubs: number; stoppedSubs: number }

export type ChartDataPoint = { name: string; completed: number; pending: number }

export interface RevenueStatsResult {
  totalCompleted: number
  totalPending: number
  totalRefunded: number
  totalSales: number
  totalActiveSubscriptions: number
  totalBookingsRevenue: number
  totalBookingsSales: number
  unconvertedCount: number
  unconvertedCurrencies: string[]
  stats: {
    today: StatPeriod
    yesterday: StatPeriod
    thisWeek: StatPeriod
    lastWeek: StatPeriod
    thisMonth: StatPeriod
    lastMonth: StatPeriod
    thisYear: StatPeriod
    lastYear: StatPeriod
  }
  dailyData: ChartDataPoint[]
  weeklyData: ChartDataPoint[]
  monthlyData: ChartDataPoint[]
}

export interface CalculateRevenueStatsInput {
  transactions: any[]
  subscriptions: any[]
  reservations: any[]
  orders?: any[]
  productsById?: Map<string, any>
  variantsById?: Map<string, any>
  servicesById?: Map<string, any>
  customDocsByKey?: Map<string, any>
  defaultCurrency: string
  conversionMode: CurrencyConversionMode
  rates?: Record<string, number> | null
  now?: Date
}

function normalizeCurrency(code: unknown, fallback: string): string {
  if (typeof code === 'string' && code.trim()) {
    return code.trim().toUpperCase()
  }
  return fallback
}

function extractRelId(val: unknown): string {
  if (val == null) return ''
  if (typeof val === 'object') {
    const id = (val as Record<string, unknown>).id ?? (val as Record<string, unknown>)._id
    return id != null ? String(id) : ''
  }
  return String(val)
}

function roundForDisplay(amount: number, currency: string): number {
  return applyRounding(amount, 'nearestUnit', currency)
}

function addPeriodStats(
  stats: RevenueStatsResult['stats'],
  date: Date,
  amount: number,
  bounds: {
    today: Date
    yesterday: Date
    thisWeek: Date
    lastWeek: Date
    thisMonth: Date
    lastMonth: Date
    thisYear: Date
    lastYear: Date
  },
) {
  if (date >= bounds.today) {
    stats.today.amount += amount
    stats.today.sales += 1
  } else if (date >= bounds.yesterday && date < bounds.today) {
    stats.yesterday.amount += amount
    stats.yesterday.sales += 1
  }

  if (date >= bounds.thisWeek) {
    stats.thisWeek.amount += amount
    stats.thisWeek.sales += 1
  } else if (date >= bounds.lastWeek && date < bounds.thisWeek) {
    stats.lastWeek.amount += amount
    stats.lastWeek.sales += 1
  }

  if (date >= bounds.thisMonth) {
    stats.thisMonth.amount += amount
    stats.thisMonth.sales += 1
  } else if (date >= bounds.lastMonth && date < bounds.thisMonth) {
    stats.lastMonth.amount += amount
    stats.lastMonth.sales += 1
  }

  if (date >= bounds.thisYear) {
    stats.thisYear.amount += amount
    stats.thisYear.sales += 1
  } else if (date >= bounds.lastYear && date < bounds.thisYear) {
    stats.lastYear.amount += amount
    stats.lastYear.sales += 1
  }
}

function addChartPoint(
  buckets: {
    dailyData: Record<string, ChartDataPoint>
    weeklyData: Record<string, ChartDataPoint>
    monthlyData: Record<string, ChartDataPoint>
  },
  date: Date,
  field: 'completed' | 'pending',
  amount: number,
) {
  const dayKey = format(date, 'yyyy-MM-dd')
  if (buckets.dailyData[dayKey]) buckets.dailyData[dayKey][field] += amount

  const weekKey = format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  if (buckets.weeklyData[weekKey]) buckets.weeklyData[weekKey][field] += amount

  const monthKey = format(startOfMonth(date), 'yyyy-MM')
  if (buckets.monthlyData[monthKey]) buckets.monthlyData[monthKey][field] += amount
}

/**
 * Resolves a single order's items (products, variants, custom payables, or booking service)
 * into `defaultCurrency` using fixed per-currency prices (`mode === 'manual'`).
 */
function resolveOrderDefaultCurrencyAmount(args: {
  orders: any[]
  tx: any
  defaultCurrency: string
  productsById: Map<string, any>
  variantsById: Map<string, any>
  servicesById: Map<string, any>
  customDocsByKey: Map<string, any>
}): number | null {
  const { orders, tx, defaultCurrency, productsById, variantsById, servicesById, customDocsByKey } =
    args

  let total = 0
  let resolvedAny = false

  for (const order of orders) {
    const items = Array.isArray(order?.items) ? order.items : []

    if (items.length > 0) {
      for (const item of items) {
        if (!item || typeof item !== 'object') continue
        const qty = Math.max(1, Number(item.quantity) || 1)

        const productId = extractRelId(item.product)
        const variantId = extractRelId(item.variant)
        const productDoc =
          (typeof item.product === 'object' && item.product !== null ? item.product : null) ??
          (productId ? productsById.get(productId) : null)
        const variantDoc =
          (typeof item.variant === 'object' && item.variant !== null ? item.variant : null) ??
          (variantId ? variantsById.get(variantId) : null)

        const customCol = typeof item.collection === 'string' ? item.collection : ''
        const customId = extractRelId(item.docId ?? item.id)
        const customDoc =
          !productDoc && !variantDoc && customCol && customId
            ? customDocsByKey.get(`${customCol}:${customId}`)
            : null

        const targetDoc = variantDoc ?? productDoc ?? customDoc
        if (!targetDoc) continue

        const resolved = resolveItemPrice(targetDoc, {
          baseCurrency: defaultCurrency,
          targetCurrency: defaultCurrency,
          conversionMode: 'manual',
          parentDoc: variantDoc ? productDoc : undefined,
          allowZero: false,
        })

        if (resolved.available) {
          total += resolved.amount * qty
          resolvedAny = true
        }
      }
    }

    const serviceId = extractRelId(order?.service)
    if (items.length === 0 && (order?.orderType === 'booking' || serviceId)) {
      const serviceDoc =
        (typeof order?.service === 'object' && order.service !== null ? order.service : null) ??
        (serviceId ? servicesById.get(serviceId) : null)

      if (serviceDoc) {
        const svcPricing = resolveServiceDefaultAmounts({ serviceDoc, defaultCurrency })
        if (svcPricing.available) {
          const isDeposit =
            tx?.metadata?.bookingPaymentMode === 'deposit' || svcPricing.isDeposit
          total += isDeposit ? svcPricing.depositAmount : svcPricing.fullPrice
          resolvedAny = true
        }
      }
    }
  }

  // Fallback for booking transactions that reference a service via metadata without a linked order
  if (!resolvedAny && tx?.metadata?.serviceId) {
    const svcId = String(tx.metadata.serviceId)
    const serviceDoc = servicesById.get(svcId)
    if (serviceDoc) {
      const svcPricing = resolveServiceDefaultAmounts({ serviceDoc, defaultCurrency })
      if (svcPricing.available) {
        const isDeposit =
          tx.metadata.bookingPaymentMode === 'deposit' || svcPricing.isDeposit
        total += isDeposit ? svcPricing.depositAmount : svcPricing.fullPrice
        resolvedAny = true
      }
    }
  }

  if (!resolvedAny) return null
  return roundForDisplay(total, defaultCurrency)
}

function resolveServiceDefaultAmounts(args: { serviceDoc: any; defaultCurrency: string }): {
  available: boolean
  fullPrice: number
  depositAmount: number
  balanceDue: number
  isDeposit: boolean
} {
  const { serviceDoc, defaultCurrency } = args
  const pricing = computeServiceBookingPricing({
    service: serviceDoc,
    activeCurrency: defaultCurrency,
    resolvePrice: (doc, opts) =>
      resolveItemPrice(doc, {
        baseCurrency: defaultCurrency,
        targetCurrency: opts?.targetCurrency || defaultCurrency,
        conversionMode: 'manual',
        isSmallestUnit: opts?.isSmallestUnit,
        allowZero: true,
      }),
  })

  return {
    available: pricing.currencyAvailable,
    fullPrice: pricing.fullPrice,
    depositAmount: pricing.depositAmount,
    balanceDue: pricing.balanceDue,
    isDeposit: pricing.isDeposit,
  }
}

function convertViaFxRate(
  amount: number,
  sourceCurrency: string,
  defaultCurrency: string,
  rates: Record<string, number> | null | undefined,
): number | null {
  if (!Number.isFinite(amount)) return null
  const rate = rates?.[sourceCurrency] ?? rates?.[sourceCurrency.toLowerCase()]
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    return null
  }
  return roundForDisplay(amount / rate, defaultCurrency)
}

/**
 * Computes multi-currency revenue dashboard metrics normalized into `defaultCurrency`
 * according to the store's `currencyConversionMode`:
 * - `'manual'`: looks up each order item's (or booking service's) price in `defaultCurrency`
 * - `'static_rates'` / `'live_api'`: converts foreign-currency amounts via `rates[currency]`
 */
export function calculateRevenueStats(input: CalculateRevenueStatsInput): RevenueStatsResult {
  const {
    transactions,
    subscriptions,
    reservations,
    orders = [],
    productsById = new Map(),
    variantsById = new Map(),
    servicesById = new Map(),
    customDocsByKey = new Map(),
    conversionMode,
    rates,
    now = new Date(),
  } = input

  const defaultCurrency = normalizeCurrency(input.defaultCurrency, 'USD')

  const bounds = {
    today: startOfToday(),
    yesterday: startOfYesterday(),
    thisWeek: startOfWeek(now, { weekStartsOn: 1 }),
    lastWeek: startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }),
    thisMonth: startOfMonth(now),
    lastMonth: startOfMonth(subMonths(now, 1)),
    thisYear: startOfYear(now),
    lastYear: startOfYear(subYears(now, 1)),
  }

  let totalCompleted = 0
  let totalPending = 0
  let totalRefunded = 0
  let totalSales = 0
  let totalActiveSubscriptions = 0
  let totalBookingsRevenue = 0
  let totalBookingsSales = 0
  let unconvertedCount = 0
  const unconvertedCurrenciesSet = new Set<string>()

  const createStatPeriod = (): StatPeriod => ({ amount: 0, sales: 0, newSubs: 0, stoppedSubs: 0 })
  const stats = {
    today: createStatPeriod(),
    yesterday: createStatPeriod(),
    thisWeek: createStatPeriod(),
    lastWeek: createStatPeriod(),
    thisMonth: createStatPeriod(),
    lastMonth: createStatPeriod(),
    thisYear: createStatPeriod(),
    lastYear: createStatPeriod(),
  }

  const dailyData: Record<string, ChartDataPoint> = {}
  const weeklyData: Record<string, ChartDataPoint> = {}
  const monthlyData: Record<string, ChartDataPoint> = {}

  for (let i = 13; i >= 0; i--) {
    const d = subDays(now, i)
    dailyData[format(d, 'yyyy-MM-dd')] = { name: format(d, 'MMM dd'), completed: 0, pending: 0 }
  }
  for (let i = 11; i >= 0; i--) {
    const d = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 })
    weeklyData[format(d, 'yyyy-MM-dd')] = { name: format(d, 'MMM dd'), completed: 0, pending: 0 }
  }
  for (let i = 11; i >= 0; i--) {
    const d = startOfMonth(subMonths(now, i))
    monthlyData[format(d, 'yyyy-MM')] = { name: format(d, 'MMM yy'), completed: 0, pending: 0 }
  }

  // Index orders by transaction ID and reservation ID, and transactions by ID/reference/gateway ID
  const ordersByTxId = new Map<string, any[]>()
  const orderById = new Map<string, any>()
  const orderByReservationId = new Map<string, any>()
  const txByRefKey = new Map<string, any>()

  for (const order of orders) {
    if (!order || typeof order !== 'object') continue
    if (order.id || order._id) {
      orderById.set(String(order.id ?? order._id), order)
    }
    const orderTxs = Array.isArray(order.transactions) ? order.transactions : []
    for (const relTx of orderTxs) {
      const txId = extractRelId(relTx)
      if (!txId) continue
      const list = ordersByTxId.get(txId) ?? []
      list.push(order)
      ordersByTxId.set(txId, list)
    }
    const resId = extractRelId(order.reservation)
    if (resId) {
      orderByReservationId.set(resId, order)
    }
  }

  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue
    const refKeys = [
      tx.id ?? tx._id,
      tx.reference,
      tx.stripePaymentIntentId,
      tx.paypalOrderId,
      tx.molliePaymentId,
    ]
    for (const key of refKeys) {
      if (key) txByRefKey.set(String(key), tx)
    }
  }

  const convertTransactionAmount = (tx: any): { amount: number; converted: boolean } => {
    const rawAmt = Number(tx?.amount) || 0
    const txCurrency = normalizeCurrency(tx?.currency, defaultCurrency)

    if (txCurrency === defaultCurrency) {
      return { amount: roundForDisplay(rawAmt, defaultCurrency), converted: true }
    }

    if (conversionMode === 'static_rates' || conversionMode === 'live_api') {
      const fxConverted = convertViaFxRate(rawAmt, txCurrency, defaultCurrency, rates)
      if (fxConverted === null) {
        unconvertedCount += 1
        unconvertedCurrenciesSet.add(txCurrency)
        return { amount: 0, converted: false }
      }
      return { amount: fxConverted, converted: true }
    }

    // conversionMode === 'manual' (Fixed Price Per Currency):
    // Resolve each item in the linked order(s) using its configured default-currency price.
    const txId = String(tx.id ?? tx._id ?? '')
    let linkedOrders = txId ? ordersByTxId.get(txId) || [] : []
    if (linkedOrders.length === 0 && tx?.metadata?.orderId) {
      const metaOrder = orderById.get(String(tx.metadata.orderId))
      if (metaOrder) linkedOrders = [metaOrder]
    }

    const resolvedDefault = resolveOrderDefaultCurrencyAmount({
      orders: linkedOrders,
      tx,
      defaultCurrency,
      productsById,
      variantsById,
      servicesById,
      customDocsByKey,
    })

    if (resolvedDefault === null) {
      unconvertedCount += 1
      unconvertedCurrenciesSet.add(txCurrency)
      return { amount: 0, converted: false }
    }

    let finalAmount = resolvedDefault
    if (tx.type === 'refund' && linkedOrders.length > 0) {
      const orderForeignMajor = linkedOrders.reduce((sum, ord) => {
        const ordCurr = normalizeCurrency(ord?.currency, txCurrency)
        const ordAmt = typeof ord?.amount === 'number' ? fromSmallestUnit(ord.amount, ordCurr) : 0
        return sum + ordAmt
      }, 0)
      if (orderForeignMajor > 0 && Math.abs(rawAmt) < orderForeignMajor) {
        finalAmount = roundForDisplay(
          resolvedDefault * (Math.abs(rawAmt) / orderForeignMajor),
          defaultCurrency,
        )
      }
    }

    return { amount: finalAmount, converted: true }
  }

  for (const tx of transactions) {
    const date = new Date(tx.processedAt || tx.createdAt || now)
    const { amount: amt, converted } = convertTransactionAmount(tx)
    if (!converted) continue

    if (tx.status === 'completed') {
      if (tx.type === 'refund') {
        totalRefunded += Math.abs(amt)
      } else {
        totalCompleted += amt
        totalSales += 1
        addPeriodStats(stats, date, amt, bounds)
      }
    } else if (tx.status === 'pending' && tx.type !== 'refund') {
      totalPending += amt
    }

    if (tx.type !== 'refund') {
      if (tx.status === 'completed') {
        addChartPoint({ dailyData, weeklyData, monthlyData }, date, 'completed', amt)
      } else if (tx.status === 'pending') {
        addChartPoint({ dailyData, weeklyData, monthlyData }, date, 'pending', amt)
      }
    }
  }

  // Integrate Bookings / Reservations Revenue
  for (const res of reservations) {
    const resId = extractRelId(res?.id ?? res?._id)
    const linkedTx = res?.transactionReference
      ? txByRefKey.get(String(res.transactionReference))
      : undefined
    const linkedOrder = resId ? orderByReservationId.get(resId) : undefined
    const isAlreadyInTx = Boolean(linkedTx || (linkedOrder?.transactions?.length ?? 0) > 0)

    const date = new Date(res.createdAt || res.startTime || now)
    const rawPaidAmt = Number(res.amountPaid) || 0
    const rawRemAmt = Number(res.remainingBalance) || 0
    const resCurrency = normalizeCurrency(
      linkedTx?.currency || linkedOrder?.currency,
      defaultCurrency,
    )

    const convertReservationAmt = (rawVal: number, field: 'paid' | 'remaining'): number | null => {
      if (rawVal <= 0) return 0
      if (resCurrency === defaultCurrency) return roundForDisplay(rawVal, defaultCurrency)

      if (conversionMode === 'static_rates' || conversionMode === 'live_api') {
        return convertViaFxRate(rawVal, resCurrency, defaultCurrency, rates)
      }

      const svcId = extractRelId(res?.service)
      const serviceDoc =
        (typeof res?.service === 'object' && res.service !== null ? res.service : null) ??
        (svcId ? servicesById.get(svcId) : null)
      if (!serviceDoc) return null

      const svcPricing = resolveServiceDefaultAmounts({ serviceDoc, defaultCurrency })
      if (!svcPricing.available) return null

      if (field === 'remaining') {
        return res.paymentStatus === 'deposit_paid' ? svcPricing.balanceDue : svcPricing.fullPrice
      }
      return res.paymentStatus === 'deposit_paid' ? svcPricing.depositAmount : svcPricing.fullPrice
    }

    if (res.paymentStatus === 'refunded') {
      if (!isAlreadyInTx && rawPaidAmt > 0) {
        const convertedPaid = convertReservationAmt(rawPaidAmt, 'paid')
        if (convertedPaid !== null) totalRefunded += convertedPaid
      }
    } else if (
      res.paymentStatus === 'fully_paid' ||
      res.paymentStatus === 'deposit_paid' ||
      rawPaidAmt > 0
    ) {
      if (rawPaidAmt > 0) {
        const convertedPaid = convertReservationAmt(rawPaidAmt, 'paid')
        if (convertedPaid !== null) {
          totalBookingsRevenue += convertedPaid
          totalBookingsSales += 1

          if (!isAlreadyInTx) {
            totalCompleted += convertedPaid
            totalSales += 1
            addPeriodStats(stats, date, convertedPaid, bounds)
            addChartPoint({ dailyData, weeklyData, monthlyData }, date, 'completed', convertedPaid)
          }
        }
      }
    }

    if (
      rawRemAmt > 0 &&
      res.status !== 'cancelled' &&
      res.paymentStatus !== 'fully_paid' &&
      res.paymentStatus !== 'refunded' &&
      (!isAlreadyInTx || res.paymentStatus === 'deposit_paid')
    ) {
      const convertedRem = convertReservationAmt(rawRemAmt, 'remaining')
      if (convertedRem !== null) {
        totalPending += convertedRem
        addChartPoint({ dailyData, weeklyData, monthlyData }, date, 'pending', convertedRem)
      }
    }
  }

  for (const sub of subscriptions) {
    if (sub.status === 'active') totalActiveSubscriptions += 1

    const createdDate = new Date(sub.createdAt)
    if (sub.status === 'active') {
      if (createdDate >= bounds.today) stats.today.newSubs += 1
      else if (createdDate >= bounds.yesterday && createdDate < bounds.today)
        stats.yesterday.newSubs += 1

      if (createdDate >= bounds.thisWeek) stats.thisWeek.newSubs += 1
      else if (createdDate >= bounds.lastWeek && createdDate < bounds.thisWeek)
        stats.lastWeek.newSubs += 1

      if (createdDate >= bounds.thisMonth) stats.thisMonth.newSubs += 1
      else if (createdDate >= bounds.lastMonth && createdDate < bounds.thisMonth)
        stats.lastMonth.newSubs += 1

      if (createdDate >= bounds.thisYear) stats.thisYear.newSubs += 1
      else if (createdDate >= bounds.lastYear && createdDate < bounds.thisYear)
        stats.lastYear.newSubs += 1
    }

    if (sub.canceledAt || ['canceled', 'past_due', 'unpaid'].includes(sub.status ?? '')) {
      const stoppedDate = new Date(sub.canceledAt || sub.updatedAt || sub.createdAt)
      if (stoppedDate >= bounds.today) stats.today.stoppedSubs += 1
      else if (stoppedDate >= bounds.yesterday && stoppedDate < bounds.today)
        stats.yesterday.stoppedSubs += 1

      if (stoppedDate >= bounds.thisWeek) stats.thisWeek.stoppedSubs += 1
      else if (stoppedDate >= bounds.lastWeek && stoppedDate < bounds.thisWeek)
        stats.lastWeek.stoppedSubs += 1

      if (stoppedDate >= bounds.thisMonth) stats.thisMonth.stoppedSubs += 1
      else if (stoppedDate >= bounds.lastMonth && stoppedDate < bounds.thisMonth)
        stats.lastMonth.stoppedSubs += 1

      if (stoppedDate >= bounds.thisYear) stats.thisYear.stoppedSubs += 1
      else if (stoppedDate >= bounds.lastYear && stoppedDate < bounds.thisYear)
        stats.lastYear.stoppedSubs += 1
    }
  }

  for (const period of Object.values(stats)) {
    period.amount = roundForDisplay(period.amount, defaultCurrency)
  }

  const finalizeChart = (buckets: Record<string, ChartDataPoint>) =>
    Object.values(buckets).map((pt) => ({
      name: pt.name,
      completed: roundForDisplay(pt.completed, defaultCurrency),
      pending: roundForDisplay(pt.pending, defaultCurrency),
    }))

  return {
    totalCompleted: roundForDisplay(totalCompleted, defaultCurrency),
    totalPending: roundForDisplay(totalPending, defaultCurrency),
    totalRefunded: roundForDisplay(totalRefunded, defaultCurrency),
    totalSales,
    totalActiveSubscriptions,
    totalBookingsRevenue: roundForDisplay(totalBookingsRevenue, defaultCurrency),
    totalBookingsSales,
    unconvertedCount,
    unconvertedCurrencies: Array.from(unconvertedCurrenciesSet),
    stats,
    dailyData: finalizeChart(dailyData),
    weeklyData: finalizeChart(weeklyData),
    monthlyData: finalizeChart(monthlyData),
  }
}
