import type { Payload } from 'payload'

/**
 * Downloads an image from an external URL or data URI and creates a record in the 'product-media' upload collection.
 * Returns the created or existing media document ID.
 */
export async function uploadProductImageFromUrl(
  imageUrl: string,
  altText: string,
  payload: Payload,
): Promise<string | number | null> {
  if (!imageUrl || typeof imageUrl !== 'string') return null

  const cleanUrl = imageUrl.trim()
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://') && !cleanUrl.startsWith('data:image/')) {
    return null
  }

  try {
    let buffer: Buffer
    let mimeType = 'image/jpeg'
    let filename = `imported-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.jpg`

    if (cleanUrl.startsWith('data:image/')) {
      // Base64 data URL
      const match = cleanUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/)
      if (!match) return null
      mimeType = match[1]
      buffer = Buffer.from(match[2], 'base64')
      const ext = mimeType.split('/')[1] || 'jpg'
      filename = `imported-${Date.now()}.${ext}`
    } else {
      // External HTTP/HTTPS URL
      const urlObj = new URL(cleanUrl)
      const pathname = urlObj.pathname
      const rawFilename = pathname.substring(pathname.lastIndexOf('/') + 1)
      if (rawFilename && rawFilename.includes('.')) {
        filename = rawFilename.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()
      }

      // Check if image already exists in product-media by filename
      try {
        const existing = await payload.find({
          collection: 'product-media' as any,
          where: { filename: { equals: filename } },
          limit: 1,
        })
        if (existing?.docs?.[0]?.id) {
          return existing.docs[0].id
        }
      } catch {
        // Continue if check fails
      }

      // Fetch with timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 12000)

      const response = await fetch(cleanUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 AsaasImporter/1.0',
        },
      })
      clearTimeout(timeoutId)

      if (!response.ok) {
        payload.logger.warn(`[ProductImporter] Failed to fetch image: ${cleanUrl} (${response.status})`)
        return null
      }

      const contentType = response.headers.get('content-type')
      if (contentType && contentType.startsWith('image/')) {
        mimeType = contentType.split(';')[0].trim()
      }

      const arrayBuffer = await response.arrayBuffer()
      buffer = Buffer.from(arrayBuffer)
    }

    if (!buffer || buffer.length === 0) return null

    // Create record in product-media collection
    const mediaDoc = await payload.create({
      collection: 'product-media' as any,
      data: {
        alt: altText || filename.replace(/\.[^/.]+$/, ''),
      },
      file: {
        data: buffer,
        mimetype: mimeType,
        name: filename,
        size: buffer.length,
      },
    })

    return mediaDoc.id
  } catch (err: any) {
    payload.logger.error(`[ProductImporter] Image upload failed for ${imageUrl}: ${err?.message || err}`)
    return null
  }
}
