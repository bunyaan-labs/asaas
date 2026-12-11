import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@payloadcms/ui', () => ({
  NumberField: ({ field, readOnly }: any) => (
    <input
      data-testid="number-field"
      readOnly={Boolean(readOnly)}
      aria-label={field?.admin?.description || ''}
    />
  ),
  useConfig: () => ({ config: { routes: { api: '/api' } } }),
  useDocumentInfo: () => ({ id: undefined }),
  useField: () => ({ value: -1, setValue: () => {} }),
  useForm: () => undefined,
  useFormFields: () => false,
}))

import { ServicePricingCell } from '../../reservations/admin/ServicePricingCell'
import {
  EmptyPriceSummaryField,
  ProductInventoryField,
  ProductPriceSummaryField,
  primeProductPriceCellCache,
  ProductPriceCell,
  resetProductPriceCellCache,
  resolveAdminProductPriceDisplay,
} from './ProductPriceCell'

describe('Phase 4 Admin Price Cells — ProductPriceCell & ServicePricingCell', () => {
  afterEach(() => {
    resetProductPriceCellCache()
  })

  describe('ProductPriceCell (smallest-unit catalog items)', () => {
    it('formats 2999 pence in GBP as £29.99 (never £2,999.00)', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            priceInGBP: 2999,
            priceInGBPEnabled: true,
          }}
        />,
      )

      expect(html).toContain('£29.99')
      expect(html).not.toContain('2999')
      expect(html).not.toContain('2,999')
    })

    it('renders strikethrough compare-at price and discount percentage badge', () => {
      const html = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="GBP"
          rowData={{
            priceInGBP: 2999,
            compareAtPriceInGBP: 3999,
            priceInGBPEnabled: true,
          }}
        />,
      )

      expect(html).toContain('£29.99')
      expect(html).toContain('£39.99')
      expect(html).toContain('-25%')
    })

    it('handles 0-decimal (JPY), 3-decimal (KWD, JOD), and suffix (SAR) currencies accurately', () => {
      const jpyHtml = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="JPY"
          rowData={{ priceInJPY: 1200, priceInJPYEnabled: true }}
        />,
      )
      expect(jpyHtml).toContain('¥1200')
      expect(jpyHtml).not.toContain('¥12.00')

      const kwdHtml = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="KWD"
          rowData={{ priceInKWD: 12345, priceInKWDEnabled: true }}
        />,
      )
      expect(kwdHtml).toContain('12.345 د.ك')
      expect(kwdHtml).not.toContain('123.45')

      const jodHtml = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="JOD"
          rowData={{ priceInJOD: 15500, priceInJODEnabled: true }}
        />,
      )
      expect(jodHtml).toContain('15.500 د.أ')

      const sarHtml = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="SAR"
          rowData={{ priceInSAR: 14950, priceInSAREnabled: true }}
        />,
      )
      expect(sarHtml).toContain('149.50 ر.س')
    })

    it('respects priceIn<CUR>Enabled === false and never displays a disabled price', () => {
      const display = resolveAdminProductPriceDisplay(
        {
          priceInGBP: 2999,
          priceInGBPEnabled: false,
        },
        'GBP',
      )
      expect(display.status).toBe('empty')

      const html = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="GBP"
          rowData={{
            priceInGBP: 2999,
            priceInGBPEnabled: false,
          }}
        />,
      )
      expect(html).toContain('—')
      expect(html).not.toContain('£29.99')
    })

    it('returns empty without displaying foreign-currency prices when active store currency is unpriced', () => {
      const display = resolveAdminProductPriceDisplay(
        {
          priceInGBP: null,
          priceInGBPEnabled: false,
          priceInUSD: 3900,
          priceInUSDEnabled: true,
        },
        'GBP',
      )

      expect(display).toEqual({
        status: 'empty',
        currency: 'GBP',
      })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="GBP"
          rowData={{
            priceInGBP: null,
            priceInGBPEnabled: false,
            priceInUSD: 3900,
            priceInUSDEnabled: true,
          }}
        />,
      )
      expect(html).toContain('—')
      expect(html).not.toContain('USD')
      expect(html).not.toContain('$39.00')
      expect(html).not.toContain('£39.00')
    })

    it('honors rowData.currency for single-currency collections (§8.3)', () => {
      const html = renderToStaticMarkup(
        <ProductPriceCell
          defaultCurrency="USD"
          rowData={{
            price: 4500,
            currency: 'eur',
          }}
        />,
      )
      expect(html).toContain('€45.00')
    })

    it('prioritizes storeDefaultCurrency even when rowData.currency is USD on multi-currency items', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            currency: 'USD',
            priceInUSD: 12000,
            priceInUSDEnabled: true,
            priceInGBP: 9500,
            priceInGBPEnabled: true,
          }}
        />,
      )
      expect(html).toContain('£95.00')
      expect(html).not.toContain('$120.00')
    })

    it('converts foreign price to storeDefaultCurrency in static_rates automated mode', () => {
      primeProductPriceCellCache({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'static_rates',
        rates: { USD: 1.3 },
      })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            currency: 'USD',
            priceInUSD: 13000, // $130.00 USD -> 130 / 1.3 = £100.00 GBP
            priceInUSDEnabled: true,
            priceInGBPEnabled: false,
          }}
        />,
      )
      expect(html).toContain('£100.00')
      expect(html).not.toContain('USD')
    })

    it('converts foreign price to storeDefaultCurrency in live_api automated mode', () => {
      primeProductPriceCellCache({
        defaultCurrency: 'SAR',
        currencyConversionMode: 'live_api',
        rates: { USD: 0.2667 }, // 1 SAR = 0.2667 USD -> $100 / 0.2667 ≈ 374.95 SAR
      })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            priceInUSD: 10000, // $100.00 USD
            priceInUSDEnabled: true,
            priceInSAREnabled: false,
          }}
        />,
      )
      expect(html).toContain('ر.س')
      expect(html).not.toContain('USD')
    })

    it('fast-paths pre-computed doc.pricing attached by afterRead hook when it matches storeDefaultCurrency', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            pricing: {
              currency: 'GBP',
              formatted: '£159.99',
              price: 159.99,
              priceSmallest: 15999,
              hasDiscount: true,
              compareAtPriceSmallest: 19999,
              formattedCompare: '£199.99',
              discountPercent: 20,
              available: true,
            },
            priceInUSD: 12000,
            priceInUSDEnabled: true,
          }}
        />,
      )

      expect(html).toContain('£159.99')
      expect(html).toContain('£199.99')
      expect(html).toContain('-20%')
      expect(html).not.toContain('$120.00')
    })

    it('ignores storefront cookie doc.pricing currency and always renders in store defaultCurrency', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })

      const html = renderToStaticMarkup(
        <ProductPriceCell
          rowData={{
            pricing: {
              currency: 'SAR',
              formatted: '450.00 ر.س',
              price: 450,
              priceSmallest: 45000,
              hasDiscount: false,
              available: true,
            },
            priceInGBP: 9500,
            priceInGBPEnabled: true,
            priceInSAR: 45000,
            priceInSAREnabled: true,
          }}
        />,
      )

      expect(html).toContain('£95.00')
      expect(html).not.toContain('ر.س')
      expect(html).not.toContain('450.00')
    })

    it('renders ProductPriceSummaryField banner showing Store Base Currency', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })
      const html = renderToStaticMarkup(<ProductPriceSummaryField />)
      expect(html).toContain('Store Base Currency')
      expect(html).toContain('GBP (£)')
    })

    it('renders EmptyPriceSummaryField as null when unprimed (zero form markup)', () => {
      expect(renderToStaticMarkup(<EmptyPriceSummaryField />)).toBe('')
    })

    it('renders ProductInventoryField with infinite stock description when variants are disabled', () => {
      const html = renderToStaticMarkup(
        <ProductInventoryField path="inventory" field={{ name: 'inventory', type: 'number' }} />,
      )
      expect(html).toContain('Use -1 for infinite stock, 0 for out of stock')
    })
  })

  describe('ServicePricingCell (smallest-unit triad per money-contract §2.3)', () => {
    it('formats services priceIn<CUR> in smallest units using store defaultCurrency', () => {
      primeProductPriceCellCache({ defaultCurrency: 'SAR' })
      const sarHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInSAR: 18000,
            priceInSAREnabled: true,
            priceInUSD: 4800,
            priceInUSDEnabled: true,
            paymentRequirement: 'full',
          }}
        />,
      )
      expect(sarHtml).toContain('180.00 ر.س')
      expect(sarHtml).not.toContain('1.80')
      expect(sarHtml).not.toContain('18000')
      expect(sarHtml).not.toContain('$48.00')

      primeProductPriceCellCache({ defaultCurrency: 'GBP' })
      const gbpHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInGBP: 2999,
            priceInGBPEnabled: true,
            paymentRequirement: 'full',
          }}
        />,
      )
      expect(gbpHtml).toContain('£29.99')
    })

    it('formats 0-decimal JPY and 3-decimal KWD fixed/percentage deposits properly', () => {
      primeProductPriceCellCache({ defaultCurrency: 'JPY' })
      const jpyHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInJPY: 3500,
            priceInJPYEnabled: true,
            paymentRequirement: 'full',
          }}
        />,
      )
      expect(jpyHtml).toContain('¥3500')

      primeProductPriceCellCache({ defaultCurrency: 'KWD' })
      const kwdDepositHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInKWD: 15750,
            priceInKWDEnabled: true,
            paymentRequirement: 'deposit',
            depositType: 'fixed',
            depositAmount: 5250,
          }}
        />,
      )
      expect(kwdDepositHtml).toContain('15.750 د.ك')
      expect(kwdDepositHtml).toContain('Deposit: 5.250 د.ك')

      primeProductPriceCellCache({ defaultCurrency: 'USD' })
      const pctDepositHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInUSD: 20000,
            priceInUSDEnabled: true,
            paymentRequirement: 'deposit',
            depositType: 'percentage',
            depositAmount: 25,
          }}
        />,
      )
      expect(pctDepositHtml).toContain('$200.00')
      expect(pctDepositHtml).toContain('Deposit: 25%')
    })

    it('renders — when service priceIn<CUR>Enabled is false', () => {
      primeProductPriceCellCache({ defaultCurrency: 'GBP' })
      const html = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInGBP: 2999,
            priceInGBPEnabled: false,
            priceInUSD: 3900,
            priceInUSDEnabled: true,
            paymentRequirement: 'full',
          }}
        />,
      )
      expect(html).toContain('—')
      expect(html).not.toContain('£29.99')
      expect(html).not.toContain('$39.00')
    })

    it('renders distinct Free and Pay on Arrival badges across explicit and legacy modes', () => {
      primeProductPriceCellCache({ defaultCurrency: 'USD' })
      const legacyFreeHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInUSD: 0,
            paymentRequirement: 'none',
          }}
        />,
      )
      expect(legacyFreeHtml).toContain('Free')
      expect(legacyFreeHtml).not.toContain('Pay on Arrival')

      const explicitFreeHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInUSD: 12000,
            priceInUSDEnabled: true,
            paymentRequirement: 'free',
          }}
        />,
      )
      expect(explicitFreeHtml).toContain('Free')
      expect(explicitFreeHtml).not.toContain('$120.00')

      const payOnArrivalHtml = renderToStaticMarkup(
        <ServicePricingCell
          rowData={{
            priceInUSD: 12000,
            priceInUSDEnabled: true,
            paymentRequirement: 'pay_on_arrival',
          }}
        />,
      )
      expect(payOnArrivalHtml).toContain('$120.00')
      expect(payOnArrivalHtml).toContain('Pay on Arrival')
    })
  })
})

