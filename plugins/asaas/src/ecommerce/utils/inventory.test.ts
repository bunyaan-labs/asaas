import { describe, expect, it } from 'vitest'
import {
  computeParentInventoryFromVariants,
  getMaxPurchasableQuantity,
  INFINITE_INVENTORY,
  isInfiniteInventory,
  isInStockInventory,
  isLowStockInventory,
} from './inventory'

describe('eCommerce Inventory Contract (-1 infinite, 0 out of stock, >0 finite)', () => {
  it('recognizes -1, null, and undefined as infinite inventory', () => {
    expect(INFINITE_INVENTORY).toBe(-1)
    expect(isInfiniteInventory(-1)).toBe(true)
    expect(isInfiniteInventory(null)).toBe(true)
    expect(isInfiniteInventory(undefined)).toBe(true)
    expect(isInfiniteInventory(0)).toBe(false)
    expect(isInfiniteInventory(5)).toBe(false)
  })

  it('evaluates stock availability correctly for -1, 0, and positive counts', () => {
    expect(isInStockInventory(-1)).toBe(true)
    expect(isInStockInventory(null)).toBe(true)
    expect(isInStockInventory(1)).toBe(true)
    expect(isInStockInventory(25)).toBe(true)
    expect(isInStockInventory(0)).toBe(false)
  })

  it('triggers low stock only for finite positive stock within threshold (never for -1 or 0)', () => {
    expect(isLowStockInventory(-1)).toBe(false)
    expect(isLowStockInventory(0)).toBe(false)
    expect(isLowStockInventory(null)).toBe(false)
    expect(isLowStockInventory(1)).toBe(true)
    expect(isLowStockInventory(5)).toBe(true)
    expect(isLowStockInventory(6)).toBe(false)
  })

  it('returns null max purchasable quantity for infinite stock and floors finite values', () => {
    expect(getMaxPurchasableQuantity(-1)).toBeNull()
    expect(getMaxPurchasableQuantity(null)).toBeNull()
    expect(getMaxPurchasableQuantity(0)).toBe(0)
    expect(getMaxPurchasableQuantity(12)).toBe(12)
  })

  it('computes parent product inventory as variant sum, or -1 if any variant has infinite stock', () => {
    expect(computeParentInventoryFromVariants([])).toBe(-1)
    expect(computeParentInventoryFromVariants([{ inventory: 0 }, { inventory: 0 }])).toBe(0)
    expect(
      computeParentInventoryFromVariants([{ inventory: 4 }, { inventory: 6 }, { inventory: 0 }]),
    ).toBe(10)
    expect(
      computeParentInventoryFromVariants([{ inventory: 4 }, { inventory: -1 }, { inventory: 6 }]),
    ).toBe(-1)
    expect(
      computeParentInventoryFromVariants([{ inventory: 4 }, { inventory: null }]),
    ).toBe(-1)
  })
})
