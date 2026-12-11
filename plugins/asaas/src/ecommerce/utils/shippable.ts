/**
 * Shared product & cart-item shippability evaluation.
 *
 * Ensures explicit non-physical `shippingRule` values (`'digital'`, `'excluded'`, `'none'`)
 * always take precedence over a leftover `shippable: true` flag across storefront badges,
 * cart synchronization, checkout delivery requirements, and server-side order splitting.
 */
export function isProductShippable(
  doc?: Record<string, any> | null,
  defaultWhenUnset = true,
): boolean {
  if (!doc) return false

  const rule = doc.shippingRule
  if (rule === 'digital' || rule === 'excluded' || rule === 'none') {
    return false
  }
  if (
    rule === 'custom' &&
    Array.isArray(doc.allowedShippingZones) &&
    doc.allowedShippingZones.length === 0
  ) {
    return false
  }

  if (doc.shippable === false || doc.requiresShipping === false) return false
  if (typeof doc.shippable === 'boolean') return doc.shippable
  if (typeof doc.requiresShipping === 'boolean') return doc.requiresShipping

  return defaultWhenUnset
}

/**
 * Evaluates shippability for a cart or checkout item, defaulting to shippable only for
 * regular `'products'` when neither `shippingRule` nor boolean flags disable shipping.
 */
export function isCartItemShippable(item?: Record<string, any> | null): boolean {
  if (!item) return false
  return isProductShippable(item, (item.collection || 'products') === 'products')
}
