import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'

export function parsePayloadImport(
  content: string,
  format: 'json' | 'csv',
): NormalizedProductImport[] {
  if (format === 'json') {
    try {
      const parsed = JSON.parse(content)
      const docs: any[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.docs)
          ? parsed.docs
          : Array.isArray(parsed?.products)
            ? parsed.products
            : [parsed]

      return docs
        .filter((d) => d && typeof d === 'object' && (d.title || d.name))
        .map((d) => {
          // Normalize prices (if stored in cents, e.g. 9900 -> 99.00)
          let price = Number(d.priceInUSD ?? d.price ?? 0)
          if (price > 1000 && !String(price).includes('.')) {
            price = price / 100
          }
          let compareAtPrice: number | null = null
          if (d.compareAtPriceInUSD ?? d.compareAtPrice) {
            let cp = Number(d.compareAtPriceInUSD ?? d.compareAtPrice)
            if (cp > 1000 && !String(cp).includes('.')) {
              cp = cp / 100
            }
            compareAtPrice = cp
          }

          // Categories
          const categories: string[] = []
          if (Array.isArray(d.categories)) {
            for (const cat of d.categories) {
              if (typeof cat === 'string') categories.push(cat)
              else if (cat?.title) categories.push(cat.title)
            }
          }

          // Images
          const thumbnailUrl =
            typeof d.thumbnail === 'string'
              ? d.thumbnail
              : d.thumbnail?.url || d.images?.[0]?.url || d.image || undefined
          const galleryUrls: string[] = []
          if (Array.isArray(d.gallery)) {
            for (const g of d.gallery) {
              const url = typeof g === 'string' ? g : g?.url
              if (url && url !== thumbnailUrl) galleryUrls.push(url)
            }
          }

          return {
            title: String(d.title || d.name || '').trim(),
            slug: d.slug || undefined,
            sku: d.sku || undefined,
            shortDescription: d.shortDescription || undefined,
            description: d.description || undefined,
            price: isNaN(price) ? 0 : price,
            compareAtPrice,
            inventory: typeof d.inventory === 'number' ? d.inventory : 10,
            categories,
            thumbnailUrl,
            galleryUrls,
            rawSource: d,
          }
        })
    } catch (e: any) {
      throw new Error(`Failed to parse Payload CMS JSON: ${e.message}`)
    }
  } else {
    // CSV
    const rows = parseCSV(content)
    return rows
      .filter((r) => r.title || r.name || r['Product Name'])
      .map((r) => {
        const title = r.title || r.name || r['Product Name'] || ''
        const rawPrice = Number(r.priceInUSD || r.price || r['Price'] || 0)
        const price = rawPrice > 1000 && !String(rawPrice).includes('.') ? rawPrice / 100 : rawPrice
        const rawCp = Number(
          r.compareAtPriceInUSD || r.compareAtPrice || r['Compare-at Price'] || 0,
        )
        const compareAtPrice =
          rawCp > 0 ? (rawCp > 1000 && !String(rawCp).includes('.') ? rawCp / 100 : rawCp) : null

        return {
          title: title.trim(),
          slug: r.slug || undefined,
          sku: r.sku || r.SKU || undefined,
          shortDescription: r.shortDescription || r['Short Description'] || undefined,
          description: r.description || r['Description'] || undefined,
          price: isNaN(price) ? 0 : price,
          compareAtPrice,
          inventory: Number(r.inventory || r['Inventory'] || 10),
          categories: (r.categories || r['Categories'] || '')
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
          thumbnailUrl: r.thumbnail || r['Thumbnail'] || r.image || undefined,
          galleryUrls: (r.gallery || r['Gallery'] || '')
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean),
          rawSource: r,
        }
      })
  }
}
