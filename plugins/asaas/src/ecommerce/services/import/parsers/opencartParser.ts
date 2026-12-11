import type { NormalizedProductImport } from '../types'
import { parseCSV } from './csvParser'
import { extractTagContent, extractXmlItems } from '@/ecommerce/services/import/parsers/xmlParser'

export function parseOpenCartImport(
  content: string,
  format: 'xml' | 'csv' | 'json',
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
        .filter((p) => p && typeof p === 'object' && (p.name || p.title))
        .map((p) => {
          const price = parseFloat(p.price || '0')
          const special = parseFloat(p.special || '0')

          let finalPrice = price
          let compareAtPrice: number | null = null

          if (special > 0 && special < price) {
            finalPrice = special
            compareAtPrice = price
          }

          const categories: string[] = []
          if (Array.isArray(p.categories)) {
            categories.push(...p.categories.map((c: any) => (typeof c === 'string' ? c : c.name)))
          }

          const images: string[] = []
          if (p.image) images.push(p.image)
          if (Array.isArray(p.images)) {
            images.push(...p.images.map((img: any) => (typeof img === 'string' ? img : img.image)))
          }

          return {
            title: String(p.name || p.title).trim(),
            sku: p.model || p.sku || undefined,
            description: p.description || undefined,
            price: isNaN(finalPrice) ? 0 : finalPrice,
            compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
            inventory: parseInt(p.quantity || '10', 10) || 10,
            categories: categories.filter(Boolean),
            thumbnailUrl: images[0] || undefined,
            galleryUrls: images.slice(1),
            rawSource: p,
          }
        })
    } catch (e: any) {
      throw new Error(`Failed to parse OpenCart JSON: ${e.message}`)
    }
  } else if (format === 'csv') {
    const rows = parseCSV(content)
    return rows
      .filter((r) => r['name'] || r['Name'] || r['model'] || r['Model'])
      .map((r) => {
        const title = r['name'] || r['Name'] || r['model'] || ''
        const regularPrice = parseFloat(r['price'] || r['Price'] || '0')
        const specialPrice = parseFloat(r['special'] || r['Special'] || '0')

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

        const mainImage = r['image'] || r['Image'] || undefined
        const gallery = (r['additional_images'] || r['Additional Images'] || '')
          .split(';')
          .map((img) => img.trim())
          .filter(Boolean)

        return {
          title: title.trim(),
          sku: r['model'] || r['Model'] || r['sku'] || undefined,
          description: r['description'] || r['Description'] || undefined,
          price: isNaN(price) ? 0 : price,
          compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
          inventory: parseInt(r['quantity'] || r['Quantity'] || '10', 10) || 10,
          categories,
          thumbnailUrl: mainImage,
          galleryUrls: gallery,
          rawSource: r,
        }
      })
  } else {
    // OpenCart XML export
    const xmlItems = extractXmlItems(content, 'product') || extractXmlItems(content, 'item')
    const products: NormalizedProductImport[] = []

    for (const itemXml of xmlItems) {
      const title = extractTagContent(itemXml, 'name') || extractTagContent(itemXml, 'title')
      if (!title) continue

      const sku = extractTagContent(itemXml, 'model') || extractTagContent(itemXml, 'sku')
      const regularPrice = parseFloat(extractTagContent(itemXml, 'price') || '0')
      const specialPrice = parseFloat(extractTagContent(itemXml, 'special') || '0')
      const description = extractTagContent(itemXml, 'description')
      const qty = parseInt(extractTagContent(itemXml, 'quantity') || '10', 10)
      const image = extractTagContent(itemXml, 'image')

      let price = regularPrice
      let compareAtPrice: number | null = null

      if (specialPrice > 0 && specialPrice < regularPrice) {
        price = specialPrice
        compareAtPrice = regularPrice
      }

      const categoriesTag =
        extractTagContent(itemXml, 'categories') || extractTagContent(itemXml, 'category')
      const categories = categoriesTag
        ? categoriesTag
            .split(/[,/]/)
            .map((c) => c.trim())
            .filter(Boolean)
        : []

      products.push({
        title,
        sku: sku || undefined,
        description: description || undefined,
        price: isNaN(price) ? 0 : price,
        compareAtPrice: compareAtPrice && !isNaN(compareAtPrice) ? compareAtPrice : null,
        inventory: isNaN(qty) ? 10 : qty,
        categories,
        thumbnailUrl: image || undefined,
        rawSource: { title, sku, price },
      })
    }

    return products
  }
}
