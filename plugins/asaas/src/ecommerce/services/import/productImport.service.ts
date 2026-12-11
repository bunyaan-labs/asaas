import type { Payload } from 'payload'
import type { NormalizedProductImport, ImportOptions, ImportProgressResult } from './types'
import { uploadProductImageFromUrl } from './imageUploader.service'
import { resolveCategoryIds } from './categoryResolver.service'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toRichTextDescription(description: unknown) {
  if (!description) return undefined
  if (typeof description === 'object' && 'root' in description) {
    return description
  }
  if (typeof description === 'string') {
    const paragraphs = description
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (paragraphs.length === 0) return undefined
    return {
      root: {
        type: 'root',
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: paragraphs.map((text) => ({
          type: 'paragraph',
          direction: 'ltr',
          format: '',
          indent: 0,
          textFormat: 0,
          version: 1,
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ],
        })),
      },
    }
  }
  return undefined
}

export async function importProductsToPayload(
  products: NormalizedProductImport[],
  options: ImportOptions,
  payload: Payload,
): Promise<ImportProgressResult> {
  const result: ImportProgressResult = {
    total: products.length,
    created: 0,
    updated: 0,
    skipped: 0,
    importedImages: 0,
    errors: [],
    sampleImportedTitles: [],
  }

  for (let i = 0; i < products.length; i++) {
    const item = products[i]
    if (!item || !item.title) {
      result.skipped++
      continue
    }

    try {
      const slug = item.slug || slugify(item.title)

      // 1. Resolve Category IDs
      let categoryIds: (string | number)[] = []
      if (item.categories && item.categories.length > 0) {
        categoryIds = await resolveCategoryIds(
          item.categories,
          payload,
          options.autoCreateCategories,
        )
      }

      // 2. Download and upload Images to product-media
      let thumbnailMediaId: string | number | null = null
      const galleryMediaIds: (string | number)[] = []

      if (options.downloadImages) {
        if (item.thumbnailUrl) {
          thumbnailMediaId = await uploadProductImageFromUrl(
            item.thumbnailUrl,
            item.title,
            payload,
          )
          if (thumbnailMediaId) {
            result.importedImages++
          }
        }

        if (item.galleryUrls && Array.isArray(item.galleryUrls)) {
          for (const gUrl of item.galleryUrls) {
            if (gUrl && gUrl !== item.thumbnailUrl) {
              const gMediaId = await uploadProductImageFromUrl(
                gUrl,
                `${item.title} gallery`,
                payload,
              )
              if (gMediaId) {
                galleryMediaIds.push(gMediaId)
                result.importedImages++
              }
            }
          }
        }
      }

      // 3. Convert prices to cents (smallest unit)
      const priceInCents = Math.round(Number(item.price || 0) * 100)
      const compareAtPriceInCents =
        item.compareAtPrice && item.compareAtPrice > 0
          ? Math.round(Number(item.compareAtPrice) * 100)
          : null

      // Check if product already exists by slug
      const existingProduct = await payload.find({
        collection: 'products' as any,
        where: { slug: { equals: slug } },
        limit: 1,
      })

      const productDocData: any = {
        title: item.title,
        slug,
        shortDescription: item.shortDescription || undefined,
        description: toRichTextDescription(item.description),
        inventory: typeof item.inventory === 'number' ? item.inventory : 10,
        categories: categoryIds.length > 0 ? categoryIds : undefined,
        thumbnail: thumbnailMediaId || undefined,
        gallery: galleryMediaIds.length > 0 ? galleryMediaIds : undefined,
        priceInUSDEnabled: true,
        priceInUSD: priceInCents,
        compareAtPriceInUSD: compareAtPriceInCents || undefined,
        _status: options.publishStatus || 'published',
      }

      if (existingProduct?.docs?.[0]) {
        // Update existing product
        await payload.update({
          collection: 'products' as any,
          id: existingProduct.docs[0].id,
          data: productDocData,
        })
        result.updated++
      } else {
        // Create new product
        await payload.create({
          collection: 'products' as any,
          data: productDocData,
        })
        result.created++
      }

      if (result.sampleImportedTitles.length < 5) {
        result.sampleImportedTitles.push(item.title)
      }
    } catch (err: any) {
      const errMsg = `[${item.title}] ${err?.message || err}`
      result.errors.push(errMsg)
      payload.logger.error(`[ProductImport] Error: ${errMsg}`)
    }
  }

  return result
}
