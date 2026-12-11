export const INFINITE_INVENTORY = -1

/**
 * Returns `true` when `inventory` represents unlimited / infinite stock (`-1`, `null`, or `undefined`).
 */
export function isInfiniteInventory(inventory: number | null | undefined): boolean {
  return inventory === INFINITE_INVENTORY || inventory === null || inventory === undefined
}

/**
 * Returns `true` when the item is purchasable: either infinite stock (`-1` / `null` / `undefined`)
 * or strictly positive numeric stock (`> 0`). Returns `false` for `0` (out of stock).
 */
export function isInStockInventory(inventory: number | null | undefined): boolean {
  if (isInfiniteInventory(inventory)) return true
  return typeof inventory === 'number' && Number.isFinite(inventory) && inventory > 0
}

/**
 * Returns `true` only when positive finite stock is at or below `threshold` (default `5`).
 * Never triggers for `-1` (infinite) or `0` (out of stock).
 */
export function isLowStockInventory(inventory: number | null | undefined, threshold = 5): boolean {
  return (
    typeof inventory === 'number' &&
    Number.isFinite(inventory) &&
    inventory > 0 &&
    inventory <= threshold
  )
}

/**
 * Converts stored inventory (`-1` = infinite, `0` = out of stock, `>0` = finite count)
 * into a cart quantity cap (`null` when unlimited, or non-negative integer when bounded).
 */
export function getMaxPurchasableQuantity(inventory: number | null | undefined): number | null {
  if (isInfiniteInventory(inventory)) return null
  if (typeof inventory !== 'number' || !Number.isFinite(inventory)) return null
  return Math.max(0, Math.floor(inventory))
}

/**
 * Computes the read-only parent product inventory from its variations:
 * - If any variation has infinite stock (`-1`, `null`, `undefined`), returns `-1`.
 * - Otherwise returns the integer sum of all positive variation stocks (`>= 0`).
 */
export function computeParentInventoryFromVariants(
  variants: Array<{ inventory?: number | null } | any> | null | undefined,
): number {
  if (!Array.isArray(variants) || variants.length === 0) {
    return INFINITE_INVENTORY
  }

  const validVariants = variants.filter((v) => v && typeof v === 'object')
  if (validVariants.length === 0) {
    return INFINITE_INVENTORY
  }

  if (validVariants.some((v) => isInfiniteInventory(v.inventory))) {
    return INFINITE_INVENTORY
  }

  return validVariants.reduce((sum, v) => {
    const qty =
      typeof v.inventory === 'number' && Number.isFinite(v.inventory) && v.inventory > 0
        ? Math.floor(v.inventory)
        : 0
    return sum + qty
  }, 0)
}
