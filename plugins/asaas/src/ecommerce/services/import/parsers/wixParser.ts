import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'

export function parseWixImport(content: string, format: 'csv' | 'json'): NormalizedProductImport[] {
  if (format === 'json') {
    try {
      const parsed = JSON.parse(content)
      const rawProducts: any[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.products)
          ? parsed.products
          : [parsed]

      return rawProducts
        .filter((p) => p && typeof p === 'object' && (p.name || p.title))
        .map((p) => {
          const price = parseFloat(p.price?.price || p.price || '0')
          const discountedPrice = parseFloat(p.price?.discountedPrice || p.discountedPrice || '0')

          let finalPrice = price
          let compareAtPrice: number | null = null

          if (discountedPrice > 0 && discountedPrice < price) {
            finalPrice = discountedPrice
            compareAtPrice = price
          }

          const categories: string[] = []
          if (Array.isArray(p.collectionIds)) categories.push(...p.collectionIds)
          if (typeof p.collection === 'string') categories.push(p.collection)

          const mainImage =
            p.media?.mainMedia?.image?.url || p.productImageUrl || p.image || undefined
          const gallery = Array.isArray(p.media?.items)
            ? p.media.items.map((item: any) => item.image?.url).filter(Boolean)
            : []

          return {
            title: String(p.name || p.title).trim(),
            slug: p.slug || undefined,
            sku: p.sku || undefined,
            description: p.description || undefined,
            price: isNaN(finalPrice) ? 0 : finalPrice,
            compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
            inventory: p.stock?.quantity ?? (p.inventory === 'InStock' ? 10 : 0),
            categories,
            thumbnailUrl: mainImage,
            galleryUrls: gallery,
            rawSource: p,
          }
        })
    } catch (e: any) {
      throw new Error(`Failed to parse Wix JSON: ${e.message}`)
    }
  } else {
    // Wix CSV
    const rows = parseCSV(content)
    return rows
      .filter((r) => r['name'] || r['Name'] || r['handleId'])
      .map((r) => {
        const title = r['name'] || r['Name'] || r['handleId'] || ''
        const rawPrice = parseFloat(r['price'] || r['Price'] || '0')
        const discountMode = r['discountMode'] || ''
        const discountVal = parseFloat(r['discountValue'] || '0')

        let price = rawPrice
        let compareAtPrice: number | null = null

        if (discountVal > 0) {
          if (discountMode === 'PERCENT') {
            price = rawPrice * (1 - discountVal / 100)
            compareAtPrice = rawPrice
          } else if (discountMode === 'AMOUNT') {
            price = rawPrice - discountVal
            compareAtPrice = rawPrice
          }
        }

        const categories = (r['collection'] || r['Collection'] || '')
          .split(';')
          .map((c) => c.trim())
          .filter(Boolean)

        const thumbnailUrl = r['productImageUrl'] || r['Product Image URL'] || undefined
        const galleryUrls = (r['additionalProductImageUrls'] || '')
          .split(';')
          .map((img) => img.trim())
          .filter(Boolean)

        return {
          title: title.trim(),
          sku: r['sku'] || r['SKU'] || undefined,
          description: r['description'] || r['Description'] || undefined,
          price: isNaN(price) ? 0 : price,
          compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
          inventory: parseInt(r['inventory'] || '10', 10) || 10,
          categories,
          thumbnailUrl,
          galleryUrls,
          rawSource: r,
        }
      })
  }
}
