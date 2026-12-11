export interface ProductCarouselItem {
  id?: string | number
  url?: string | null
  alt?: string | null
  width?: number | null
  height?: number | null
  thumbnailURL?: string | null
  variantId?: string | number | null
  variantTitle?: string | null
  [key: string]: any
}

function isRenderableMediaUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '/default/no_image.jpg') return false
  if (/^[0-9a-fA-F]{24}$/.test(trimmed)) return false
  return (
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/|^blob:/i.test(trimmed)
  )
}

function isMediaUrlOrFilename(raw: string): boolean {
  return (
    isRenderableMediaUrl(raw) ||
    /\.(avif|bmp|gif|ico|jpe?g|png|svg|webp)(\?.*)?$/i.test(raw)
  )
}

/**
 * Returns the first renderable URL-like value on a populated media object, ignoring fallback placeholders.
 */
export function getRenderableMediaUrl(media: any): string | null {
  if (!media) return null
  if (typeof media === 'string') {
    const trimmed = media.trim()
    return isRenderableMediaUrl(trimmed) ? trimmed : null
  }
  if (typeof media !== 'object') return null

  const candidateUrls = [
    media.url,
    media.thumbnailURL,
    media.sizes?.thumbnail?.url,
    media.sizes?.card?.url,
  ]
  for (const candidate of candidateUrls) {
    if (typeof candidate === 'string' && isRenderableMediaUrl(candidate)) {
      return candidate.trim()
    }
  }
  return null
}

function isRenderableMediaObject(media: any): boolean {
  if (!media || typeof media !== 'object' || (media as any)._unpopulatedRef) return false
  if (getRenderableMediaUrl(media)) return true
  if (typeof media.filename === 'string' && media.filename.trim().length > 0) return true
  return false
}

/**
 * Picks the first renderable media object or URL from candidate sources,
 * filtering out unpopulated IDs and placeholder fallbacks.
 */
export function resolveRenderableMedia(...sources: any[]): any {
  for (const source of sources) {
    if (!source) continue
    if (typeof source === 'string') {
      const url = getRenderableMediaUrl(source)
      if (url) return url
      continue
    }
    const items = extractMediaList(source)
    for (const item of items) {
      if (isRenderableMediaObject(item)) {
        return item
      }
    }
  }
  return null
}

/**
 * Computes a stable identity string for a renderable media reference so stores can compare
 * whether a thumbnail actually changed without object-reference churn.
 */
export function getRenderableMediaIdentity(media: any): string | null {
  const resolved = resolveRenderableMedia(media)
  if (!resolved) return null
  const url = getRenderableMediaUrl(resolved) || ''
  const key = getMediaKey(resolved) || ''
  if (!url && !key) return null
  return `${key}|${url}`
}

function normalizeUrlKeys(rawUrl: string): string[] {
  const trimmed = rawUrl.trim()
  if (!trimmed) return []
  const keys = [`url:${trimmed}`]
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.pathname && parsed.pathname !== '/') {
        keys.push(`path:${parsed.pathname}${parsed.search || ''}`)
      }
    } catch {
      // Ignore malformed URL
    }
  } else if (trimmed.startsWith('/')) {
    keys.push(`path:${trimmed}`)
  }
  return keys
}

/**
 * Extracts all identifying keys (ID, URL, pathname, fallback thumbnailURL/filename)
 * so the same media asset matches regardless of object shape or origin prefix.
 */
function collectMediaLookupKeys(media: any): string[] {
  if (!media) return []
  if (typeof media === 'string') {
    const trimmed = media.trim()
    if (!trimmed) return []
    return isMediaUrlOrFilename(trimmed) ? normalizeUrlKeys(trimmed) : [`id:${trimmed}`]
  }
  if (typeof media === 'number') return [`id:${String(media)}`]
  if (typeof media === 'object') {
    const keys: string[] = []
    if (media.id != null) {
      const idStr = String(media.id).trim()
      if (idStr) keys.push(`id:${idStr}`)
    }
    if (media._id != null) {
      const oidStr = String(media._id).trim()
      if (oidStr && !keys.includes(`id:${oidStr}`)) keys.push(`id:${oidStr}`)
    }
    const hasUrl = typeof media.url === 'string' && media.url.trim().length > 0
    if (hasUrl) {
      for (const uk of normalizeUrlKeys(media.url)) {
        if (!keys.includes(uk)) keys.push(uk)
      }
    } else if (typeof media.thumbnailURL === 'string' && media.thumbnailURL.trim()) {
      for (const tk of normalizeUrlKeys(media.thumbnailURL)) {
        if (!keys.includes(tk)) keys.push(tk)
      }
    }
    if (keys.length === 0 && typeof media.filename === 'string' && media.filename.trim()) {
      keys.push(`file:${media.filename.trim()}`)
    }
    return keys
  }
  return []
}

/**
 * Extracts a unique deduplication key from a media object, string URL, or numeric ID.
 */
export function getMediaKey(media: any): string | null {
  if (!media) return null
  if (typeof media === 'string') return media.trim()
  if (typeof media === 'number') return String(media)
  if (typeof media === 'object') {
    if (media.id != null) return String(media.id)
    if (media._id != null) return String(media._id)
    if (typeof media.url === 'string' && media.url.trim()) return media.url.trim()
    if (typeof media.thumbnailURL === 'string' && media.thumbnailURL.trim()) {
      return media.thumbnailURL.trim()
    }
    if (typeof media.filename === 'string' && media.filename.trim()) {
      return media.filename.trim()
    }
  }
  return null
}

/**
 * Recursively extracts valid media objects from a source (single object, array, or { docs: [...] }).
 */
export function extractMediaList(source: any): ProductCarouselItem[] {
  if (!source) return []
  if (Array.isArray(source)) {
    return source.flatMap(extractMediaList)
  }
  if (typeof source === 'object' && Array.isArray(source?.docs)) {
    return source.docs.flatMap(extractMediaList)
  }
  if (typeof source === 'object') {
    if (
      source.value != null &&
      source.id == null &&
      source._id == null &&
      source.url == null &&
      source.filename == null
    ) {
      return extractMediaList(source.value)
    }
    return [source as ProductCarouselItem]
  }
  if (typeof source === 'string' && source.trim()) {
    const trimmed = source.trim()
    if (isMediaUrlOrFilename(trimmed)) {
      return [{ url: trimmed }]
    }
    // Unpopulated bare media ID: allowed only to match an existing slide in the gallery
    return [{ id: trimmed, _unpopulatedRef: true }]
  }
  if (typeof source === 'number' && Number.isFinite(source)) {
    return [{ id: String(source), _unpopulatedRef: true }]
  }
  return []
}

/**
 * Builds the combined list of product carousel images including:
 * 1. Product primary thumbnail
 * 2. Product gallery & additional images
 * 3. Variation image (`variant.image`) for each variation ONLY if not already in the product gallery
 *
 * Automatically deduplicates matching images (by ID, `_id`, URL, or pathname) and
 * maps each variant ID to the corresponding slide index in the gallery carousel.
 */
export function buildProductCarouselImages(
  product: any,
  variants?: any[] | null,
): {
  allImages: ProductCarouselItem[]
  variantImageMap: Record<string, number>
  imageVariantMap: Record<number, string | number>
} {
  const images: ProductCarouselItem[] = []
  const keyToSlideIndex = new Map<string, number>()
  const variantImageMap: Record<string, number> = {}
  const imageVariantMap: Record<number, string | number> = {}

  const addMedia = (
    mediaSource: any,
    variantId?: string | number | null,
    variantTitle?: string | null,
  ): number => {
    const items = extractMediaList(mediaSource)
    let firstIdx = -1

    for (const item of items) {
      const keys = collectMediaLookupKeys(item)
      let existingIdx: number | undefined
      for (const k of keys) {
        const hit = keyToSlideIndex.get(k)
        if (hit !== undefined) {
          existingIdx = hit
          break
        }
      }

      if (existingIdx !== undefined) {
        // Image already exists in the product gallery; point variant to that existing slide
        if (firstIdx === -1) firstIdx = existingIdx
        if (variantId != null) {
          if (variantImageMap[String(variantId)] === undefined) {
            variantImageMap[String(variantId)] = existingIdx
          }
          if (imageVariantMap[existingIdx] === undefined) {
            imageVariantMap[existingIdx] = variantId
          }
        }
        continue
      }

      // Unpopulated bare media ID or placeholder: reject for direct rendering
      if ((item as any)._unpopulatedRef) {
        continue
      }

      const newIdx = images.length
      for (const k of keys) {
        if (!keyToSlideIndex.has(k)) {
          keyToSlideIndex.set(k, newIdx)
        }
      }

      const carouselItem: ProductCarouselItem = {
        ...item,
        variantId: variantId ?? item.variantId ?? null,
        variantTitle: variantTitle ?? item.variantTitle ?? null,
      }
      images.push(carouselItem)

      if (firstIdx === -1) firstIdx = newIdx
      if (variantId != null) {
        if (variantImageMap[String(variantId)] === undefined) {
          variantImageMap[String(variantId)] = newIdx
        }
        if (imageVariantMap[newIdx] === undefined) {
          imageVariantMap[newIdx] = variantId
        }
      }
    }

    return firstIdx
  }

  // 1. Add product gallery & images (thumbnail is intentionally excluded from the UI gallery)
  const gallery = Array.isArray(product?.gallery)
    ? product.gallery
    : Array.isArray((product?.gallery as any)?.docs)
      ? (product.gallery as any).docs
      : []
  if (gallery.length > 0) {
    addMedia(gallery)
  }

  const prodImages = Array.isArray(product?.images)
    ? product.images
    : Array.isArray((product?.images as any)?.docs)
      ? (product.images as any).docs
      : []
  if (prodImages.length > 0) {
    addMedia(prodImages)
  }

  // 2. Add each variation's image (`variant.image`)
  const variantsList: any[] = Array.isArray(variants)
    ? variants
    : Array.isArray((variants as any)?.docs)
      ? (variants as any).docs
      : Array.isArray(product?.variants)
        ? product.variants
        : Array.isArray((product?.variants as any)?.docs)
          ? (product.variants as any).docs
          : []

  if (variantsList.length > 0) {
    for (const v of variantsList) {
      if (!v || typeof v !== 'object') continue
      const vId = v.id
      const vTitle = typeof v.title === 'string' ? v.title : null

      if (v.image) {
        addMedia(v.image, vId, vTitle)
      }
    }
  }

  return { allImages: images, variantImageMap, imageVariantMap }
}
