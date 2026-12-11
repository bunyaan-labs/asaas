/**
 * Tax Calculation Engine Tests
 *
 * Tests for core tax calculation logic including:
 * - Rounding modes
 * - Tax rate resolution
 * - Line item calculation (multi-tax)
 * - Shipping tax (multi-tax)
 * - Exemptions
 */

import { describe, it, expect } from 'vitest'
import {
  roundTax,
  resolveTaxRateForTax,
  calculateLineItemTax,
  calculateShippingTax,
  checkTaxExemption,
  checkTaxExemptionForTax,
  calculatePriceWithTax,
  calculatePriceWithoutTax,
  extractTaxFromPrice,
  formatTaxAmount,
  getTotalTaxRateForItem,
} from './calculateTax'
import type {
  TaxSettings,
  TaxConfig,
  TaxableItem,
  TaxCalculationContext,
  TaxAddress,
} from '../types'
import { DEFAULT_TAX_SETTINGS } from '../globals/taxSettingsDefaults'

// ─────────────────────────────────────────────────────────────────────────────
// Test Fixtures
// ─────────────────────────────────────────────────────────────────────────────

const createDefaultTaxConfig = (overrides?: Partial<TaxConfig>): TaxConfig => ({
  id: 'vat',
  name: 'VAT',
  slug: 'vat',
  enabled: true,
  calculationMode: 'inclusive',
  rate: 20,
  applyToPhysicalProducts: true,
  applyToDigitalProducts: true,
  applyToServices: true,
  applyToShipping: true,
  shippingTaxBehavior: 'tax_rate',
  customShippingRate: null,
  enableRegionalRates: false,
  regionalRates: [],
  enableTaxClasses: false,
  taxClasses: [],
  enableExemptions: false,
  exemptionRoles: [],
  ...overrides,
})

const createTestSettings = (overrides?: Partial<TaxSettings>): TaxSettings => ({
  ...DEFAULT_TAX_SETTINGS,
  taxEnabled: true,
  taxes: [createDefaultTaxConfig()],
  ...overrides,
})

const createTestItem = (overrides?: Partial<TaxableItem>): TaxableItem => ({
  id: 'test-item-1',
  name: 'Test Product',
  quantity: 1,
  unitPrice: 1000, // £10.00 in pence
  totalPrice: 1000,
  productType: 'physical',
  ...overrides,
})

const createTestContext = (overrides?: Partial<TaxCalculationContext>): TaxCalculationContext => ({
  items: [createTestItem()],
  currency: 'GBP',
  settings: createTestSettings(),
  payload: {} as any,
  ...overrides,
})

// ─────────────────────────────────────────────────────────────────────────────
// Rounding Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('roundTax', () => {
  describe('half-up rounding (standard)', () => {
    it('rounds 0.5 up', () => {
      expect(roundTax(0.5, 0, 'half-up')).toBe(1)
    })

    it('rounds 0.4 down', () => {
      expect(roundTax(0.4, 0, 'half-up')).toBe(0)
    })

    it('rounds to specified precision', () => {
      expect(roundTax(1.234, 2, 'half-up')).toBe(1.23)
      expect(roundTax(1.235, 2, 'half-up')).toBe(1.24)
      expect(roundTax(1.2345, 3, 'half-up')).toBe(1.235)
    })
  })

  describe('up rounding (ceiling)', () => {
    it('always rounds up', () => {
      expect(roundTax(0.1, 0, 'up')).toBe(1)
      expect(roundTax(0.9, 0, 'up')).toBe(1)
      expect(roundTax(1.001, 2, 'up')).toBe(1.01)
    })
  })

  describe('down rounding (floor)', () => {
    it('always rounds down', () => {
      expect(roundTax(0.9, 0, 'down')).toBe(0)
      expect(roundTax(1.99, 0, 'down')).toBe(1)
      expect(roundTax(1.999, 2, 'down')).toBe(1.99)
    })
  })

  describe('half-even rounding (bankers)', () => {
    it('rounds to nearest even when exactly half', () => {
      expect(roundTax(0.5, 0, 'half-even')).toBe(0) // rounds to 0 (even)
      expect(roundTax(1.5, 0, 'half-even')).toBe(2) // rounds to 2 (even)
      expect(roundTax(2.5, 0, 'half-even')).toBe(2) // rounds to 2 (even)
      expect(roundTax(3.5, 0, 'half-even')).toBe(4) // rounds to 4 (even)
    })

    it('rounds normally when not exactly half', () => {
      expect(roundTax(0.4, 0, 'half-even')).toBe(0)
      expect(roundTax(0.6, 0, 'half-even')).toBe(1)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Tax Rate Resolution Tests (per-tax)
// ─────────────────────────────────────────────────────────────────────────────

describe('resolveTaxRateForTax', () => {
  it('returns null for exempt items', () => {
    const tax = createDefaultTaxConfig()
    const item = createTestItem({ taxExempt: true })

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toBeNull()
  })

  it('returns default rate when no special rules', () => {
    const tax = createDefaultTaxConfig({ rate: 20 })
    const item = createTestItem()

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toEqual({
      rate: 20,
      name: 'VAT',
      compound: false,
    })
  })

  it('returns null when tax does not apply to product type', () => {
    const tax = createDefaultTaxConfig({ applyToPhysicalProducts: false })
    const item = createTestItem({ productType: 'physical' })

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toBeNull()
  })

  it('returns null when tax does not apply to digital products', () => {
    const tax = createDefaultTaxConfig({ applyToDigitalProducts: false })
    const item = createTestItem({ productType: 'digital' })

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toBeNull()
  })

  it('returns null when tax does not apply to services', () => {
    const tax = createDefaultTaxConfig({ applyToServices: false })
    const item = createTestItem({ productType: 'service' })

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toBeNull()
  })

  it('uses tax class rate when enabled', () => {
    const tax = createDefaultTaxConfig({
      enableTaxClasses: true,
      taxClasses: [
        { slug: 'reduced', name: 'Reduced Rate', rate: 5 },
        { slug: 'standard', name: 'Standard Rate', rate: 20, isDefault: true },
      ],
    })
    const item = createTestItem({ taxClass: 'reduced' })

    const result = resolveTaxRateForTax(item, null, tax)

    expect(result).toEqual({
      rate: 5,
      name: 'VAT - Reduced Rate',
      compound: false,
    })
  })

  describe('regional tax rates', () => {
    it('matches by country', () => {
      const tax = createDefaultTaxConfig({
        enableRegionalRates: true,
        regionalRates: [
          {
            name: 'UK Standard',
            rate: 20,
            country: 'GB',
            priority: 1,
            compound: false,
            isDefault: false,
          },
          {
            name: 'US Sales Tax',
            rate: 8,
            country: 'US',
            priority: 1,
            compound: false,
            isDefault: false,
          },
        ],
      })
      const item = createTestItem()
      const address: TaxAddress = { country: 'US' }

      const result = resolveTaxRateForTax(item, address, tax)

      expect(result?.rate).toBe(8)
      expect(result?.name).toBe('US Sales Tax')
    })

    it('matches by country and region', () => {
      const tax = createDefaultTaxConfig({
        enableRegionalRates: true,
        regionalRates: [
          {
            name: 'California',
            rate: 7.25,
            country: 'US',
            region: 'CA',
            priority: 2,
            compound: false,
            isDefault: false,
          },
          {
            name: 'US Default',
            rate: 5,
            country: 'US',
            priority: 1,
            compound: false,
            isDefault: false,
          },
        ],
      })
      const item = createTestItem()
      const address: TaxAddress = { country: 'US', state: 'CA' }

      const result = resolveTaxRateForTax(item, address, tax)

      expect(result?.rate).toBe(7.25)
      expect(result?.name).toBe('California')
    })

    it('falls back to default rate when no match', () => {
      const tax = createDefaultTaxConfig({
        enableRegionalRates: true,
        regionalRates: [
          {
            name: 'UK Standard',
            rate: 20,
            country: 'GB',
            priority: 1,
            compound: false,
            isDefault: true,
          },
        ],
      })
      const item = createTestItem()
      const address: TaxAddress = { country: 'FR' } // France - not in rates

      const result = resolveTaxRateForTax(item, address, tax)

      // Falls back to default rate (which is marked isDefault)
      expect(result?.rate).toBe(20)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Line Item Tax Calculation Tests (Multi-Tax)
// ─────────────────────────────────────────────────────────────────────────────

describe('calculateLineItemTax', () => {
  it('calculates exclusive tax correctly', () => {
    const context = createTestContext({
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            calculationMode: 'exclusive',
            rate: 20,
          }),
        ],
      }),
    })
    const item = createTestItem({ totalPrice: 1000 }) // £10.00

    const result = calculateLineItemTax(item, context)

    expect(result.length).toBe(1)
    expect(result[0].rate).toBe(20)
    expect(result[0].taxableAmount).toBe(1000) // £10.00
    expect(result[0].taxAmount).toBe(200) // £2.00 (20% of £10)
    expect(result[0].taxSlug).toBe('vat')
  })

  it('calculates inclusive tax correctly', () => {
    const context = createTestContext({
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            calculationMode: 'inclusive',
            rate: 20,
          }),
        ],
      }),
    })
    const item = createTestItem({ totalPrice: 1200 }) // £12.00 inc VAT

    const result = calculateLineItemTax(item, context)

    expect(result.length).toBe(1)
    expect(result[0].rate).toBe(20)
    // £12 / 1.2 = £10 taxable, £2 tax
    expect(result[0].taxableAmount).toBe(1000)
    expect(result[0].taxAmount).toBe(200)
  })

  it('applies per-line rounding', () => {
    const context = createTestContext({
      settings: createTestSettings({
        roundPerLine: true,
        taxRoundingMode: 'half-up',
        taxRoundingPrecision: 0,
        taxes: [
          createDefaultTaxConfig({
            calculationMode: 'exclusive',
            rate: 20,
          }),
        ],
      }),
    })
    // £9.99 at 20% = £1.998 tax
    const item = createTestItem({ totalPrice: 999 })

    const result = calculateLineItemTax(item, context)

    // Should round £1.998 to £2.00
    expect(result[0].taxAmount).toBe(200)
  })

  it('returns empty array for zero-rate items', () => {
    const context = createTestContext({
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            enableTaxClasses: true,
            taxClasses: [{ slug: 'zero', name: 'Zero Rate', rate: 0 }],
          }),
        ],
      }),
    })
    const item = createTestItem({ taxClass: 'zero' })

    const result = calculateLineItemTax(item, context)

    expect(result.length).toBe(0)
  })

  it('calculates multiple taxes for single item', () => {
    const context = createTestContext({
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            id: 'vat',
            name: 'VAT',
            slug: 'vat',
            calculationMode: 'exclusive',
            rate: 20,
          }),
          createDefaultTaxConfig({
            id: 'eco-tax',
            name: 'Eco Tax',
            slug: 'eco-tax',
            calculationMode: 'exclusive',
            rate: 2,
          }),
        ],
      }),
    })
    const item = createTestItem({ totalPrice: 1000 }) // £10.00

    const result = calculateLineItemTax(item, context)

    expect(result.length).toBe(2)
    expect(result[0].rate).toBe(20)
    expect(result[0].taxAmount).toBe(200) // 20% of £10
    expect(result[0].taxSlug).toBe('vat')
    expect(result[1].rate).toBe(2)
    expect(result[1].taxAmount).toBe(20) // 2% of £10
    expect(result[1].taxSlug).toBe('eco-tax')
  })

  it('skips disabled taxes', () => {
    const context = createTestContext({
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            enabled: true,
            rate: 20,
          }),
          createDefaultTaxConfig({
            id: 'disabled',
            slug: 'disabled',
            enabled: false,
            rate: 5,
          }),
        ],
      }),
    })
    const item = createTestItem({ totalPrice: 1000 })

    const result = calculateLineItemTax(item, context)

    expect(result.length).toBe(1)
    expect(result[0].rate).toBe(20)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Shipping Tax Tests (Multi-Tax)
// ─────────────────────────────────────────────────────────────────────────────

describe('calculateShippingTax', () => {
  it('returns empty array when no taxes apply to shipping', () => {
    const context = createTestContext({
      shippingCost: 500,
      settings: createTestSettings({
        taxes: [createDefaultTaxConfig({ applyToShipping: false })],
      }),
    })

    const result = calculateShippingTax(context, [])

    expect(result.length).toBe(0)
  })

  it('uses tax rate for shipping', () => {
    const context = createTestContext({
      shippingCost: 500, // £5.00
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            applyToShipping: true,
            shippingTaxBehavior: 'tax_rate',
            rate: 20,
            calculationMode: 'exclusive',
          }),
        ],
      }),
    })

    const result = calculateShippingTax(context, [])

    expect(result.length).toBe(1)
    expect(result[0].rate).toBe(20)
    expect(result[0].taxAmount).toBe(100) // £1.00 (20% of £5)
    expect(result[0].isShipping).toBe(true)
  })

  it('uses custom shipping rate', () => {
    const context = createTestContext({
      shippingCost: 500,
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            applyToShipping: true,
            shippingTaxBehavior: 'custom',
            customShippingRate: 10,
            calculationMode: 'exclusive',
          }),
        ],
      }),
    })

    const result = calculateShippingTax(context, [])

    expect(result[0].rate).toBe(10)
    expect(result[0].taxAmount).toBe(50) // £0.50 (10% of £5)
  })

  it('uses highest product rate for specific tax', () => {
    const context = createTestContext({
      shippingCost: 500,
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            applyToShipping: true,
            shippingTaxBehavior: 'highest_product_rate',
            calculationMode: 'exclusive',
          }),
        ],
      }),
    })

    const itemTaxLines = [
      {
        name: 'VAT (5%)',
        rate: 5,
        taxableAmount: 1000,
        taxAmount: 50,
        isCompound: false,
        taxSlug: 'vat',
      },
      {
        name: 'VAT (20%)',
        rate: 20,
        taxableAmount: 2000,
        taxAmount: 400,
        isCompound: false,
        taxSlug: 'vat',
      },
      {
        name: 'VAT (10%)',
        rate: 10,
        taxableAmount: 500,
        taxAmount: 50,
        isCompound: false,
        taxSlug: 'vat',
      },
    ]

    const result = calculateShippingTax(context, itemTaxLines)

    expect(result[0].rate).toBe(20) // Uses highest rate
    expect(result[0].taxAmount).toBe(100) // 20% of £5
  })

  it('calculates shipping tax for multiple taxes', () => {
    const context = createTestContext({
      shippingCost: 500,
      settings: createTestSettings({
        taxes: [
          createDefaultTaxConfig({
            id: 'vat',
            slug: 'vat',
            applyToShipping: true,
            rate: 20,
            calculationMode: 'exclusive',
          }),
          createDefaultTaxConfig({
            id: 'eco',
            slug: 'eco',
            applyToShipping: true,
            rate: 2,
            calculationMode: 'exclusive',
          }),
        ],
      }),
    })

    const result = calculateShippingTax(context, [])

    expect(result.length).toBe(2)
    expect(result[0].taxAmount).toBe(100) // 20% of £5
    expect(result[1].taxAmount).toBe(10) // 2% of £5
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Tax Exemption Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('checkTaxExemption', () => {
  it('returns exempt when tax disabled', () => {
    const context = createTestContext({
      settings: createTestSettings({ taxEnabled: false }),
    })

    const result = checkTaxExemption(context)

    expect(result.exempt).toBe(true)
    expect(result.reason).toBe('Tax is disabled')
  })

  it('returns exempt for globally exempt customer', () => {
    const context = createTestContext({
      customer: {
        id: 'cust-1',
        taxExempt: true,
        taxExemptionNumber: 'GB123456789',
      },
    })

    const result = checkTaxExemption(context)

    expect(result.exempt).toBe(true)
    expect(result.reason).toContain('GB123456789')
  })

  it('returns not exempt for regular customer', () => {
    const context = createTestContext({
      customer: {
        id: 'cust-1',
        roles: ['customer'],
      },
    })

    const result = checkTaxExemption(context)

    expect(result.exempt).toBe(false)
  })
})

describe('checkTaxExemptionForTax', () => {
  it('returns not exempt when exemptions disabled for tax', () => {
    const tax = createDefaultTaxConfig({ enableExemptions: false })

    const result = checkTaxExemptionForTax({ id: 'cust-1', taxExempt: true }, tax)

    expect(result.exempt).toBe(false)
  })

  it('recognizes exempt customer for specific tax', () => {
    const tax = createDefaultTaxConfig({
      enableExemptions: true,
      exemptionRoles: ['wholesale'],
    })

    const result = checkTaxExemptionForTax(
      { id: 'cust-1', taxExempt: true, taxExemptionNumber: 'GB123' },
      tax,
    )

    expect(result.exempt).toBe(true)
    expect(result.reason).toContain('GB123')
  })

  it('recognizes exempt role for specific tax', () => {
    const tax = createDefaultTaxConfig({
      enableExemptions: true,
      exemptionRoles: ['wholesale', 'charity'],
    })

    const result = checkTaxExemptionForTax({ id: 'cust-1', roles: ['customer', 'wholesale'] }, tax)

    expect(result.exempt).toBe(true)
    expect(result.reason).toContain('wholesale')
  })

  it('returns not exempt for non-exempt role', () => {
    const tax = createDefaultTaxConfig({
      enableExemptions: true,
      exemptionRoles: ['wholesale'],
    })

    const result = checkTaxExemptionForTax({ id: 'cust-1', roles: ['customer'] }, tax)

    expect(result.exempt).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Total Tax Rate Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('getTotalTaxRateForItem', () => {
  it('returns 0 when tax disabled', () => {
    const settings = createTestSettings({ taxEnabled: false })
    const item = createTestItem()

    const result = getTotalTaxRateForItem(item, null, settings)

    expect(result).toBe(0)
  })

  it('returns single tax rate', () => {
    const settings = createTestSettings({
      taxes: [createDefaultTaxConfig({ rate: 20 })],
    })
    const item = createTestItem()

    const result = getTotalTaxRateForItem(item, null, settings)

    expect(result).toBe(20)
  })

  it('sums multiple tax rates', () => {
    const settings = createTestSettings({
      taxes: [
        createDefaultTaxConfig({ slug: 'vat', rate: 20 }),
        createDefaultTaxConfig({ slug: 'eco', rate: 2 }),
        createDefaultTaxConfig({ slug: 'local', rate: 1 }),
      ],
    })
    const item = createTestItem()

    const result = getTotalTaxRateForItem(item, null, settings)

    expect(result).toBe(23) // 20 + 2 + 1
  })

  it('excludes taxes that do not apply to item type', () => {
    const settings = createTestSettings({
      taxes: [
        createDefaultTaxConfig({ slug: 'vat', rate: 20 }),
        createDefaultTaxConfig({ slug: 'digital-only', rate: 5, applyToPhysicalProducts: false }),
      ],
    })
    const item = createTestItem({ productType: 'physical' })

    const result = getTotalTaxRateForItem(item, null, settings)

    expect(result).toBe(20) // Only VAT applies
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Price Utility Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('price utilities', () => {
  describe('calculatePriceWithTax', () => {
    it('adds tax to price', () => {
      expect(calculatePriceWithTax(1000, 20)).toBe(1200) // £10 + 20% = £12
      expect(calculatePriceWithTax(1000, 5)).toBe(1050) // £10 + 5% = £10.50
      expect(calculatePriceWithTax(999, 20)).toBe(1199) // £9.99 + 20% = £11.99 (rounded)
    })
  })

  describe('calculatePriceWithoutTax', () => {
    it('removes tax from price', () => {
      expect(calculatePriceWithoutTax(1200, 20)).toBe(1000) // £12 / 1.2 = £10
      expect(calculatePriceWithoutTax(1050, 5)).toBe(1000) // £10.50 / 1.05 = £10
    })
  })

  describe('extractTaxFromPrice', () => {
    it('extracts tax amount', () => {
      expect(extractTaxFromPrice(1200, 20)).toBe(200) // £12 - £10 = £2
      expect(extractTaxFromPrice(1050, 5)).toBe(50) // £10.50 - £10 = £0.50
    })
  })

  describe('formatTaxAmount', () => {
    it('formats GBP correctly', () => {
      const formatted = formatTaxAmount(1234, 'GBP', 'en-GB')
      expect(formatted).toMatch(/£12\.34/)
    })

    it('formats USD correctly', () => {
      const formatted = formatTaxAmount(1234, 'USD', 'en-US')
      expect(formatted).toMatch(/\$12\.34/)
    })
  })
})
