import 'only-server'
import type { Endpoint, PayloadRequest, Payload, Where } from 'payload'
import fs from 'fs'
import path from 'path'
import { unstable_cache } from 'next/cache'
import { adminOrEditor, getServerSideURL } from '@/core'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { SELLABLE_PRODUCT_WHERE } from '../../ecommerce/utils/sellable'

// ─── Types ───────────────────────────────────────────────────────────────────

export type SitemapChangeFrequency =
  | 'always'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'never'

export interface SitemapItem {
  loc: string
  lastmod?: string
  changefreq?: SitemapChangeFrequency
  priority?: number
}

export interface AsaasSitemapOptions {
  siteUrl?: string
  defaultRoutes?: string[]
  excludeSlugs?: {
    pages?: string[]
    posts?: string[]
    [collection: string]: string[] | undefined
  }
  cacheTags?: {
    pages?: string
    posts?: string
    [collection: string]: string | undefined
  }
  defaultPriority?: {
    home?: number
    pages?: number
    posts?: number
    [collection: string]: number | undefined
  }
}

export interface PagesSitemapOptions {
  payload?: Payload
  req?: Request | PayloadRequest
  siteUrl?: string
  bypassCache?: boolean
  defaultRoutes?: string[]
  excludeSlugs?: string[]
  tag?: string
  priority?: number
  homePriority?: number
  changefreq?: SitemapChangeFrequency
}

export interface PostsSitemapOptions {
  payload?: Payload
  req?: Request | PayloadRequest
  siteUrl?: string
  bypassCache?: boolean
  pathPrefix?: string
  excludeSlugs?: string[]
  tag?: string
  priority?: number
  changefreq?: SitemapChangeFrequency
}

export interface CollectionSitemapOptions {
  collection: string
  payload?: Payload
  req?: Request | PayloadRequest
  siteUrl?: string
  bypassCache?: boolean
  pathPrefix?: string
  slugField?: string
  resolveLoc?: (doc: any, siteUrl: string) => string
  where?: Where
  overrideAccess?: boolean
  draft?: boolean
  limit?: number
  tag?: string
  priority?: number
  changefreq?: SitemapChangeFrequency
  excludeSlugs?: string[]
}

export interface AsaasMetadataSitemapOptions {
  siteUrl?: string
  extraEntries?: Array<{
    url: string
    lastModified?: string | Date
    changeFrequency?: SitemapChangeFrequency
    priority?: number
  }>
}

export interface AsaasRobotsOptions {
  siteUrl?: string
  disallow?: string[]
  allow?: string
  sitemaps?: string[]
  userAgent?: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ENV_NEXT_PUBLIC_SERVER_URL_KEY = ['NEXT_PUBLIC', 'SERVER_URL'].join('_')
const ENV_PAYLOAD_PUBLIC_SERVER_URL_KEY = ['PAYLOAD_PUBLIC', 'SERVER_URL'].join('_')

function normalizeSiteUrl(url?: string | null): string {
  return url
    ? url
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .replace(/\/+$/, '')
    : ''
}

function readEnvVarFromDotEnv(key: string): string {
  try {
    const envPath = path.join(process.cwd(), '.env')
    if (!fs.existsSync(envPath)) return ''
    const content = fs.readFileSync(envPath, 'utf8')
    const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*(.+)$`, 'm'))
    if (!match?.[1]) return ''
    const rawValue = match[1].replace(/\s+#.*$/, '').trim()
    return normalizeSiteUrl(rawValue)
  } catch {
    return ''
  }
}

/**
 * Resolves the canonical base URL for all sitemap and robots outputs.
 * Reads `NEXT_PUBLIC_SERVER_URL` dynamically at runtime so Next.js compile-time
 * env inlining never replaces it with stale build-time values or `localhost:3000`.
 */
export function resolveSitemapSiteUrl(explicitSiteUrl?: string, req?: any): string {
  const explicit = normalizeSiteUrl(explicitSiteUrl)
  if (explicit) return explicit

  const envNextPublicUrl = normalizeSiteUrl(
    process.env[ENV_NEXT_PUBLIC_SERVER_URL_KEY] || process.env.NEXT_PUBLIC_SERVER_URL,
  )
  if (envNextPublicUrl) return envNextPublicUrl

  const dotEnvUrl = readEnvVarFromDotEnv(ENV_NEXT_PUBLIC_SERVER_URL_KEY)
  if (dotEnvUrl) return dotEnvUrl

  const envPayloadPublicUrl = normalizeSiteUrl(process.env[ENV_PAYLOAD_PUBLIC_SERVER_URL_KEY])
  if (envPayloadPublicUrl) return envPayloadPublicUrl

  return normalizeSiteUrl(getServerSideURL(req))
}

export function getSitemapPluginOptions(payload?: Payload): AsaasSitemapOptions {
  if (!payload?.config?.custom) return {}
  return (payload.config.custom as any)?.sitemapOptions || {}
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '&':
        return '&amp;'
      case "'":
        return '&apos;'
      case '"':
        return '&quot;'
      default:
        return c
    }
  })
}

// ─── XML Serializer ──────────────────────────────────────────────────────────

export function renderSitemapXml(items: SitemapItem[], customHeaders?: HeadersInit): Response {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`

  for (const item of items) {
    if (!item?.loc) continue
    xml += '  <url>\n'
    xml += `    <loc>${escapeXml(item.loc)}</loc>\n`
    if (item.lastmod) {
      xml += `    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n`
    }
    if (item.changefreq) {
      xml += `    <changefreq>${escapeXml(item.changefreq)}</changefreq>\n`
    }
    if (typeof item.priority === 'number') {
      xml += `    <priority>${item.priority.toFixed(1)}</priority>\n`
    }
    xml += '  </url>\n'
  }

  xml += '</urlset>'

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200',
      ...(customHeaders || {}),
    },
  })
}

export function renderSitemapIndexXml(sitemaps: string[], customHeaders?: HeadersInit): Response {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`

  for (const sitemap of sitemaps) {
    xml += '  <sitemap>\n'
    xml += `    <loc>${escapeXml(sitemap)}</loc>\n`
    xml += `    <lastmod>${new Date().toISOString()}</lastmod>\n`
    xml += '  </sitemap>\n'
  }

  xml += '</sitemapindex>'

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200',
      ...(customHeaders || {}),
    },
  })
}

// ─── Data Fetchers (Cached with Next.js unstable_cache with CLI fallback) ───

function safeCachedFetcher<T>(
  fetcher: () => Promise<T>,
  keyParts: string[],
  options?: { tags?: string[]; revalidate?: number | false },
): () => Promise<T> {
  return async () => {
    try {
      return await unstable_cache(fetcher, keyParts, options)()
    } catch (err: any) {
      if (String(err?.message || err).includes('incrementalCache')) {
        return await fetcher()
      }
      throw err
    }
  }
}

export async function getPagesSitemap(options: PagesSitemapOptions = {}): Promise<SitemapItem[]> {
  const payload = options.payload || (await getResolvedPayload())
  const pluginOpts = getSitemapPluginOptions(payload)
  const tag = options.tag || pluginOpts.cacheTags?.pages || 'pages-sitemap'
  const siteUrl = resolveSitemapSiteUrl(options.siteUrl || pluginOpts.siteUrl, options.req)

  const runFetch = async () => {
    const dateFallback = new Date().toISOString()

    const results = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 1000,
      pagination: false,
      where: {
        _status: {
          equals: 'published',
        },
      },
      select: {
        slug: true,
        updatedAt: true,
      },
    })

    const defaultRoutes = options.defaultRoutes ?? pluginOpts.defaultRoutes ?? ['/search', '/posts']
    const defaultSitemap: SitemapItem[] = defaultRoutes.map((route) => ({
      loc: `${siteUrl}${route.startsWith('/') ? route : `/${route}`}`,
      lastmod: dateFallback,
      changefreq: 'weekly',
      priority: 0.5,
    }))

    const excludeSet = new Set([
      ...(options.excludeSlugs || []),
      ...(pluginOpts.excludeSlugs?.pages || []),
    ])

    const pagesSitemap: SitemapItem[] = (results.docs || [])
      .filter((page: any) => Boolean(page?.slug) && !excludeSet.has(page.slug))
      .map((page: any) => {
        const isHome = page.slug === 'home'
        return {
          loc: isHome ? `${siteUrl}/` : `${siteUrl}/${page.slug}`,
          lastmod: page.updatedAt ? new Date(page.updatedAt).toISOString() : dateFallback,
          changefreq: isHome ? 'daily' : options.changefreq || 'weekly',
          priority: isHome
            ? (options.homePriority ?? pluginOpts.defaultPriority?.home ?? 1.0)
            : (options.priority ?? pluginOpts.defaultPriority?.pages ?? 0.8),
        }
      })

    return [...defaultSitemap, ...pagesSitemap]
  }

  if (options.bypassCache) {
    return runFetch()
  }

  return safeCachedFetcher(runFetch, [tag, siteUrl], {
    tags: [tag],
  })()
}

export async function getPostsSitemap(options: PostsSitemapOptions = {}): Promise<SitemapItem[]> {
  const payload = options.payload || (await getResolvedPayload())
  const pluginOpts = getSitemapPluginOptions(payload)
  const tag = options.tag || pluginOpts.cacheTags?.posts || 'posts-sitemap'
  const siteUrl = resolveSitemapSiteUrl(options.siteUrl || pluginOpts.siteUrl, options.req)

  const runFetch = async () => {
    const dateFallback = new Date().toISOString()
    const pathPrefix = (options.pathPrefix || '/posts').replace(/\/$/, '')

    const results = await payload.find({
      collection: 'posts',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 1000,
      pagination: false,
      where: {
        _status: {
          equals: 'published',
        },
      },
      select: {
        slug: true,
        updatedAt: true,
      },
    })

    const excludeSet = new Set([
      ...(options.excludeSlugs || []),
      ...(pluginOpts.excludeSlugs?.posts || []),
    ])

    return (results.docs || [])
      .filter((post: any) => Boolean(post?.slug) && !excludeSet.has(post.slug))
      .map((post: any) => ({
        loc: `${siteUrl}${pathPrefix}/${post.slug}`,
        lastmod: post.updatedAt ? new Date(post.updatedAt).toISOString() : dateFallback,
        changefreq: options.changefreq || 'daily',
        priority: options.priority ?? pluginOpts.defaultPriority?.posts ?? 0.8,
      }))
  }

  if (options.bypassCache) {
    return runFetch()
  }

  return safeCachedFetcher(runFetch, [tag, siteUrl], {
    tags: [tag],
  })()
}

export async function getCollectionSitemap(
  options: CollectionSitemapOptions,
): Promise<SitemapItem[]> {
  const payload = options.payload || (await getResolvedPayload())
  const pluginOpts = getSitemapPluginOptions(payload)
  const tag =
    options.tag || pluginOpts.cacheTags?.[options.collection] || `${options.collection}-sitemap`
  const siteUrl = resolveSitemapSiteUrl(options.siteUrl || pluginOpts.siteUrl, options.req)

  const runFetch = async () => {
    const dateFallback = new Date().toISOString()
    const slugField = options.slugField || 'slug'
    const pathPrefix = options.pathPrefix
      ? options.pathPrefix.replace(/\/$/, '')
      : `/${options.collection}`

    const where =
      options.where ||
      (options.collection === 'products'
        ? {
            and: [
              {
                _status: {
                  equals: 'published',
                },
              },
              SELLABLE_PRODUCT_WHERE,
            ],
          }
        : {
            _status: {
              equals: 'published',
            },
          })

    const results = await payload.find({
      collection: options.collection as any,
      overrideAccess: options.overrideAccess ?? false,
      draft: options.draft ?? false,
      depth: 0,
      limit: options.limit ?? 1000,
      pagination: false,
      where,
      select: {
        [slugField]: true,
        updatedAt: true,
      },
    })

    const excludeSet = new Set([
      ...(options.excludeSlugs || []),
      ...(pluginOpts.excludeSlugs?.[options.collection] || []),
    ])

    return (results.docs || [])
      .filter((doc: any) => Boolean(doc?.[slugField]) && !excludeSet.has(doc[slugField]))
      .map((doc: any) => {
        const loc = options.resolveLoc
          ? options.resolveLoc(doc, siteUrl)
          : `${siteUrl}${pathPrefix}/${doc[slugField]}`

        return {
          loc,
          lastmod: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : dateFallback,
          changefreq: options.changefreq || 'weekly',
          priority: options.priority ?? pluginOpts.defaultPriority?.[options.collection] ?? 0.7,
        }
      })
  }

  if (options.bypassCache) {
    return runFetch()
  }

  return safeCachedFetcher(runFetch, [tag, siteUrl], {
    tags: [tag],
  })()
}

// ─── Route Handlers for Next.js App Router ───────────────────────────────────

export function createSitemapRouteHandler(
  itemsOrGetter:
    | SitemapItem[]
    | ((req?: Request) => Promise<SitemapItem[]>)
    | CollectionSitemapOptions,
  customHeaders?: HeadersInit,
) {
  return async function GET(req?: Request): Promise<Response> {
    try {
      let items: SitemapItem[]
      if (typeof itemsOrGetter === 'function') {
        items = await itemsOrGetter(req)
      } else if (Array.isArray(itemsOrGetter)) {
        items = itemsOrGetter
      } else {
        items = await getCollectionSitemap(itemsOrGetter)
      }
      return renderSitemapXml(items, customHeaders)
    } catch (error) {
      console.error('[Asaas Sitemap] Failed to render sitemap:', error)
      return renderSitemapXml([], customHeaders)
    }
  }
}

/**
 * Next.js Route Handler for `pages-sitemap.xml/route.ts`.
 *
 * Can be used as a direct handler or as a factory with custom options:
 *
 * ```ts
 * // Direct:
 * export const GET = pagesSitemapHandler
 *
 * // Or with custom options:
 * export const GET = pagesSitemapHandler({ defaultRoutes: ['/pricing', '/contact'] })
 * ```
 */
export function pagesSitemapHandler(optionsOrRequest?: PagesSitemapOptions | Request): any {
  if (
    optionsOrRequest &&
    typeof (optionsOrRequest as any).url === 'string' &&
    typeof (optionsOrRequest as any).headers?.get === 'function'
  ) {
    const req = optionsOrRequest as Request
    return (async () => {
      const items = await getPagesSitemap({ req })
      return renderSitemapXml(items)
    })()
  }

  const options = optionsOrRequest as PagesSitemapOptions | undefined
  return async function GET(req?: Request): Promise<Response> {
    try {
      const items = await getPagesSitemap({ ...options, req })
      return renderSitemapXml(items)
    } catch (error) {
      console.error('[Asaas Sitemap] Failed to render pages sitemap:', error)
      return renderSitemapXml([])
    }
  }
}

/**
 * Next.js Route Handler for `posts-sitemap.xml/route.ts`.
 *
 * Can be used as a direct handler or as a factory with custom options:
 *
 * ```ts
 * // Direct:
 * export const GET = postsSitemapHandler
 *
 * // Or with custom options:
 * export const GET = postsSitemapHandler({ pathPrefix: '/articles' })
 * ```
 */
export function postsSitemapHandler(optionsOrRequest?: PostsSitemapOptions | Request): any {
  if (
    optionsOrRequest &&
    typeof (optionsOrRequest as any).url === 'string' &&
    typeof (optionsOrRequest as any).headers?.get === 'function'
  ) {
    const req = optionsOrRequest as Request
    return (async () => {
      const items = await getPostsSitemap({ req })
      return renderSitemapXml(items)
    })()
  }

  const options = optionsOrRequest as PostsSitemapOptions | undefined
  return async function GET(req?: Request): Promise<Response> {
    try {
      const items = await getPostsSitemap({ ...options, req })
      return renderSitemapXml(items)
    } catch (error) {
      console.error('[Asaas Sitemap] Failed to render posts sitemap:', error)
      return renderSitemapXml([])
    }
  }
}

/**
 * Next.js Route Handler for a sitemap index (e.g. `/sitemap.xml/route.ts`).
 */
export function createSitemapIndexRouteHandler(
  sitemapsOrGetter?: string[] | ((req?: Request) => Promise<string[]>),
  customHeaders?: HeadersInit,
) {
  return async function GET(req?: Request): Promise<Response> {
    try {
      const siteUrl = resolveSitemapSiteUrl(undefined, req)
      const defaultSitemaps = [`${siteUrl}/pages-sitemap.xml`, `${siteUrl}/posts-sitemap.xml`]

      let sitemaps: string[]
      if (typeof sitemapsOrGetter === 'function') {
        sitemaps = await sitemapsOrGetter(req)
      } else if (Array.isArray(sitemapsOrGetter)) {
        sitemaps = sitemapsOrGetter
      } else {
        sitemaps = defaultSitemaps
      }

      return renderSitemapIndexXml(sitemaps, customHeaders)
    } catch (error) {
      console.error('[Asaas Sitemap] Failed to render sitemap index:', error)
      return renderSitemapIndexXml([])
    }
  }
}

// ─── Native Next.js Metadata Route Helpers ───────────────────────────────────

/**
 * Helper for Next.js metadata route `src/app/sitemap.ts`.
 *
 * ```ts
 * import { getAsaasSitemap } from '@bunyaan/asaas/server'
 * export default getAsaasSitemap()
 * ```
 */
export function getAsaasSitemap(options: AsaasMetadataSitemapOptions = {}) {
  return function sitemap(): any[] {
    const siteUrl = resolveSitemapSiteUrl(options.siteUrl)
    const now = new Date()

    const defaultEntries = [
      {
        url: `${siteUrl}/`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 1.0,
      },
      {
        url: `${siteUrl}/posts`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.8,
      },
      {
        url: `${siteUrl}/search`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.5,
      },
    ]

    return [...defaultEntries, ...(options.extraEntries || [])]
  }
}

/**
 * Helper for Next.js metadata route `src/app/robots.ts`.
 *
 * ```ts
 * import { getAsaasRobots } from '@bunyaan/asaas/server'
 * export default getAsaasRobots()
 * ```
 */
export function getAsaasRobots(options: AsaasRobotsOptions = {}) {
  const baseUrl = resolveSitemapSiteUrl(options.siteUrl)

  return {
    rules: [
      {
        userAgent: options.userAgent || '*',
        allow: options.allow || '/',
        disallow: options.disallow || ['/admin/', '/api/', '/my-account/', '/my-profile', '/account/', '/profile'],
      },
    ],
    sitemap: options.sitemaps || [`${baseUrl}/pages-sitemap.xml`, `${baseUrl}/posts-sitemap.xml`],
  }
}

// ─── Physical Sitemap Generator (File System) ───────────────────────────────

export const generateSitemap = async (payload: Payload, req?: PayloadRequest | Request) => {
  const SITE_URL = resolveSitemapSiteUrl(undefined, req)

  // 1. Get Pages & Posts from unified sitemap functions (bypass cache so published changes and live env URLs apply immediately)
  const pages = await getPagesSitemap({ payload, req, siteUrl: SITE_URL, bypassCache: true })
  const posts = await getPostsSitemap({ payload, req, siteUrl: SITE_URL, bypassCache: true })

  // 2. Scan Next.js App directory for filesystem routes
  const appDir = path.join(process.cwd(), 'src', 'app', '(frontend)')
  const routes: string[] = []

  function scanDir(dir: string, currentRoute: string) {
    if (fs.existsSync(path.join(dir, 'page.tsx')) || fs.existsSync(path.join(dir, 'page.js'))) {
      const routePath = currentRoute === '' ? '/' : currentRoute
      routes.push(routePath)
    }
    if (fs.existsSync(dir)) {
      const entries = fs.readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const name = entry.name
          if (name.startsWith('[') || name === 'api' || name === 'next' || name === '.next') {
            continue
          }
          const isRouteGroup = name.startsWith('(') && name.endsWith(')')
          const newRoute = isRouteGroup
            ? currentRoute
            : currentRoute === ''
              ? `/${name}`
              : `${currentRoute}/${name}`
          scanDir(path.join(dir, name), newRoute)
        }
      }
    }
  }

  if (fs.existsSync(appDir)) {
    scanDir(appDir, '')
  }

  const appRoutes = routes.map((route) => ({
    loc: `${SITE_URL}${route === '/' ? '' : route}`,
    lastmod: new Date().toISOString(),
  }))

  // Merge and deduplicate by URL
  const allUrls = new Map<string, string>()
  for (const item of appRoutes) {
    allUrls.set(item.loc, item.lastmod)
  }
  for (const item of pages) {
    if (item.loc) allUrls.set(item.loc, item.lastmod || new Date().toISOString())
  }
  for (const item of posts) {
    if (item.loc) allUrls.set(item.loc, item.lastmod || new Date().toISOString())
  }

  // Generate XML
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
  for (const [url, lastmod] of allUrls.entries()) {
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n  </url>\n`
  }
  xml += `</urlset>`

  // Write to public/sitemap.xml
  const publicDir = path.join(process.cwd(), 'public')
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true })
  }

  const sitemapPath = path.join(publicDir, 'sitemap.xml')
  fs.writeFileSync(sitemapPath, xml)

  return fs.statSync(sitemapPath)
}

// ─── Payload Hooks ──────────────────────────────────────────────────────────

import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

export const generateSitemapHookAfterChange: CollectionAfterChangeHook = ({ req }) => {
  const { payload } = req
  // Fire and forget
  generateSitemap(payload, req).catch((err) => {
    payload.logger.error(`Failed to generate sitemap: ${err}`)
  })
}

export const generateSitemapHookAfterDelete: CollectionAfterDeleteHook = ({ req }) => {
  const { payload } = req
  // Fire and forget
  generateSitemap(payload, req).catch((err) => {
    payload.logger.error(`Failed to generate sitemap: ${err}`)
  })
}

// ─── Admin Endpoints ────────────────────────────────────────────────────────

export const sitemapStatusEndpoint: Endpoint = {
  path: '/sitemap/status',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const user = (req as unknown as { user?: unknown }).user

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!adminOrEditor({ req } as any)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const publicDir = path.join(process.cwd(), 'public')
    const sitemapPath = path.join(publicDir, 'sitemap.xml')

    if (fs.existsSync(sitemapPath)) {
      const stats = fs.statSync(sitemapPath)
      return new Response(
        JSON.stringify({ exists: true, lastGenerated: stats.mtime.toISOString() }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    }

    return new Response(JSON.stringify({ exists: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}

export const generateSitemapEndpoint: Endpoint = {
  path: '/sitemap/generate',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const { payload } = req
    const user = (req as unknown as { user?: unknown }).user

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!adminOrEditor({ req } as any)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    try {
      const stats = await generateSitemap(payload, req)

      return new Response(
        JSON.stringify({ success: true, lastGenerated: stats.mtime.toISOString() }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    } catch (error: any) {
      return new Response(JSON.stringify({ error: error?.message || 'Error generating sitemap' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  },
}
