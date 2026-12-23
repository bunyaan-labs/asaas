import type { PayloadRequest, CollectionSlug } from 'payload'
import { getServerSideURL, getClientSideURL } from './getURL'
import canUseDOM from './canUseDOM'
import { getPageUrls, invalidatePageUrlsCache } from '../services/pageUrls.service'

// Re-export so callers that previously relied on the internal cache invalidation can use the
// shared service cache instead.
export { invalidatePageUrlsCache }

// Canonical defaults used as fallback on the client side and when the service is unavailable.
const collectionPrefixMap: Partial<Record<CollectionSlug | string, string>> = {
  posts: '/posts',
  pages: '',
  products: '/products',
  services: '/services',
}

type Props = {
  collection: keyof typeof collectionPrefixMap | string
  slug?: string | Record<string, string> | null
  req?: PayloadRequest | Request | any
}

export const generatePreviewPath = async ({
  collection,
  slug,
  req,
}: Props): Promise<string | null> => {
  // Allow empty strings, e.g. for the homepage
  if (slug === undefined || slug === null) {
    return null
  }

  // Handle localized slug object (e.g. { en: 'about', ar: 'من-نحن' }) safely
  const rawSlug =
    typeof slug === 'object' && slug !== null
      ? (slug as any).en || (slug as any).ar || Object.values(slug)[0] || ''
      : String(slug)

  // Encode to support slugs with special characters (e.g. Arabic, symbols)
  const encodedSlug = encodeURIComponent(rawSlug)

  // Default prefix fallback from collectionPrefixMap
  let prefix =
    collectionPrefixMap[collection] !== undefined
      ? collectionPrefixMap[collection]!
      : `/${collection}`

  if (collection === 'pages') {
    prefix = ''
  } else if (!canUseDOM) {
    // Server-side: prefer request-scoped Payload settings when available so dynamic
    // collection slugs reflect the caller's request context, then fall back to pageUrls.service.
    let resolvedFromReq = false
    if (req?.payload && typeof req.payload.findGlobal === 'function') {
      try {
        const settings = await req.payload.findGlobal({
          slug: 'settings',
          overrideAccess: true,
        })
        if (settings) {
          if (collection === 'products' && settings.productsSlug) {
            prefix = `/${String(settings.productsSlug).replace(/^\/+|\/+$/g, '')}`
            resolvedFromReq = true
          } else if (collection === 'services' && settings.servicesSlug) {
            prefix = `/${String(settings.servicesSlug).replace(/^\/+|\/+$/g, '')}`
            resolvedFromReq = true
          } else if (collection === 'posts' && settings.postsSlug) {
            prefix = `/${String(settings.postsSlug).replace(/^\/+|\/+$/g, '')}`
            resolvedFromReq = true
          }
        }
      } catch {
        // Fall through to getPageUrls()
      }
    }

    if (!resolvedFromReq) {
      try {
        const urls = await getPageUrls()
        if (collection === 'products') {
          prefix = urls.products
        } else if (collection === 'services') {
          prefix = urls.services
        } else if (collection === 'posts') {
          prefix = urls.posts
        }
      } catch {
        // Fallback to collectionPrefixMap defaults (already set above)
      }
    }
  }
  // Client-side: collectionPrefixMap defaults are used as-is

  // For pages, if slug is 'home' or empty, path points to '/'
  const path =
    collection === 'pages' && (rawSlug === 'home' || rawSlug === '')
      ? '/'
      : `${prefix}/${encodedSlug}`

  const encodedParams = new URLSearchParams({
    slug: encodedSlug,
    collection,
    path,
    previewSecret: process.env.PREVIEW_SECRET || '',
  })

  // Resolve base URL dynamically:
  // 1. In browser environment (DOM) -> use window.location.origin
  // 2. On server with req -> resolve from incoming request headers/host
  // 3. Fallback -> getServerSideURL()
  const baseUrl = canUseDOM ? getClientSideURL() : getServerSideURL(req)

  const previewPath = `/api/preview?${encodedParams.toString()}`

  if (baseUrl) {
    return `${baseUrl.replace(/\/+$/, '')}${previewPath}`
  }

  return previewPath
}
