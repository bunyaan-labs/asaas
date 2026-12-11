export interface SellableProductLike {
  sellThisProduct?: boolean | null
}

/**
 * Returns `true` when the product is enabled for sale on the storefront.
 * Legacy documents where `sellThisProduct` is omitted, `null`, or `undefined`
 * are treated as sellable (`true`) until explicitly toggled off (`false`).
 */
export function isProductSellable(
  product: SellableProductLike | Record<string, any> | null | undefined,
): boolean {
  return Boolean(product) && product?.sellThisProduct !== false
}

/**
 * Payload `where` filter matching sellable products (`sellThisProduct === true`
 * or missing/null on legacy records).
 */
export const SELLABLE_PRODUCT_WHERE: Record<string, any> = {
  or: [{ sellThisProduct: { equals: true } }, { sellThisProduct: { exists: false } }],
}

/**
 * Composes an optional Payload `where` filter with `SELLABLE_PRODUCT_WHERE`.
 */
export function withSellableProductWhere(where?: Record<string, any> | null): Record<string, any> {
  if (!where || Object.keys(where).length === 0) {
    return SELLABLE_PRODUCT_WHERE
  }
  return {
    and: [SELLABLE_PRODUCT_WHERE, where],
  }
}
