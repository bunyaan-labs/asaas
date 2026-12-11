/**
 * Tax Reporting Service
 *
 * Generates tax reports for VAT/GST/Sales Tax returns and compliance.
 * Queries order data and aggregates tax information by rate and period.
 *
 * @example
 * ```ts
 * import { generateTaxReport, formatTaxReportForExport } from '@bunyaan/asaas/tax'
 *
 * // Generate a quarterly VAT report
 * const report = await generateTaxReport(payload, {
 *   startDate: '2024-01-01',
 *   endDate: '2024-03-31',
 *   groupBy: 'month',
 *   includeExempt: true,
 * })
 *
 * // Export as CSV
 * const csv = formatTaxReportForExport(report, 'csv')
 * ```
 */

import type { Payload } from 'payload'
import type {
  TaxReportRequest,
  TaxReportData,
  TaxReportByRate,
  TaxReportByPeriod,
  TaxLineItem,
} from '../types'
import { getTaxSettings } from './getTaxSettings'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface TaxReportOptions extends TaxReportRequest {
  /** Collection to query orders from */
  ordersCollection?: string
  /** Field path to tax data on order documents */
  taxDataField?: string
  /** Field path to order total */
  totalField?: string
  /** Field path to order status */
  statusField?: string
  /** Statuses to include (default: ['completed', 'paid', 'processing']) */
  includeStatuses?: string[]
  /** Currency to filter by (optional) */
  currency?: string
  /** Site ID for multi-site setups */
  siteId?: string
}

export interface TaxReportOrderDoc {
  id: string
  createdAt: string
  total?: number
  taxData?: {
    taxEnabled?: boolean
    taxCalculationMode?: 'inclusive' | 'exclusive'
    taxBreakdown?: TaxLineItem[]
    totalTaxAmount?: number
    customerExempt?: boolean
    exemptionReason?: string
  }
  status?: string
  currency?: string
  site?: string | { id: string }
}

// ─────────────────────────────────────────────────────────────────────────────
// Date Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get period label for a date based on groupBy setting.
 */
function getPeriodLabel(date: Date, groupBy: TaxReportRequest['groupBy']): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  switch (groupBy) {
    case 'day':
      return `${year}-${month}-${day}`
    case 'week': {
      // ISO week number
      const tempDate = new Date(date.valueOf())
      const dayNum = (date.getDay() + 6) % 7
      tempDate.setDate(tempDate.getDate() - dayNum + 3)
      const firstThursday = tempDate.valueOf()
      tempDate.setMonth(0, 1)
      if (tempDate.getDay() !== 4) {
        tempDate.setMonth(0, 1 + ((4 - tempDate.getDay() + 7) % 7))
      }
      const weekNum = 1 + Math.ceil((firstThursday - tempDate.valueOf()) / 604800000)
      return `${year}-W${String(weekNum).padStart(2, '0')}`
    }
    case 'month':
    default:
      return `${year}-${month}`
  }
}

/**
 * Parse a date string to Date object.
 */
function parseDate(dateStr: string): Date {
  return new Date(dateStr)
}

/**
 * Check if a date is within range.
 */
function isDateInRange(date: Date, start: Date, end: Date): boolean {
  return date >= start && date <= end
}

// ─────────────────────────────────────────────────────────────────────────────
// Report Generation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate a tax report for a given period.
 *
 * @param payload - Payload instance
 * @param options - Report options
 * @returns Tax report data
 *
 * @example
 * ```ts
 * const report = await generateTaxReport(payload, {
 *   startDate: '2024-01-01',
 *   endDate: '2024-03-31',
 *   groupBy: 'month',
 *   includeExempt: true,
 * })
 *
 * console.log(report.summary.totalTaxCollected)
 * ```
 */
export async function generateTaxReport(
  payload: Payload,
  options: TaxReportOptions,
): Promise<TaxReportData> {
  const {
    startDate,
    endDate,
    groupBy = 'month',
    includeExempt = true,
    ordersCollection = 'orders',
    taxDataField = 'taxData',
    totalField = 'total',
    statusField = 'status',
    includeStatuses = ['completed', 'paid', 'processing'],
    currency,
    siteId,
  } = options

  const start = parseDate(startDate)
  const end = parseDate(endDate)
  // Set end to end of day
  end.setHours(23, 59, 59, 999)

  // Get tax settings for business info
  const taxSettings = await getTaxSettings(payload)

  // Build query
  const where: Record<string, unknown> = {
    createdAt: {
      greater_than_equal: start.toISOString(),
      less_than_equal: end.toISOString(),
    },
    [statusField]: {
      in: includeStatuses,
    },
  }

  if (currency) {
    where.currency = { equals: currency }
  }

  if (siteId) {
    where.site = { equals: siteId }
  }

  // Query orders
  let allOrders: TaxReportOrderDoc[] = []
  try {
    const result = await payload.find({
      collection: ordersCollection as 'orders',
      where: where as any,
      limit: 10000, // Reasonable limit for reports
      depth: 0,
      pagination: false,
    })
    allOrders = result.docs as unknown as TaxReportOrderDoc[]
  } catch (error) {
    // Collection might not exist or be accessible
    payload.logger.warn(`[TaxReporting] Could not query ${ordersCollection}: ${error}`)
  }

  // Initialize aggregators
  const byRateMap = new Map<string, TaxReportByRate>()
  const byPeriodMap = new Map<string, TaxReportByPeriod>()

  let totalSales = 0
  let totalTaxableAmount = 0
  let totalTaxCollected = 0
  let totalExemptSales = 0
  let reportCurrency = currency || 'GBP'

  // Process each order
  for (const order of allOrders) {
    const orderDate = new Date(order.createdAt)
    if (!isDateInRange(orderDate, start, end)) continue

    const orderTotal = order.total ?? 0
    const taxData = order[taxDataField as keyof TaxReportOrderDoc] as TaxReportOrderDoc['taxData']

    // Set currency from first order if not specified
    if (!currency && order.currency) {
      reportCurrency = order.currency
    }

    totalSales += orderTotal

    // Handle exempt orders
    if (taxData?.customerExempt) {
      totalExemptSales += orderTotal
      if (!includeExempt) continue
    }

    // Process tax breakdown
    if (taxData?.taxBreakdown && Array.isArray(taxData.taxBreakdown)) {
      for (const line of taxData.taxBreakdown) {
        const rateKey = `${line.name}-${line.rate}`
        const existing = byRateMap.get(rateKey) ?? {
          rateName: line.name,
          rate: line.rate,
          taxableAmount: 0,
          taxCollected: 0,
          orderCount: 0,
        }

        existing.taxableAmount += line.taxableAmount
        existing.taxCollected += line.taxAmount
        existing.orderCount += 1
        byRateMap.set(rateKey, existing)

        totalTaxableAmount += line.taxableAmount
        totalTaxCollected += line.taxAmount
      }
    } else if (taxData?.totalTaxAmount) {
      // Fallback: use total tax amount without breakdown
      const rateKey = 'default-tax'
      const existing = byRateMap.get(rateKey) ?? {
        rateName: 'Tax',
        rate: 0,
        taxableAmount: 0,
        taxCollected: 0,
        orderCount: 0,
      }

      existing.taxCollected += taxData.totalTaxAmount
      existing.orderCount += 1
      byRateMap.set(rateKey, existing)

      totalTaxCollected += taxData.totalTaxAmount
    }

    // Aggregate by period
    const periodLabel = getPeriodLabel(orderDate, groupBy)
    const periodData = byPeriodMap.get(periodLabel) ?? {
      period: periodLabel,
      sales: 0,
      taxableAmount: 0,
      taxCollected: 0,
    }

    periodData.sales += orderTotal
    if (taxData?.taxBreakdown) {
      for (const line of taxData.taxBreakdown) {
        periodData.taxableAmount += line.taxableAmount
        periodData.taxCollected += line.taxAmount
      }
    } else if (taxData?.totalTaxAmount) {
      periodData.taxCollected += taxData.totalTaxAmount
    }
    byPeriodMap.set(periodLabel, periodData)
  }

  // Sort and convert to arrays
  const byTaxRate = Array.from(byRateMap.values()).sort((a, b) => b.taxCollected - a.taxCollected)
  const byPeriod = Array.from(byPeriodMap.values()).sort((a, b) => a.period.localeCompare(b.period))

  return {
    period: {
      start: startDate,
      end: endDate,
    },
    summary: {
      totalSales,
      totalTaxableAmount,
      totalTaxCollected,
      totalExemptSales,
      currency: reportCurrency,
    },
    byTaxRate,
    byPeriod,
    businessInfo: {
      taxIdLabel: taxSettings.taxIdLabel ?? null,
      taxId: taxSettings.businessTaxId ?? null,
    },
    generatedAt: new Date().toISOString(),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Export Formatting
// ─────────────────────────────────────────────────────────────────────────────

export type TaxReportExportFormat = 'csv' | 'json'

/**
 * Format tax report for export.
 *
 * @param report - Tax report data
 * @param format - Export format (csv or json)
 * @returns Formatted string
 *
 * @example
 * ```ts
 * const report = await generateTaxReport(payload, options)
 * const csv = formatTaxReportForExport(report, 'csv')
 * ```
 */
export function formatTaxReportForExport(
  report: TaxReportData,
  format: TaxReportExportFormat,
): string {
  if (format === 'json') {
    return JSON.stringify(report, null, 2)
  }

  // CSV format
  const lines: string[] = []

  // Header
  lines.push('TAX REPORT')
  lines.push(`Period: ${report.period.start} to ${report.period.end}`)
  lines.push(`Generated: ${report.generatedAt}`)
  if (report.businessInfo.taxId) {
    lines.push(`${report.businessInfo.taxIdLabel || 'Tax ID'}: ${report.businessInfo.taxId}`)
  }
  lines.push('')

  // Summary
  lines.push('SUMMARY')
  lines.push(`Total Sales,${formatAmount(report.summary.totalSales, report.summary.currency)}`)
  lines.push(
    `Total Taxable Amount,${formatAmount(report.summary.totalTaxableAmount, report.summary.currency)}`,
  )
  lines.push(
    `Total Tax Collected,${formatAmount(report.summary.totalTaxCollected, report.summary.currency)}`,
  )
  lines.push(
    `Total Exempt Sales,${formatAmount(report.summary.totalExemptSales, report.summary.currency)}`,
  )
  lines.push('')

  // By Tax Rate
  lines.push('TAX BY RATE')
  lines.push('Rate Name,Rate %,Taxable Amount,Tax Collected,Order Count')
  for (const rate of report.byTaxRate) {
    lines.push(
      `"${rate.rateName}",${rate.rate},${formatAmount(rate.taxableAmount, report.summary.currency)},${formatAmount(rate.taxCollected, report.summary.currency)},${rate.orderCount}`,
    )
  }
  lines.push('')

  // By Period
  lines.push('TAX BY PERIOD')
  lines.push('Period,Sales,Taxable Amount,Tax Collected')
  for (const period of report.byPeriod) {
    lines.push(
      `${period.period},${formatAmount(period.sales, report.summary.currency)},${formatAmount(period.taxableAmount, report.summary.currency)},${formatAmount(period.taxCollected, report.summary.currency)}`,
    )
  }

  return lines.join('\n')
}

/**
 * Format amount for display (convert from smallest unit).
 */
function formatAmount(amount: number, currency: string): string {
  return (amount / 100).toFixed(2)
}

// ─────────────────────────────────────────────────────────────────────────────
// VAT Return Helpers
// ─────────────────────────────────────────────────────────────────────────────

export interface VATReturnBox {
  /** Box number on VAT return */
  box: number
  /** Description */
  description: string
  /** Amount in smallest currency unit */
  amount: number
}

/**
 * Generate UK MTD VAT return boxes from a tax report.
 * Note: This is a simplified version. Real VAT returns require more data.
 *
 * @param report - Tax report data
 * @returns VAT return boxes
 *
 * @example
 * ```ts
 * const report = await generateTaxReport(payload, options)
 * const vatBoxes = generateVATReturnBoxes(report)
 * // vatBoxes[0] = { box: 1, description: 'VAT due on sales', amount: 12345 }
 * ```
 */
export function generateVATReturnBoxes(report: TaxReportData): VATReturnBox[] {
  // UK VAT return has 9 boxes
  // This is a simplified mapping - real returns need more data sources

  return [
    {
      box: 1,
      description: 'VAT due on sales and other outputs',
      amount: report.summary.totalTaxCollected,
    },
    {
      box: 2,
      description: 'VAT due on acquisitions from other EU Member States',
      amount: 0, // Would need EU acquisition data
    },
    {
      box: 3,
      description: 'Total VAT due (sum of boxes 1 and 2)',
      amount: report.summary.totalTaxCollected,
    },
    {
      box: 4,
      description: 'VAT reclaimed on purchases and other inputs',
      amount: 0, // Would need purchase/expense data
    },
    {
      box: 5,
      description: 'Net VAT to be paid to HMRC or reclaimed (box 3 minus box 4)',
      amount: report.summary.totalTaxCollected,
    },
    {
      box: 6,
      description: 'Total value of sales and other outputs excluding VAT',
      amount: report.summary.totalTaxableAmount,
    },
    {
      box: 7,
      description: 'Total value of purchases and other inputs excluding VAT',
      amount: 0, // Would need purchase data
    },
    {
      box: 8,
      description: 'Total value of supplies of goods to EU Member States excluding VAT',
      amount: 0, // Would need EU sales data
    },
    {
      box: 9,
      description: 'Total value of acquisitions of goods from EU Member States excluding VAT',
      amount: 0, // Would need EU acquisition data
    },
  ]
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Liability Calculation
// ─────────────────────────────────────────────────────────────────────────────

export interface TaxLiabilitySummary {
  /** Total tax collected from customers */
  taxCollected: number
  /** Total tax paid on purchases (input VAT) - would need expense data */
  taxPaid: number
  /** Net tax liability (collected - paid) */
  netLiability: number
  /** Currency code */
  currency: string
  /** Period covered */
  period: { start: string; end: string }
}

/**
 * Calculate tax liability summary from a report.
 * Note: This only includes output tax. Input tax requires expense data.
 *
 * @param report - Tax report data
 * @returns Tax liability summary
 */
export function calculateTaxLiability(report: TaxReportData): TaxLiabilitySummary {
  return {
    taxCollected: report.summary.totalTaxCollected,
    taxPaid: 0, // Would need expense/purchase data
    netLiability: report.summary.totalTaxCollected,
    currency: report.summary.currency,
    period: report.period,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Date Range Presets
// ─────────────────────────────────────────────────────────────────────────────

export type TaxReportPeriodPreset =
  | 'this-month'
  | 'last-month'
  | 'this-quarter'
  | 'last-quarter'
  | 'this-year'
  | 'last-year'

/**
 * Get date range for a preset period.
 *
 * @param preset - Period preset
 * @returns Start and end dates
 *
 * @example
 * ```ts
 * const { startDate, endDate } = getReportDateRange('last-quarter')
 * const report = await generateTaxReport(payload, { startDate, endDate, groupBy: 'month' })
 * ```
 */
export function getReportDateRange(preset: TaxReportPeriodPreset): {
  startDate: string
  endDate: string
} {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const quarter = Math.floor(month / 3)

  // Format date as YYYY-MM-DD without timezone issues
  const formatLocalDate = (y: number, m: number, d: number): string => {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }

  // Get last day of a month
  const getLastDayOfMonth = (y: number, m: number): number => {
    return new Date(y, m + 1, 0).getDate()
  }

  switch (preset) {
    case 'this-month': {
      const lastDay = getLastDayOfMonth(year, month)
      return {
        startDate: formatLocalDate(year, month, 1),
        endDate: formatLocalDate(year, month, lastDay),
      }
    }

    case 'last-month': {
      const lastMonthYear = month === 0 ? year - 1 : year
      const lastMonth = month === 0 ? 11 : month - 1
      const lastDay = getLastDayOfMonth(lastMonthYear, lastMonth)
      return {
        startDate: formatLocalDate(lastMonthYear, lastMonth, 1),
        endDate: formatLocalDate(lastMonthYear, lastMonth, lastDay),
      }
    }

    case 'this-quarter': {
      const quarterStart = quarter * 3
      const quarterEnd = quarterStart + 2
      const lastDay = getLastDayOfMonth(year, quarterEnd)
      return {
        startDate: formatLocalDate(year, quarterStart, 1),
        endDate: formatLocalDate(year, quarterEnd, lastDay),
      }
    }

    case 'last-quarter': {
      const lastQ = quarter === 0 ? 3 : quarter - 1
      const qYear = quarter === 0 ? year - 1 : year
      const qStart = lastQ * 3
      const qEnd = qStart + 2
      const lastDay = getLastDayOfMonth(qYear, qEnd)
      return {
        startDate: formatLocalDate(qYear, qStart, 1),
        endDate: formatLocalDate(qYear, qEnd, lastDay),
      }
    }

    case 'this-year': {
      return {
        startDate: formatLocalDate(year, 0, 1),
        endDate: formatLocalDate(year, 11, 31),
      }
    }

    case 'last-year': {
      return {
        startDate: formatLocalDate(year - 1, 0, 1),
        endDate: formatLocalDate(year - 1, 11, 31),
      }
    }

    default: {
      const lastDay = getLastDayOfMonth(year, month)
      return {
        startDate: formatLocalDate(year, month, 1),
        endDate: formatLocalDate(year, month, lastDay),
      }
    }
  }
}

/**
 * Get UK VAT quarter dates (Jan-Mar, Apr-Jun, Jul-Sep, Oct-Dec).
 *
 * @param year - Year
 * @param quarter - Quarter (1-4)
 * @returns Start and end dates
 */
export function getUKVATQuarter(
  year: number,
  quarter: 1 | 2 | 3 | 4,
): { startDate: string; endDate: string } {
  // Map quarter to start month (0-indexed)
  const startMonths: Record<1 | 2 | 3 | 4, number> = {
    1: 0, // January
    2: 3, // April
    3: 6, // July
    4: 9, // October
  }

  const startMonth = startMonths[quarter]

  // Format date as YYYY-MM-DD without timezone issues
  const formatLocalDate = (y: number, m: number, d: number): string => {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }

  // Get last day of the quarter's last month (startMonth + 2)
  const endMonth = startMonth + 2
  const lastDay = new Date(year, endMonth + 1, 0).getDate()

  return {
    startDate: formatLocalDate(year, startMonth, 1),
    endDate: formatLocalDate(year, endMonth, lastDay),
  }
}
