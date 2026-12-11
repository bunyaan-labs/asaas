import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'
import { extractTagContent, extractXmlItems } from '@/ecommerce/services/import/parsers/xmlParser'

export function parseMagentoImport(
  content: string,
  format: 'csv' | 'xml',
): NormalizedProductImport[] {
  if (format === 'csv') {
    const rows = parseCSV(content)
    return rows
      .filter((r) => r['name'] || r['Name'] || r['sku'] || r['SKU'])
      .map((r) => {
        const title = r['name'] || r['Name'] || r['sku'] || ''
        const regularPrice = parseFloat(r['price'] || r['Price'] || '0')
        const specialPrice = parseFloat(r['special_price'] || r['Special Price'] || '0')

        let price = regularPrice
        let compareAtPrice: number | null = null

        if (specialPrice > 0 && specialPrice < regularPrice) {
          price = specialPrice
          compareAtPrice = regularPrice
        }

        const categories = (r['categories'] || r['Categories'] || '')
          .split(/[,/]/)
          .map((c) => c.trim())
          .filter(Boolean)

        const baseImage = r['base_image'] || r['Base Image'] || r['image'] || undefined
        const additional = (r['additional_images'] || r['Additional Images'] || '')
          .split(',')
          .map((img) => img.trim())
          .filter(Boolean)

        return {
          title: title.trim(),
          sku: r['sku'] || r['SKU'] || undefined,
          shortDescription: r['short_description'] || r['Short Description'] || undefined,
          description: r['description'] || r['Description'] || undefined,
          price: isNaN(price) ? 0 : price,
          compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
          inventory: parseInt(r['qty'] || r['Qty'] || '10', 10) || 10,
          categories,
          thumbnailUrl: baseImage,
          galleryUrls: additional,
          rawSource: r,
        }
      })
  } else {
    // Magento XML export
    const xmlItems = extractXmlItems(content, 'product') || extractXmlItems(content, 'item')
    const products: NormalizedProductImport[] = []

    for (const itemXml of xmlItems) {
      const title = extractTagContent(itemXml, 'name') || extractTagContent(itemXml, 'title')
      if (!title) continue

      const sku = extractTagContent(itemXml, 'sku')
      const regularPrice = parseFloat(extractTagContent(itemXml, 'price') || '0')
      const specialPrice = parseFloat(extractTagContent(itemXml, 'special_price') || '0')
      const description = extractTagContent(itemXml, 'description')
      const shortDescription = extractTagContent(itemXml, 'short_description')
      const qty = parseInt(extractTagContent(itemXml, 'qty') || '10', 10)
      const baseImage =
        extractTagContent(itemXml, 'image') || extractTagContent(itemXml, 'base_image')

      let price = regularPrice
      let compareAtPrice: number | null = null

      if (specialPrice > 0 && specialPrice < regularPrice) {
        price = specialPrice
        compareAtPrice = regularPrice
      }

      const categoriesTag = extractTagContent(itemXml, 'categories')
      const categories = categoriesTag
        ? categoriesTag
            .split(/[,/]/)
            .map((c) => c.trim())
            .filter(Boolean)
        : []

      products.push({
        title,
        sku: sku || undefined,
        shortDescription: shortDescription || undefined,
        description: description || undefined,
        price: isNaN(price) ? 0 : price,
        compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
        inventory: isNaN(qty) ? 10 : qty,
        categories,
        thumbnailUrl: baseImage || undefined,
        rawSource: { title, sku, price },
      })
    }

    return products
  }
}
