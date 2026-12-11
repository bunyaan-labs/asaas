import type { CollectionConfig } from 'payload'

/**
 * Standard business order for eCommerce collections in the Admin Panel sidebar navigation
 * and Dashboard cards:
 * 1. Products ('products')
 * 2. Orders ('orders')
 * 3. Carts ('carts')
 * 4. Variant Types ('variant-types' / 'variantTypes')
 * 5. Shipping Zones ('shipping-zones' / 'shippingZones')
 * 6. Addresses ('addresses')
 */
export const DEFAULT_ECOMMERCE_COLLECTION_ORDER: string[] = [
  'products',
  'orders',
  'carts',
  'variant-types',
  'shipping-zones',
  'addresses',
]

/**
 * Reorders collections so that eCommerce collections appear in the exact business-logical order:
 * 1. Products ('products')
 * 2. Orders ('orders')
 * 3. Carts ('carts')
 * 4. Variant Types ('variant-types' / 'variantTypes')
 * 5. Shipping Zones ('shipping-zones' / 'shippingZones')
 * 6. (any remaining eCommerce collections, e.g. 'addresses')
 *
 * This directly controls the display sequence in the Payload Admin sidebar (under the E-Commerce group)
 * and on the Admin Dashboard overview cards.
 */
export function orderEcommerceCollections(
  collections: CollectionConfig[] | undefined,
  customOrder?: string[],
): CollectionConfig[] {
  if (!Array.isArray(collections) || collections.length === 0) {
    return collections || []
  }

  const preferredOrder =
    customOrder && customOrder.length > 0
      ? customOrder
      : DEFAULT_ECOMMERCE_COLLECTION_ORDER

  const normalizedPreferred = preferredOrder.map((s) => s.toLowerCase().replace(/[-_]/g, ''))

  // Helper to test if a collection belongs to eCommerce
  const isEcommerce = (col: CollectionConfig): boolean => {
    const slugNorm = col.slug?.toLowerCase().replace(/[-_]/g, '')
    if (normalizedPreferred.includes(slugNorm)) return true

    const group = col.admin?.group
    if (typeof group === 'string') {
      const g = group.toLowerCase()
      if (g.includes('commerce') || g.includes('متجر')) return true
    } else if (typeof group === 'object' && group !== null) {
      const gStr = JSON.stringify(group).toLowerCase()
      if (gStr.includes('commerce') || gStr.includes('متجر')) return true
    }
    return false
  }

  const ecommerceMap = new Map<string, CollectionConfig>()
  const nonEcommerceCollections: CollectionConfig[] = []
  let firstEcommerceIndex = -1

  for (let i = 0; i < collections.length; i++) {
    const col = collections[i]
    if (isEcommerce(col)) {
      if (firstEcommerceIndex === -1) {
        firstEcommerceIndex = nonEcommerceCollections.length
      }
      ecommerceMap.set(col.slug, col)
    } else {
      nonEcommerceCollections.push(col)
    }
  }

  // If no eCommerce collections found, return original unchanged
  if (ecommerceMap.size === 0) {
    return collections
  }

  // Build the sorted eCommerce collections list according to preferredOrder
  const sortedEcommerce: CollectionConfig[] = []

  for (const requestedSlug of preferredOrder) {
    const reqNorm = requestedSlug.toLowerCase().replace(/[-_]/g, '')
    for (const [slug, col] of ecommerceMap.entries()) {
      const slugNorm = slug.toLowerCase().replace(/[-_]/g, '')
      if (slugNorm === reqNorm) {
        sortedEcommerce.push(col)
        ecommerceMap.delete(slug)
        break
      }
    }
  }

  // Any remaining eCommerce collections not explicitly listed in preferredOrder
  for (const remainingCol of ecommerceMap.values()) {
    sortedEcommerce.push(remainingCol)
  }

  // Re-insert the sorted eCommerce collections at the first eCommerce slot
  const insertIndex = firstEcommerceIndex >= 0 ? firstEcommerceIndex : 0
  nonEcommerceCollections.splice(insertIndex, 0, ...sortedEcommerce)

  return nonEcommerceCollections
}
