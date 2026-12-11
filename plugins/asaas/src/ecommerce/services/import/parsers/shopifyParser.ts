import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'

export function parseShopifyImport(
  content: string,
  format: 'csv' | 'json',
): NormalizedProductImport[] {
  if (format === 'json') {
    try {
      const parsed = JSON.parse(content)
      const rawProducts: any[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.products)
          ? parsed.products
          : [parsed]

      return rawProducts
        .filter((p) => p && typeof p === 'object' && p.title)
        .map((p) => {
          const firstVariant = p.variants?.[0] || {}
          const price = parseFloat(firstVariant.price || '0')
          const compareAtPrice = firstVariant.compare_at_price
            ? parseFloat(firstVariant.compare_at_price)
            : null

          const categories: string[] = []
          if (p.product_type) categories.push(p.product_type)
          if (typeof p.tags === 'string') {
            categories.push(...p.tags.split(',').map((t: string) => t.trim()))
          } else if (Array.isArray(p.tags)) {
            categories.push(...p.tags)
          }

          const images: string[] = Array.isArray(p.images)
            ? p.images.map((img: any) => (typeof img === 'string' ? img : img.src)).filter(Boolean)
            : []

          const thumbnailUrl = images[0] || (p.image?.src ? p.image.src : undefined)
          const galleryUrls = images.slice(1)

          return {
            title: String(p.title).trim(),
            slug: p.handle || undefined,
            sku: firstVariant.sku || undefined,
            description: p.body_html || p.description || undefined,
            price: isNaN(price) ? 0 : price,
            compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
            inventory: firstVariant.inventory_quantity ?? 10,
            categories: Array.from(new Set(categories.filter(Boolean))),
            thumbnailUrl,
            galleryUrls,
            rawSource: p,
          }
        })
    } catch (e: any) {
      throw new Error(`Failed to parse Shopify JSON: ${e.message}`)
    }
  } else {
    // Shopify CSV
    const rows = parseCSV(content)
    // Shopify groups products by Handle across rows
    const productMap = new Map<string, { mainRow: Record<string, string>; images: string[] }>()

    for (const r of rows) {
      const handle = r['Handle'] || r['handle'] || r['Title'] || r['title']
      if (!handle) continue

      const imageSrc = r['Image Src'] || r['image_src'] || r['Image'] || ''

      if (!productMap.has(handle)) {
        productMap.set(handle, {
          mainRow: r,
          images: imageSrc ? [imageSrc] : [],
        })
      } else {
        const entry = productMap.get(handle)!
        if (imageSrc && !entry.images.includes(imageSrc)) {
          entry.images.push(imageSrc)
        }
        // If main row was missing title, update it
        if (!entry.mainRow['Title'] && r['Title']) {
          entry.mainRow = { ...entry.mainRow, ...r }
        }
      }
    }

    const results: NormalizedProductImport[] = []

    for (const [handle, { mainRow, images }] of productMap.entries()) {
      const title = mainRow['Title'] || mainRow['title'] || handle
      const price = parseFloat(mainRow['Variant Price'] || mainRow['Price'] || '0')
      const comparePrice = parseFloat(
        mainRow['Variant Compare At Price'] || mainRow['Compare At Price'] || '0',
      )

      const categories: string[] = []
      if (mainRow['Type'] || mainRow['type']) categories.push(mainRow['Type'] || mainRow['type'])
      if (mainRow['Product Category']) categories.push(mainRow['Product Category'])
      if (mainRow['Tags'] || mainRow['tags']) {
        categories.push(...(mainRow['Tags'] || mainRow['tags']).split(',').map((t) => t.trim()))
      }

      results.push({
        title: title.trim(),
        slug: handle !== title ? handle : undefined,
        sku: mainRow['Variant SKU'] || mainRow['SKU'] || undefined,
        description: mainRow['Body (HTML)'] || mainRow['Description'] || undefined,
        price: isNaN(price) ? 0 : price,
        compareAtPrice: comparePrice > 0 && !isNaN(comparePrice) ? comparePrice : null,
        inventory: parseInt(mainRow['Variant Inventory Qty'] || '10', 10) || 10,
        categories: Array.from(new Set(categories.filter(Boolean))),
        thumbnailUrl: images[0] || undefined,
        galleryUrls: images.slice(1),
        rawSource: mainRow,
      })
    }

    return results
  }
}
