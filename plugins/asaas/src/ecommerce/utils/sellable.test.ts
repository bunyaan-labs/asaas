import { describe, expect, it } from 'vitest'
import { isProductSellable, SELLABLE_PRODUCT_WHERE, withSellableProductWhere } from './sellable'

describe('sellable utilities', () => {
  describe('isProductSellable', () => {
    it('returns true when sellThisProduct is true, null, or undefined (legacy compatibility)', () => {
      expect(isProductSellable({ sellThisProduct: true })).toBe(true)
      expect(isProductSellable({ sellThisProduct: null })).toBe(true)
      expect(isProductSellable({ sellThisProduct: undefined })).toBe(true)
      expect(isProductSellable({})).toBe(true)
    })

    it('returns false when product is nullish or sellThisProduct is explicitly false', () => {
      expect(isProductSellable(null)).toBe(false)
      expect(isProductSellable(undefined)).toBe(false)
      expect(isProductSellable({ sellThisProduct: false })).toBe(false)
    })
  })

  describe('withSellableProductWhere', () => {
    it('returns SELLABLE_PRODUCT_WHERE when no filter is provided', () => {
      expect(withSellableProductWhere()).toEqual(SELLABLE_PRODUCT_WHERE)
      expect(withSellableProductWhere(null)).toEqual(SELLABLE_PRODUCT_WHERE)
      expect(withSellableProductWhere({})).toEqual(SELLABLE_PRODUCT_WHERE)
    })

    it('composes existing where filters with SELLABLE_PRODUCT_WHERE using and', () => {
      const categoryFilter = { categories: { equals: 'cat_1' } }
      expect(withSellableProductWhere(categoryFilter)).toEqual({
        and: [SELLABLE_PRODUCT_WHERE, categoryFilter],
      })
    })
  })
})
