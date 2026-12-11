import { describe, expect, it, vi } from 'vitest'
import { resolveItemPrice } from './resolveItemPrice'
import { evaluateCartItemAvailability } from '../../ecommerce/services/syncCart.service'
import { validateNonNegativeNumber } from '../../core/utils/validations'

describe('Fixed Price Per Currency (Manual Conversion Mode)', () => {
  const productWithVariants = {
    id: 'prod_clothing',
    title: 'Designer Hoodie',
    currency: 'USD',
    priceInUSD: 5000, // $50.00
    priceInUSDEnabled: true,
    // Note: No EUR price on parent!
    priceInEUR: null,
    priceInEUREnabled: false,
    variants: [
      {
        id: 'var_small_no_eur',
        title: 'Small',
        priceInUSD: 4500,
        priceInUSDEnabled: true,
        priceInEUR: null, // No EUR price
        priceInEUREnabled: false,
      },
      {
        id: 'var_medium_with_eur',
        title: 'Medium',
        priceInUSD: 5000,
        priceInUSDEnabled: true,
        priceInEUR: 5500, // €55.00
        priceInEUREnabled: true,
      },
    ],
  }

  const productAllVariantsUnpriced = {
    id: 'prod_shoes',
    title: 'Running Shoes',
    currency: 'USD',
    priceInUSD: 8000,
    priceInUSDEnabled: true,
    priceInEUR: null,
    priceInEUREnabled: false,
    variants: [
      {
        id: 'var_size_9',
        title: 'Size 9',
        priceInUSD: 8000,
        priceInUSDEnabled: true,
        priceInEUR: null,
        priceInEUREnabled: false,
      },
      {
        id: 'var_size_10',
        title: 'Size 10',
        priceInUSD: 8000,
        priceInUSDEnabled: true,
        priceInEUR: null,
        priceInEUREnabled: false,
      },
    ],
  }

  describe('resolveItemPrice variant resolution in manual mode', () => {
    it('returns available: true with min variant price when at least one variant has target currency fixed price', () => {
      const res = resolveItemPrice(productWithVariants, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      expect(res.available).toBe(true)
      expect(res.currency).toBe('EUR')
      expect(res.amountSmallest).toBe(5500)
      expect(res.amount).toBe(55)
      expect(res.formatted).toContain('55.00')
    })

    it('returns available: false when NO variant and not the parent has target currency fixed price', () => {
      const res = resolveItemPrice(productAllVariantsUnpriced, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      expect(res.available).toBe(false)
      expect(res.unavailableReason).toBe('manual_mode_no_override')
      expect(res.formatted).toBe('—')
    })

    it('returns available: false for a variant without target currency price even if parent product has price', () => {
      const parentWithPrice = {
        id: 'prod_jacket',
        title: 'Jacket',
        currency: 'USD',
        priceInUSD: 10000,
        priceInUSDEnabled: true,
        priceInEUR: 9000, // Parent has €90.00
        priceInEUREnabled: true,
        variants: [
          {
            id: 'var_xl_no_eur',
            title: 'XL',
            priceInUSD: 11000,
            priceInUSDEnabled: true,
            priceInEUR: null, // Variant has NO EUR price!
            priceInEUREnabled: false,
          },
        ],
      }

      // Resolving the variant directly
      const variantRes = resolveItemPrice(parentWithPrice.variants[0], {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      // Must be unavailable! It should NOT fall back to parent's €90
      expect(variantRes.available).toBe(false)
      expect(variantRes.unavailableReason).toBe('manual_mode_no_override')
      expect(variantRes.formatted).toBe('—')
    })
  })

  describe('evaluateCartItemAvailability & resolveItemPrice in manual mode', () => {
    it('marks item as isAvailable: false and price: 0 when variant lacks fixed price in target currency', () => {
      const parentWithPrice = {
        id: 'prod_jacket',
        title: 'Jacket',
        currency: 'USD',
        inventory: 10,
        _status: 'published',
        priceInUSD: 10000,
        priceInUSDEnabled: true,
        priceInEUR: 9000, // Parent has EUR price
        priceInEUREnabled: true,
        variants: [
          {
            id: 'var_xl_no_eur',
            title: 'XL',
            inventory: 5,
            priceInUSD: 11000,
            priceInUSDEnabled: true,
            priceInEUR: null, // Variant has NO EUR price!
            priceInEUREnabled: false,
          },
        ],
      }

      const variant = parentWithPrice.variants[0]
      const resolvedPrice = resolveItemPrice(variant, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      expect(resolvedPrice.available).toBe(false)

      const result = evaluateCartItemAvailability({
        product: parentWithPrice,
        variant,
        resolvedPrice,
      })

      expect(result.isAvailable).toBe(false)
      expect(result.price).toBe(0)
    })

    it('marks item as isAvailable: true and sets correct price when variant has fixed price in target currency', () => {
      const variant = productWithVariants.variants[1] // Medium with EUR price
      const resolvedPrice = resolveItemPrice(variant, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      expect(resolvedPrice.available).toBe(true)
      expect(resolvedPrice.amountSmallest).toBe(5500)

      const result = evaluateCartItemAvailability({
        product: { ...productWithVariants, inventory: 20, _status: 'published' },
        variant,
        resolvedPrice,
      })

      expect(result.isAvailable).toBe(true)
      expect(result.price).toBe(5500) // €55.00 in smallest units
    })

    it('marks product item as isAvailable: false when product has no fixed price in target currency', () => {
      const productNoVariants = {
        id: 'prod_mug',
        title: 'Coffee Mug',
        inventory: 15,
        _status: 'published',
        currency: 'USD',
        priceInUSD: 1500,
        priceInUSDEnabled: true,
        priceInEUR: null,
        priceInEUREnabled: false,
      }

      const resolvedPrice = resolveItemPrice(productNoVariants, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })

      expect(resolvedPrice.available).toBe(false)

      const result = evaluateCartItemAvailability({
        product: productNoVariants,
        resolvedPrice,
      })

      expect(result.isAvailable).toBe(false)
      expect(result.price).toBe(0)
    })
  })

  describe('Free Products (Explicit Zero Price vs Missing Price)', () => {
    it('treats explicit zero price as available and free for simple products', () => {
      const freeProduct = {
        id: 'prod_free_ebook',
        title: 'Free E-Book',
        inventory: 100,
        _status: 'published',
        currency: 'USD',
        priceInUSD: 0,
        priceInUSDEnabled: true,
      }

      const resolved = resolveItemPrice(freeProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'USD',
        conversionMode: 'manual',
      })

      expect(resolved.available).toBe(true)
      expect(resolved.amountSmallest).toBe(0)
      expect(resolved.amount).toBe(0)
      expect(resolved.formatted).toContain('0.00')

      const cartItem = evaluateCartItemAvailability({
        product: freeProduct,
        resolvedPrice: resolved,
      })

      expect(cartItem.isAvailable).toBe(true)
      expect(cartItem.price).toBe(0)
    })

    it('treats explicit zero price on variants as available and free', () => {
      const productWithFreeVariant = {
        id: 'prod_sample_box',
        title: 'Sample Box',
        inventory: 50,
        _status: 'published',
        currency: 'USD',
        priceInUSD: 1000,
        priceInUSDEnabled: true,
        variants: [
          {
            id: 'var_free_sample',
            title: 'Free Sample',
            inventory: 10,
            priceInUSD: 0,
            priceInUSDEnabled: true,
          },
        ],
      }

      const variant = productWithFreeVariant.variants[0]
      const resolved = resolveItemPrice(variant, {
        baseCurrency: 'USD',
        targetCurrency: 'USD',
        conversionMode: 'manual',
      })

      expect(resolved.available).toBe(true)
      expect(resolved.amountSmallest).toBe(0)
      expect(resolved.amount).toBe(0)

      const cartItem = evaluateCartItemAvailability({
        product: productWithFreeVariant,
        variant,
        resolvedPrice: resolved,
      })

      expect(cartItem.isAvailable).toBe(true)
      expect(cartItem.price).toBe(0)
    })

    it('treats missing/null/undefined price as unavailable (out of stock)', () => {
      const unpricedProduct = {
        id: 'prod_unpriced',
        title: 'Unpriced Item',
        inventory: 10,
        _status: 'published',
        currency: 'USD',
        priceInUSD: null,
        priceInUSDEnabled: false,
      }

      const resolved = resolveItemPrice(unpricedProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'USD',
        conversionMode: 'manual',
      })

      expect(resolved.available).toBe(false)
      expect(resolved.formatted).toBe('—')

      const cartItem = evaluateCartItemAvailability({
        product: unpricedProduct,
        resolvedPrice: resolved,
      })

      expect(cartItem.isAvailable).toBe(false)
    })

    it('handles -1 infinite inventory as available, 0 as out of stock, and rejects variable parents without a variant', () => {
      const resolved = { available: true, amountSmallest: 2500, currency: 'USD' }

      expect(
        evaluateCartItemAvailability({
          product: { id: 'p_inf', inventory: -1, _status: 'published' },
          resolvedPrice: resolved,
        }).isAvailable,
      ).toBe(true)

      expect(
        evaluateCartItemAvailability({
          product: { id: 'p_zero', inventory: 0, _status: 'published' },
          resolvedPrice: resolved,
        }).isAvailable,
      ).toBe(false)

      expect(
        evaluateCartItemAvailability({
          product: { id: 'p_var', inventory: 10, enableVariants: true, _status: 'published' },
          resolvedPrice: resolved,
        }).isAvailable,
      ).toBe(false)
    })
  })

  describe('Admin Panel Non-Negative Price Validation', () => {
    const validator = validateNonNegativeNumber('Selling Price in USD')

    it('accepts zero (0) as a valid price', () => {
      expect(validator(0, {} as any)).toBe(true)
      expect(validator('0', {} as any)).toBe(true)
    })

    it('accepts positive numbers', () => {
      expect(validator(10, {} as any)).toBe(true)
      expect(validator(2999, {} as any)).toBe(true)
      expect(validator('49.99', {} as any)).toBe(true)
    })

    it('accepts empty/null/undefined to allow leaving price unpriced', () => {
      expect(validator(undefined, {} as any)).toBe(true)
      expect(validator(null, {} as any)).toBe(true)
      expect(validator('', {} as any)).toBe(true)
    })

    it('rejects negative numbers with a descriptive error message', () => {
      expect(validator(-1, {} as any)).toBe('Selling Price in USD cannot be less than 0.')
      expect(validator(-0.01, {} as any)).toBe('Selling Price in USD cannot be less than 0.')
      expect(validator('-50', {} as any)).toBe('Selling Price in USD cannot be less than 0.')
    })
  })

  describe('Cross-currency base isolation when defaultCurrency differs from priced currency', () => {
    it('never derives base GBP price from USD-only item in manual mode even when rates map is supplied', () => {
      const usdOnlyItem = {
        id: 'svc_troubleshooting',
        priceInUSD: 12000,
        priceInUSDEnabled: true,
        priceInGBPEnabled: false,
        priceInEUREnabled: false,
      }

      const gbpRes = resolveItemPrice(usdOnlyItem, {
        baseCurrency: 'GBP',
        targetCurrency: 'GBP',
        conversionMode: 'manual',
        rates: { GBP: 1.0, USD: 1.0, EUR: 0.92 },
      })
      expect(gbpRes.available).toBe(false)
      expect(gbpRes.unavailableReason).toBe('unpriced')

      const eurRes = resolveItemPrice(usdOnlyItem, {
        baseCurrency: 'GBP',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
        rates: { GBP: 1.0, USD: 1.0, EUR: 0.92 },
      })
      expect(eurRes.available).toBe(false)
      expect(eurRes.unavailableReason).toBe('manual_mode_no_override')

      const usdRes = resolveItemPrice(usdOnlyItem, {
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        conversionMode: 'manual',
        rates: { GBP: 1.0, USD: 1.0, EUR: 0.92 },
      })
      expect(usdRes.available).toBe(true)
      expect(usdRes.amountSmallest).toBe(12000)
      expect(usdRes.currency).toBe('USD')
    })

    it('unlocks GBP once admin adds explicit GBP price while keeping EUR unavailable', () => {
      const usdAndGbpItem = {
        id: 'svc_troubleshooting',
        priceInUSD: 12000,
        priceInUSDEnabled: true,
        priceInGBP: 9500,
        priceInGBPEnabled: true,
        priceInEUREnabled: false,
      }

      const gbpRes = resolveItemPrice(usdAndGbpItem, {
        baseCurrency: 'GBP',
        targetCurrency: 'GBP',
        conversionMode: 'manual',
      })
      expect(gbpRes.available).toBe(true)
      expect(gbpRes.amountSmallest).toBe(9500)
      expect(gbpRes.formatted).toBe('£95.00')

      const eurRes = resolveItemPrice(usdAndGbpItem, {
        baseCurrency: 'GBP',
        targetCurrency: 'EUR',
        conversionMode: 'manual',
      })
      expect(eurRes.available).toBe(false)
    })

    it('resolves lowest priced variant when parent product lacks base currency price in manual mode', () => {
      const productWithVariantInBase = {
        id: 'prod_sub_var',
        priceInUSD: 12000,
        priceInUSDEnabled: true,
        variants: [
          {
            id: 'v_1',
            priceInGBP: 2999,
            priceInGBPEnabled: true,
          },
          {
            id: 'v_2',
            priceInGBP: 4999,
            priceInGBPEnabled: true,
          },
        ],
      }

      const gbpRes = resolveItemPrice(productWithVariantInBase, {
        baseCurrency: 'GBP',
        targetCurrency: 'GBP',
        conversionMode: 'manual',
      })
      expect(gbpRes.available).toBe(true)
      expect(gbpRes.amountSmallest).toBe(2999)
      expect(gbpRes.currency).toBe('GBP')
    })
  })
})
