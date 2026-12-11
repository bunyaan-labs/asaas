import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  generateTaxReport,
  formatTaxReportForExport,
  generateVATReturnBoxes,
  calculateTaxLiability,
  getReportDateRange,
  getUKVATQuarter,
} from './taxReporting'
import type { TaxReportData } from '../types'

// Mock payload
const createMockPayload = (orders: any[] = []) => ({
  find: vi.fn().mockResolvedValue({ docs: orders }),
  findGlobal: vi.fn().mockResolvedValue({
    taxEnabled: true,
    vatEnabled: true,
    businessTaxId: 'GB123456789',
    taxIdLabel: 'VAT Number',
    defaultTaxRate: 20,
    taxLabel: 'VAT',
    taxCalculationMode: 'exclusive',
    taxShipping: true,
    shippingTaxBehavior: 'default',
    enableRegionalTaxRates: false,
    enableTaxClasses: false,
    enableTaxExemptions: true,
    showTaxBreakdown: true,
    showTaxInclusiveLabel: true,
    roundPerLine: true,
    taxRoundingMode: 'half-up',
    taxRoundingPrecision: 2,
  }),
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
})

describe('taxReporting', () => {
  describe('generateTaxReport', () => {
    it('generates a report with no orders', async () => {
      const payload = createMockPayload([])

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: true,
      })

      expect(report.period.start).toBe('2024-01-01')
      expect(report.period.end).toBe('2024-03-31')
      expect(report.summary.totalSales).toBe(0)
      expect(report.summary.totalTaxCollected).toBe(0)
      expect(report.byTaxRate).toHaveLength(0)
      expect(report.byPeriod).toHaveLength(0)
      expect(report.businessInfo.taxId).toBe('GB123456789')
    })

    it('aggregates tax by rate from orders', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-02-15T10:00:00Z',
          total: 12000, // £120.00
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxEnabled: true,
            taxCalculationMode: 'exclusive',
            taxBreakdown: [
              {
                name: 'VAT (20%)',
                rate: 20,
                taxableAmount: 10000,
                taxAmount: 2000,
                isCompound: false,
              },
            ],
            totalTaxAmount: 2000,
          },
        },
        {
          id: 'order-2',
          createdAt: '2024-02-20T14:00:00Z',
          total: 6000, // £60.00
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxEnabled: true,
            taxCalculationMode: 'exclusive',
            taxBreakdown: [
              {
                name: 'VAT (20%)',
                rate: 20,
                taxableAmount: 5000,
                taxAmount: 1000,
                isCompound: false,
              },
            ],
            totalTaxAmount: 1000,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: true,
      })

      expect(report.summary.totalSales).toBe(18000)
      expect(report.summary.totalTaxableAmount).toBe(15000)
      expect(report.summary.totalTaxCollected).toBe(3000)
      expect(report.summary.currency).toBe('GBP')

      // Check rate aggregation
      expect(report.byTaxRate).toHaveLength(1)
      expect(report.byTaxRate[0].rateName).toBe('VAT (20%)')
      expect(report.byTaxRate[0].rate).toBe(20)
      expect(report.byTaxRate[0].taxCollected).toBe(3000)
      expect(report.byTaxRate[0].orderCount).toBe(2)
    })

    it('aggregates tax by period (monthly)', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-01-15T10:00:00Z',
          total: 12000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 10000, taxAmount: 2000 }],
            totalTaxAmount: 2000,
          },
        },
        {
          id: 'order-2',
          createdAt: '2024-02-20T14:00:00Z',
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
        {
          id: 'order-3',
          createdAt: '2024-02-25T16:00:00Z',
          total: 3000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 2500, taxAmount: 500 }],
            totalTaxAmount: 500,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: true,
      })

      expect(report.byPeriod).toHaveLength(2)

      const jan = report.byPeriod.find((p) => p.period === '2024-01')
      const feb = report.byPeriod.find((p) => p.period === '2024-02')

      expect(jan?.sales).toBe(12000)
      expect(jan?.taxCollected).toBe(2000)

      expect(feb?.sales).toBe(9000)
      expect(feb?.taxCollected).toBe(1500)
    })

    it('handles exempt orders correctly', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-02-15T10:00:00Z',
          total: 12000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxEnabled: true,
            customerExempt: true,
            exemptionReason: 'Registered charity',
            totalTaxAmount: 0,
          },
        },
        {
          id: 'order-2',
          createdAt: '2024-02-20T14:00:00Z',
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: true,
      })

      expect(report.summary.totalSales).toBe(18000)
      expect(report.summary.totalExemptSales).toBe(12000)
      expect(report.summary.totalTaxCollected).toBe(1000)
    })

    it('excludes exempt orders when includeExempt is false', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-02-15T10:00:00Z',
          total: 12000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            customerExempt: true,
            totalTaxAmount: 0,
          },
        },
        {
          id: 'order-2',
          createdAt: '2024-02-20T14:00:00Z',
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: false,
      })

      // Exempt sales still counted in totals
      expect(report.summary.totalSales).toBe(18000)
      expect(report.summary.totalExemptSales).toBe(12000)
      // But only non-exempt tax is aggregated
      expect(report.summary.totalTaxCollected).toBe(1000)
    })

    it('handles multiple tax rates', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-02-15T10:00:00Z',
          total: 15000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [
              { name: 'VAT (20%)', rate: 20, taxableAmount: 10000, taxAmount: 2000 },
              { name: 'VAT (5%)', rate: 5, taxableAmount: 2000, taxAmount: 100 },
            ],
            totalTaxAmount: 2100,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-03-31',
        groupBy: 'month',
        includeExempt: true,
      })

      expect(report.byTaxRate).toHaveLength(2)

      const standardRate = report.byTaxRate.find((r) => r.rate === 20)
      const reducedRate = report.byTaxRate.find((r) => r.rate === 5)

      expect(standardRate?.taxCollected).toBe(2000)
      expect(reducedRate?.taxCollected).toBe(100)
    })

    it('groups by week correctly', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-01-08T10:00:00Z', // Week 2
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
        {
          id: 'order-2',
          createdAt: '2024-01-15T14:00:00Z', // Week 3
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        groupBy: 'week',
        includeExempt: true,
      })

      expect(report.byPeriod).toHaveLength(2)
      expect(report.byPeriod[0].period).toMatch(/2024-W0[23]/)
    })

    it('groups by day correctly', async () => {
      const orders = [
        {
          id: 'order-1',
          createdAt: '2024-01-15T10:00:00Z',
          total: 6000,
          status: 'completed',
          currency: 'GBP',
          taxData: {
            taxBreakdown: [{ name: 'VAT', rate: 20, taxableAmount: 5000, taxAmount: 1000 }],
            totalTaxAmount: 1000,
          },
        },
      ]

      const payload = createMockPayload(orders)

      const report = await generateTaxReport(payload as any, {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        groupBy: 'day',
        includeExempt: true,
      })

      expect(report.byPeriod).toHaveLength(1)
      expect(report.byPeriod[0].period).toBe('2024-01-15')
    })
  })

  describe('formatTaxReportForExport', () => {
    const mockReport: TaxReportData = {
      period: { start: '2024-01-01', end: '2024-03-31' },
      summary: {
        totalSales: 50000,
        totalTaxableAmount: 40000,
        totalTaxCollected: 8000,
        totalExemptSales: 5000,
        currency: 'GBP',
      },
      byTaxRate: [
        {
          rateName: 'VAT (20%)',
          rate: 20,
          taxableAmount: 35000,
          taxCollected: 7000,
          orderCount: 10,
        },
        { rateName: 'VAT (5%)', rate: 5, taxableAmount: 5000, taxCollected: 250, orderCount: 2 },
      ],
      byPeriod: [
        { period: '2024-01', sales: 15000, taxableAmount: 12000, taxCollected: 2400 },
        { period: '2024-02', sales: 20000, taxableAmount: 16000, taxCollected: 3200 },
        { period: '2024-03', sales: 15000, taxableAmount: 12000, taxCollected: 2400 },
      ],
      businessInfo: { taxIdLabel: 'VAT Number', taxId: 'GB123456789' },
      generatedAt: '2024-04-01T10:00:00Z',
    }

    it('exports as JSON', () => {
      const json = formatTaxReportForExport(mockReport, 'json')
      const parsed = JSON.parse(json)

      expect(parsed.period.start).toBe('2024-01-01')
      expect(parsed.summary.totalTaxCollected).toBe(8000)
    })

    it('exports as CSV', () => {
      const csv = formatTaxReportForExport(mockReport, 'csv')

      expect(csv).toContain('TAX REPORT')
      expect(csv).toContain('Period: 2024-01-01 to 2024-03-31')
      expect(csv).toContain('VAT Number: GB123456789')
      expect(csv).toContain('Total Tax Collected,80.00')
      expect(csv).toContain('"VAT (20%)",20,350.00,70.00,10')
      expect(csv).toContain('2024-01,150.00,120.00,24.00')
    })
  })

  describe('generateVATReturnBoxes', () => {
    it('generates UK VAT return boxes', () => {
      const mockReport: TaxReportData = {
        period: { start: '2024-01-01', end: '2024-03-31' },
        summary: {
          totalSales: 50000,
          totalTaxableAmount: 40000,
          totalTaxCollected: 8000,
          totalExemptSales: 5000,
          currency: 'GBP',
        },
        byTaxRate: [],
        byPeriod: [],
        businessInfo: { taxIdLabel: 'VAT Number', taxId: 'GB123456789' },
        generatedAt: '2024-04-01T10:00:00Z',
      }

      const boxes = generateVATReturnBoxes(mockReport)

      expect(boxes).toHaveLength(9)
      expect(boxes[0].box).toBe(1)
      expect(boxes[0].amount).toBe(8000) // VAT due on sales
      expect(boxes[4].box).toBe(5)
      expect(boxes[4].amount).toBe(8000) // Net VAT payable
      expect(boxes[5].box).toBe(6)
      expect(boxes[5].amount).toBe(40000) // Total sales excl VAT
    })
  })

  describe('calculateTaxLiability', () => {
    it('calculates tax liability', () => {
      const mockReport: TaxReportData = {
        period: { start: '2024-01-01', end: '2024-03-31' },
        summary: {
          totalSales: 50000,
          totalTaxableAmount: 40000,
          totalTaxCollected: 8000,
          totalExemptSales: 5000,
          currency: 'GBP',
        },
        byTaxRate: [],
        byPeriod: [],
        businessInfo: {},
        generatedAt: '2024-04-01T10:00:00Z',
      }

      const liability = calculateTaxLiability(mockReport)

      expect(liability.taxCollected).toBe(8000)
      expect(liability.taxPaid).toBe(0) // No expense data
      expect(liability.netLiability).toBe(8000)
      expect(liability.currency).toBe('GBP')
    })
  })

  describe('getReportDateRange', () => {
    it('returns this month range', () => {
      const { startDate, endDate } = getReportDateRange('this-month')

      expect(startDate).toMatch(/^\d{4}-\d{2}-01$/)
      expect(endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)

      // Verify same month
      const start = new Date(startDate)
      const end = new Date(endDate)
      expect(start.getMonth()).toBe(end.getMonth())
      expect(start.getFullYear()).toBe(end.getFullYear())
    })

    it('returns last month range', () => {
      const { startDate, endDate } = getReportDateRange('last-month')

      expect(startDate).toMatch(/^\d{4}-\d{2}-01$/)

      const start = new Date(startDate)
      const end = new Date(endDate)

      // Start and end should be in the same month
      expect(start.getMonth()).toBe(end.getMonth())
      // Should start on day 1
      expect(start.getDate()).toBe(1)
    })

    it('returns this quarter range', () => {
      const { startDate, endDate } = getReportDateRange('this-quarter')

      const start = new Date(startDate)

      // Should start on day 1
      expect(start.getDate()).toBe(1)
      // Start and end dates should be valid
      expect(startDate).toMatch(/^\d{4}-\d{2}-01$/)
      expect(endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('returns this year range', () => {
      const { startDate, endDate } = getReportDateRange('this-year')

      const year = new Date().getFullYear()
      expect(startDate).toBe(`${year}-01-01`)
      expect(endDate).toBe(`${year}-12-31`)
    })

    it('returns last year range', () => {
      const { startDate, endDate } = getReportDateRange('last-year')

      const year = new Date().getFullYear() - 1
      expect(startDate).toBe(`${year}-01-01`)
      expect(endDate).toBe(`${year}-12-31`)
    })
  })

  describe('getUKVATQuarter', () => {
    it('returns Q1 dates (Jan-Mar)', () => {
      const { startDate, endDate } = getUKVATQuarter(2024, 1)

      expect(startDate).toBe('2024-01-01')
      expect(endDate).toBe('2024-03-31')
    })

    it('returns Q2 dates (Apr-Jun)', () => {
      const { startDate, endDate } = getUKVATQuarter(2024, 2)

      expect(startDate).toBe('2024-04-01')
      expect(endDate).toBe('2024-06-30')
    })

    it('returns Q3 dates (Jul-Sep)', () => {
      const { startDate, endDate } = getUKVATQuarter(2024, 3)

      expect(startDate).toBe('2024-07-01')
      expect(endDate).toBe('2024-09-30')
    })

    it('returns Q4 dates (Oct-Dec)', () => {
      const { startDate, endDate } = getUKVATQuarter(2024, 4)

      expect(startDate).toBe('2024-10-01')
      expect(endDate).toBe('2024-12-31')
    })
  })
})
