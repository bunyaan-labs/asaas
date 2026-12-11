import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'
import {
  extractTagContent,
  extractAllTags,
  extractXmlItems,
} from '@/ecommerce/services/import/parsers/xmlParser'

export function parseWooCommerceImport(
  content: string,
  format: 'csv' | 'xml',
): NormalizedProductImport[] {
  if (format === 'csv') {
    const rows = parseCSV(content)
    return rows
      .filter((r) => r['Name'] || r['name'] || r['Title'] || r['title'])
      .map((r) => {
        const title = r['Name'] || r['name'] || r['Title'] || r['title'] || ''
        const regularPrice = parseFloat(r['Regular price'] || r['regular_price'] || '0')
        const salePrice = parseFloat(r['Sale price'] || r['sale_price'] || '0')

        let price = regularPrice
        let compareAtPrice: number | null = null

        if (salePrice > 0 && salePrice < regularPrice) {
          price = salePrice
          compareAtPrice = regularPrice
        } else if (regularPrice > 0) {
          price = regularPrice
        } else {
          price = salePrice || 0
        }

        const stock = parseInt(r['Stock'] || r['stock'] || '10', 10)
        const categories = (r['Categories'] || r['categories'] || '')
          .split(/[,>]/)
          .map((c) => c.trim())
          .filter(Boolean)

        // Images are comma-separated in WooCommerce CSV
        const imageList = (r['Images'] || r['images'] || '')
          .split(',')
          .map((img) => img.trim())
          .filter(Boolean)

        const thumbnailUrl = imageList[0] || undefined
        const galleryUrls = imageList.slice(1)

        return {
          title: title.trim(),
          sku: r['SKU'] || r['sku'] || undefined,
          shortDescription: r['Short description'] || r['short_description'] || undefined,
          description: r['Description'] || r['description'] || undefined,
          price: isNaN(price) ? 0 : price,
          compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
          inventory: isNaN(stock) ? 10 : stock,
          categories,
          thumbnailUrl,
          galleryUrls,
          rawSource: r,
        }
      })
  } else {
    // WooCommerce XML (WordPress WXR format)
    const xmlItems = extractXmlItems(content, 'item')
    const products: NormalizedProductImport[] = []

    for (const itemXml of xmlItems) {
      const postType = extractTagContent(itemXml, 'wp:post_type')
      if (postType && postType !== 'product') continue

      const title = extractTagContent(itemXml, 'title')
      if (!title) continue

      const description = extractTagContent(itemXml, 'content:encoded')
      const shortDescription = extractTagContent(itemXml, 'excerpt:encoded')

      // Meta values
      let regularPrice = 0
      let salePrice = 0
      let sku = ''
      let stock = 10

      // Match postmeta
      const metaTags = extractAllTags(itemXml, 'wp:postmeta')
      for (const meta of metaTags) {
        const key = extractTagContent(meta, 'wp:meta_key')
        const val = extractTagContent(meta, 'wp:meta_value')
        if (key === '_regular_price') regularPrice = parseFloat(val) || 0
        if (key === '_sale_price') salePrice = parseFloat(val) || 0
        if (key === '_price' && regularPrice === 0) regularPrice = parseFloat(val) || 0
        if (key === '_sku') sku = val
        if (key === '_stock') stock = parseInt(val, 10) || 10
      }

      let price = regularPrice
      let compareAtPrice: number | null = null

      if (salePrice > 0 && salePrice < regularPrice) {
        price = salePrice
        compareAtPrice = regularPrice
      }

      // Categories
      const categories: string[] = []
      const catRegex =
        /<category[^>]*domain=["']product_cat["'][^>]*>(?:<\!\[CDATA\[([\s\S]*?)\]\]>|([^<]+))<\/category>/gi
      let catMatch: RegExpExecArray | null
      while ((catMatch = catRegex.exec(itemXml)) !== null) {
        const catName = (catMatch[1] || catMatch[2] || '').trim()
        if (catName && !categories.includes(catName)) {
          categories.push(catName)
        }
      }

      products.push({
        title,
        sku: sku || undefined,
        shortDescription: shortDescription || undefined,
        description: description || undefined,
        price: isNaN(price) ? 0 : price,
        compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
        inventory: isNaN(stock) ? 10 : stock,
        categories,
        rawSource: { title, sku, price, regularPrice, salePrice },
      })
    }

    return products
  }
}
