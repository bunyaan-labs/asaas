import type { Endpoint } from 'payload'
import { assertSafeOutboundUrl } from '../../security/ssrf'
import { getMultisitesOptions, isHubSuperAdmin } from '../../utils/config'
import { getManagedSiteDecrypted } from '../services/spokeClient'

const PREVIEW_CACHE_TTL_MS = 300_000
const PREVIEW_CACHE_MAX_ENTRIES = 100
const MAX_PREVIEW_HTML_BYTES = 1_500_000
const MAX_PREVIEW_REDIRECTS = 3
const PREVIEW_FETCH_TIMEOUT_MS = 12_000

const MAX_PREVIEW_STYLESHEETS = 16
const MAX_SINGLE_CSS_BYTES = 750_000
const MAX_TOTAL_CSS_BYTES = 2_500_000
const CSS_FETCH_TIMEOUT_MS = 8_000
const MAX_CSS_REDIRECTS = 2
const CSS_FETCH_CONCURRENCY = 6

export const STRICT_PREVIEW_CSP =
  "default-src 'none'; img-src * data: blob:; style-src * 'unsafe-inline'; font-src * data:; media-src *; frame-ancestors 'self'; script-src 'none'; object-src 'none';"

interface CachedPreviewEntry {
  html: string
  expiresAt: number
}

const previewCache = new Map<string, CachedPreviewEntry>()

export function resetSitePreviewCache(): void {
  previewCache.clear()
}

function setCachedPreview(key: string, html: string): void {
  if (previewCache.has(key)) {
    previewCache.delete(key)
  } else if (previewCache.size >= PREVIEW_CACHE_MAX_ENTRIES) {
    const oldestKey = previewCache.keys().next().value
    if (oldestKey !== undefined) {
      previewCache.delete(oldestKey)
    }
  }
  previewCache.set(key, {
    html,
    expiresAt: Date.now() + PREVIEW_CACHE_TTL_MS,
  })
}

function getCachedPreview(key: string): string | null {
  const hit = previewCache.get(key)
  if (!hit) return null
  if (hit.expiresAt <= Date.now()) {
    previewCache.delete(key)
    return null
  }
  // Refresh LRU recency
  previewCache.delete(key)
  previewCache.set(key, hit)
  return hit.html
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function decodeHtmlAttrValue(val: string): string {
  return val
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
}

function parseHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const inner = tag.replace(/^<[a-z0-9:-]+/i, '').replace(/\/?>$/, '')
  const attrRe = /([a-z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gi
  let match: RegExpExecArray | null
  while ((match = attrRe.exec(inner)) !== null) {
    const name = match[1].toLowerCase()
    const rawVal = match[2] ?? match[3] ?? match[4] ?? ''
    attrs[name] = decodeHtmlAttrValue(rawVal)
  }
  return attrs
}

function promoteAndCleanStylesheetLink(tag: string): string {
  const attrs = parseHtmlAttributes(tag)
  const onload = attrs.onload || ''
  const relTokens = (attrs.rel || '').toLowerCase().split(/\s+/).filter(Boolean)
  let updated = tag

  if (attrs.media?.trim().toLowerCase() === 'print' && /\bmedia\b/i.test(onload)) {
    updated = updated.replace(/\bmedia\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/i, 'media="all"')
  }

  if (
    relTokens.includes('preload') &&
    attrs.as?.trim().toLowerCase() === 'style' &&
    /\bstylesheet\b/i.test(onload)
  ) {
    updated = updated.replace(/\brel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/i, 'rel="stylesheet"')
  }

  // Sandboxed iframes have an opaque null origin; crossorigin/integrity on fallback <link>
  // causes browsers to block stylesheet loading across ports/origins.
  updated = updated.replace(
    /\s+(?:crossorigin|integrity)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`/]+))?/gi,
    '',
  )

  return updated
}

/**
 * Strips scripts, frames, meta refresh/CSP overrides, inline event handlers,
 * and `javascript:` URIs from fetched homepage HTML, then injects a strict `<base>`
 * origin tag and read-only preview CSS so the page renders cleanly inside a 16:10 thumbnail.
 */
export function sanitizeHomepagePreviewHtml(rawHtml: string, baseOrigin: string): string {
  let html = String(rawHtml || '')

  // Remove executable / nested embedding elements
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
  html = html.replace(/<script\b[^>]*\/\s*>/gi, '')
  html = html.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '')
  html = html.replace(/<iframe\b[^>]*\/\s*>/gi, '')
  html = html.replace(/<object\b[^>]*>[\s\S]*?<\/object\s*>/gi, '')
  html = html.replace(/<embed\b[^>]*>/gi, '')
  html = html.replace(/<base\b[^>]*>/gi, '')
  html = html.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']?(?:refresh|content-security-policy)[^"'\s>]*["']?[^>]*>/gi,
    '',
  )

  // Promote deferred print-swap / preload+onload stylesheets before stripping onload=
  html = html.replace(/<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, promoteAndCleanStylesheetLink)

  // Strip inline event handlers and neutralize dangerous URIs within HTML tags only
  html = html.replace(/<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g, (tag) => {
    let cleaned = tag.replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi, '')
    cleaned = cleaned.replace(
      /\b(href|src|action|formaction|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript):[\s\S]*?\2/gi,
      '$1="#"',
    )
    cleaned = cleaned.replace(
      /\b(href|src|action|formaction|xlink:href)\s*=\s*(?:javascript|vbscript):[^\s/>]+/gi,
      '$1="#"',
    )
    return cleaned
  })

  // Ensure document defaults to light theme when InitTheme inline <script> is stripped
  if (/<html\b(?:[^>"']|"[^"]*"|'[^']*')*>/i.test(html)) {
    html = html.replace(/<html\b(?:[^>"']|"[^"]*"|'[^']*')*>/i, (tag) =>
      /\bdata-theme\s*=/i.test(tag) ? tag : tag.replace(/^<html\b/i, '<html data-theme="light"'),
    )
  }

  const cleanOrigin = baseOrigin.trim().replace(/\/+$/, '')
  const injection = `<base href="${escapeHtml(cleanOrigin)}/" target="_blank"><style id="multisites-preview-guard">html, body { pointer-events: none !important; overflow: hidden !important; user-select: none !important; } *, *::before, *::after { animation-duration: 0.001ms !important; animation-delay: 0ms !important; animation-iteration-count: 1 !important; transition: none !important; }</style>`

  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}${injection}`)
  }
  if (/<html\b(?:[^>"']|"[^"]*"|'[^']*')*>/i.test(html)) {
    return html.replace(
      /<html\b(?:[^>"']|"[^"]*"|'[^']*')*>/i,
      (match) => `${match}<head>${injection}</head>`,
    )
  }
  return `<!DOCTYPE html><html data-theme="light"><head>${injection}</head><body>${html}</body></html>`
}

/**
 * Rewrites relative CSS `url(...)` references against the fetched stylesheet URL and strips
 * directives or constructs that break or unsafely interact with inline `<style>` embedding.
 */
export function rewriteAndSanitizeCss(css: string, stylesheetUrl: string): string {
  let out = String(css || '')

  out = out.replace(/@charset\s+(?:"[^"]*"|'[^']*')\s*;?/gi, '')
  out = out.replace(/<\s*\/\s*style/gi, '\\3c /style')
  out = out.replace(/\bexpression\s*\(/gi, 'blocked-expression(')
  out = out.replace(/-moz-binding\b/gi, '-moz-blocked-binding')
  out = out.replace(/\bbehavior\s*:/gi, 'blocked-behavior:')

  out = out.replace(
    /(?<![a-zA-Z0-9_-])url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s"']+))\s*\)/gi,
    (match, dq: string | undefined, sq: string | undefined, uq: string | undefined) => {
      const rawRef = (dq ?? sq ?? uq ?? '').trim()
      if (!rawRef) return match
      if (/^(?:javascript|vbscript):/i.test(rawRef)) {
        return 'url("about:invalid")'
      }
      if (/^(?:data:|blob:|#|https?:\/\/|\/\/)/i.test(rawRef)) {
        return match
      }
      try {
        const resolved = new URL(rawRef, stylesheetUrl).toString()
        const safe = resolved.replace(/"/g, '%22')
        return `url("${safe}")`
      } catch {
        return match
      }
    },
  )

  return out
}

export function parseStylesheetLinkHeader(
  linkHeader: string | null | undefined,
  pageUrl: string,
): string[] {
  if (!linkHeader) return []
  const urls: string[] = []
  const entryRe = /<([^>]+)>([^,]*(?:"[^"]*"[^,]*)*)/g
  let match: RegExpExecArray | null

  while ((match = entryRe.exec(linkHeader)) !== null) {
    const rawHref = match[1].trim()
    const params = match[2] || ''
    if (!rawHref) continue

    const relMatch = /;\s*rel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;\s,]+))/i.exec(params)
    const relTokens = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)

    const asMatch = /;\s*as\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;\s,]+))/i.exec(params)
    const asVal = (asMatch?.[1] ?? asMatch?.[2] ?? asMatch?.[3] ?? '').toLowerCase()

    const mediaMatch = /;\s*media\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;\s,]+))/i.exec(params)
    const mediaVal = (mediaMatch?.[1] ?? mediaMatch?.[2] ?? mediaMatch?.[3] ?? '').toLowerCase()
    if (mediaVal === 'print') continue

    const isStyle =
      relTokens.includes('stylesheet') || (relTokens.includes('preload') && asVal === 'style')
    if (!isStyle) continue

    try {
      const resolved = new URL(rawHref, pageUrl)
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        urls.push(resolved.toString())
      }
    } catch {
      // Ignore malformed Link URLs
    }
  }

  return urls
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let totalBytes = 0
    let result = ''
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done || !value) break
        const remaining = maxBytes - totalBytes
        if (remaining <= 0) break
        const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value
        totalBytes += slice.byteLength
        result += decoder.decode(slice, { stream: true })
        if (totalBytes >= maxBytes) break
      }
      result += decoder.decode()
    } finally {
      reader.releaseLock?.()
    }
    return result
  }

  const text = await res.text()
  return text.slice(0, maxBytes)
}

function isAllowedCssResponse(contentType: string, body: string): boolean {
  const ct = contentType.trim().toLowerCase()
  if (ct.includes('text/css')) return true
  if (
    ct &&
    (ct.includes('text/html') ||
      ct.includes('application/xhtml') ||
      ct.includes('javascript') ||
      ct.includes('json') ||
      ct.startsWith('image/') ||
      ct.startsWith('font/') ||
      ct.startsWith('video/') ||
      ct.startsWith('audio/'))
  ) {
    return false
  }
  const trimmed = body.trimStart().toLowerCase()
  if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
    return false
  }
  return true
}

async function fetchSafeStylesheet(
  cssUrl: string,
  options: { allowPrivateNetworks: boolean; forceRefresh?: boolean },
): Promise<{ finalUrl: string; css: string } | null> {
  try {
    let currentUrl = cssUrl

    for (let hop = 0; hop <= MAX_CSS_REDIRECTS; hop += 1) {
      const validated = await assertSafeOutboundUrl(currentUrl, {
        allowPrivateNetworks: options.allowPrivateNetworks,
      })

      const res = await fetch(validated.toString(), {
        method: 'GET',
        redirect: 'manual',
        ...(options.forceRefresh ? { cache: 'no-store' as const } : {}),
        headers: {
          Accept: 'text/css,*/*;q=0.1',
          'User-Agent': 'BunyaanMultisitesPreview/1.0',
          ...(options.forceRefresh ? { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } : {}),
        },
        signal: AbortSignal.timeout(CSS_FETCH_TIMEOUT_MS),
      })

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location')
        if (!location || hop === MAX_CSS_REDIRECTS) return null
        currentUrl = new URL(location, validated.toString()).toString()
        continue
      }

      if (!res.ok) return null

      const contentType = res.headers.get('content-type') || ''
      const css = await readBoundedText(res, MAX_SINGLE_CSS_BYTES)
      if (!isAllowedCssResponse(contentType, css)) return null

      return { finalUrl: validated.toString(), css }
    }
  } catch {
    return null
  }
  return null
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return
  let index = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index]
      index += 1
      await worker(current)
    }
  })
  await Promise.all(runners)
}

async function resolveShallowCssImports(
  rawCss: string,
  stylesheetFinalUrl: string,
  options: { allowPrivateNetworks: boolean; forceRefresh?: boolean },
  importBudget: { remaining: number },
): Promise<string> {
  const importRe =
    /@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s"']+))\s*\)|"([^"]*)"|'([^']*)')([^;]*);/gi
  const jobs: Array<{
    placeholder: string
    importUrl: string
    modifiers: string
  }> = []

  const withPlaceholders = rawCss.replace(
    importRe,
    (
      _match,
      uDq: string | undefined,
      uSq: string | undefined,
      uUq: string | undefined,
      sDq: string | undefined,
      sSq: string | undefined,
      rawModifiers: string | undefined,
    ) => {
      const rawRef = (uDq ?? uSq ?? uUq ?? sDq ?? sSq ?? '').trim()
      const modifiers = (rawModifiers ?? '').trim()
      if (!rawRef || /^(?:javascript|vbscript|data):/i.test(rawRef)) {
        return ''
      }
      let importUrl = ''
      try {
        const parsed = new URL(rawRef, stylesheetFinalUrl)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return ''
        }
        importUrl = parsed.toString()
      } catch {
        return ''
      }

      if (importUrl === stylesheetFinalUrl) {
        return ''
      }

      if (importBudget.remaining <= 0) {
        const safeFallback = importUrl.replace(/"/g, '%22')
        return `@import url("${safeFallback}")${modifiers ? ` ${modifiers}` : ''};`
      }

      importBudget.remaining -= 1
      const placeholder = `/*__MULTISITES_IMPORT_${jobs.length}__*/`
      jobs.push({ placeholder, importUrl, modifiers })
      return placeholder
    },
  )

  let rewrittenParent = rewriteAndSanitizeCss(withPlaceholders, stylesheetFinalUrl)
  if (jobs.length === 0) return rewrittenParent

  const resolvedMap = new Map<string, string>()
  await runWithConcurrency(jobs, CSS_FETCH_CONCURRENCY, async (job) => {
    const imported = await fetchSafeStylesheet(job.importUrl, options)
    if (!imported) {
      const safeFallback = job.importUrl.replace(/"/g, '%22')
      resolvedMap.set(
        job.placeholder,
        `@import url("${safeFallback}")${job.modifiers ? ` ${job.modifiers}` : ''};`,
      )
      return
    }
    const cleanImported = rewriteAndSanitizeCss(imported.css, imported.finalUrl).replace(
      /@import\s+(?:url\([^)]*\)|"[^"]*"|'[^']*')[^;]*;/gi,
      '',
    )
    if (
      job.modifiers &&
      !/\b(?:layer|supports)\s*\(/i.test(job.modifiers) &&
      job.modifiers.toLowerCase() !== 'all'
    ) {
      resolvedMap.set(job.placeholder, `@media ${job.modifiers} {\n${cleanImported}\n}`)
    } else {
      resolvedMap.set(job.placeholder, cleanImported)
    }
  })

  for (const job of jobs) {
    rewrittenParent = rewrittenParent.replace(
      job.placeholder,
      () => resolvedMap.get(job.placeholder) ?? '',
    )
  }

  return rewrittenParent
}

function buildFallbackAbsoluteLinkTag(tag: string, absoluteHref: string): string {
  let updated = promoteAndCleanStylesheetLink(tag)
  const escapedHref = escapeHtml(absoluteHref)
  if (/\bhref\s*=/i.test(updated)) {
    updated = updated.replace(/\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/i, `href="${escapedHref}"`)
  }
  return updated
}

function buildInlinedStyleTag(css: string, media: string): string {
  const cleanMedia = media.trim()
  const mediaAttr =
    cleanMedia && cleanMedia.toLowerCase() !== 'all'
      ? ` media="${escapeHtml(cleanMedia)}"`
      : ''
  return `<style data-multisites-inlined="1"${mediaAttr}>${css}</style>`
}

interface ParsedLinkMatch {
  start: number
  end: number
  tag: string
  kind: 'stylesheet' | 'preload'
  resolvedHref: string
  media: string
}

/**
 * Fetches, SSRF-validates, rewrites relative asset URLs, and inlines external stylesheets
 * (`<link rel="stylesheet">`, `<link rel="preload" as="style">`, HTTP `Link` headers, and 1-level `@import`)
 * so sandboxed `<iframe sandbox="">` thumbnails receive full styling.
 */
export async function inlinePreviewStylesheets(options: {
  html: string
  pageUrl: string
  linkHeader?: string | null
  allowPrivateNetworks: boolean
  forceRefresh?: boolean
}): Promise<string> {
  const { html, pageUrl, linkHeader, allowPrivateNetworks, forceRefresh } = options
  const linkMatches: ParsedLinkMatch[] = []
  const linkTagRe = /<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi
  let match: RegExpExecArray | null

  while ((match = linkTagRe.exec(html)) !== null) {
    const tag = match[0]
    const attrs = parseHtmlAttributes(tag)
    if ('disabled' in attrs) continue

    const relTokens = (attrs.rel || '').toLowerCase().split(/\s+/).filter(Boolean)
    const onload = attrs.onload || ''
    let effectiveMedia = (attrs.media || '').trim()
    if (effectiveMedia.toLowerCase() === 'print' && /\bmedia\b/i.test(onload)) {
      effectiveMedia = 'all'
    }
    if (effectiveMedia.toLowerCase() === 'print') continue

    const isStylesheet =
      relTokens.includes('stylesheet') ||
      (relTokens.includes('preload') &&
        attrs.as?.trim().toLowerCase() === 'style' &&
        /\bstylesheet\b/i.test(onload))
    const isStylePreload =
      !isStylesheet &&
      relTokens.includes('preload') &&
      attrs.as?.trim().toLowerCase() === 'style'

    if (!isStylesheet && !isStylePreload) continue

    const rawHref = (attrs.href || '').trim()
    if (!rawHref) continue

    let resolvedHref = ''
    try {
      const parsed = new URL(rawHref, pageUrl)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
      resolvedHref = parsed.toString()
    } catch {
      continue
    }

    linkMatches.push({
      start: match.index,
      end: match.index + tag.length,
      tag,
      kind: isStylesheet ? 'stylesheet' : 'preload',
      resolvedHref,
      media: effectiveMedia,
    })
  }

  const linkHeaderUrls = parseStylesheetLinkHeader(linkHeader, pageUrl)
  const orderedUniqueUrls: string[] = []
  const seenFetchUrls = new Set<string>()

  for (const m of linkMatches) {
    if (orderedUniqueUrls.length >= MAX_PREVIEW_STYLESHEETS) break
    if (!seenFetchUrls.has(m.resolvedHref)) {
      seenFetchUrls.add(m.resolvedHref)
      orderedUniqueUrls.push(m.resolvedHref)
    }
  }
  for (const headerUrl of linkHeaderUrls) {
    if (orderedUniqueUrls.length >= MAX_PREVIEW_STYLESHEETS) break
    if (!seenFetchUrls.has(headerUrl)) {
      seenFetchUrls.add(headerUrl)
      orderedUniqueUrls.push(headerUrl)
    }
  }

  if (orderedUniqueUrls.length === 0) {
    return html
  }

  const rawCssByUrl = new Map<string, { finalUrl: string; css: string }>()
  await runWithConcurrency(orderedUniqueUrls, CSS_FETCH_CONCURRENCY, async (cssUrl) => {
    const fetched = await fetchSafeStylesheet(cssUrl, { allowPrivateNetworks, forceRefresh })
    if (fetched) {
      rawCssByUrl.set(cssUrl, fetched)
    }
  })

  const importBudget = { remaining: Math.max(0, MAX_PREVIEW_STYLESHEETS - orderedUniqueUrls.length) }
  const inlinedCssByUrl = new Map<string, string>()
  let totalCssBytes = 0

  for (const cssUrl of orderedUniqueUrls) {
    const fetched = rawCssByUrl.get(cssUrl)
    if (!fetched) continue

    const resolvedCss = await resolveShallowCssImports(
      fetched.css,
      fetched.finalUrl,
      { allowPrivateNetworks, forceRefresh },
      importBudget,
    )
    const byteLen = Buffer.byteLength(resolvedCss, 'utf8')
    if (totalCssBytes + byteLen > MAX_TOTAL_CSS_BYTES) {
      continue
    }
    totalCssBytes += byteLen
    inlinedCssByUrl.set(cssUrl, resolvedCss)
  }

  const stylesheetUrlsInHtml = new Set(
    linkMatches.filter((m) => m.kind === 'stylesheet').map((m) => m.resolvedHref),
  )
  const allLinkUrlsInHtml = new Set(linkMatches.map((m) => m.resolvedHref))
  const placedInlinedUrls = new Set<string>()

  let output = ''
  let cursor = 0
  for (const m of linkMatches) {
    output += html.slice(cursor, m.start)
    cursor = m.end

    const inlinedCss = inlinedCssByUrl.get(m.resolvedHref)
    if (m.kind === 'preload') {
      if (stylesheetUrlsInHtml.has(m.resolvedHref)) {
        output += inlinedCss !== undefined ? '' : buildFallbackAbsoluteLinkTag(m.tag, m.resolvedHref)
      } else if (inlinedCss !== undefined) {
        if (!placedInlinedUrls.has(m.resolvedHref)) {
          placedInlinedUrls.add(m.resolvedHref)
          output += buildInlinedStyleTag(inlinedCss, m.media)
        }
      } else {
        output += buildFallbackAbsoluteLinkTag(m.tag, m.resolvedHref)
      }
      continue
    }

    if (inlinedCss !== undefined) {
      if (!placedInlinedUrls.has(m.resolvedHref)) {
        placedInlinedUrls.add(m.resolvedHref)
        output += buildInlinedStyleTag(inlinedCss, m.media)
      }
    } else {
      output += buildFallbackAbsoluteLinkTag(m.tag, m.resolvedHref)
    }
  }
  output += html.slice(cursor)

  const headerOnlyStyles: string[] = []
  for (const headerUrl of linkHeaderUrls) {
    if (allLinkUrlsInHtml.has(headerUrl) || placedInlinedUrls.has(headerUrl)) continue
    const inlinedCss = inlinedCssByUrl.get(headerUrl)
    if (inlinedCss === undefined) continue
    placedInlinedUrls.add(headerUrl)
    headerOnlyStyles.push(buildInlinedStyleTag(inlinedCss, ''))
  }

  if (headerOnlyStyles.length > 0) {
    const stylesBlock = headerOnlyStyles.join('')
    if (/<\/head\s*>/i.test(output)) {
      output = output.replace(/<\/head\s*>/i, (endHead) => `${stylesBlock}${endHead}`)
    } else {
      output += stylesBlock
    }
  }

  return output
}

export function renderFallbackPreviewHtml(args: {
  name: string
  url: string
  status: string
  detail?: string
}): string {
  const safeName = escapeHtml(args.name || 'Managed Site')
  const safeUrl = escapeHtml(args.url || '')
  const safeStatus = escapeHtml((args.status || 'unknown').toUpperCase())
  const safeDetail = args.detail ? escapeHtml(args.detail) : 'Live homepage preview unavailable'

  const statusBg =
    args.status === 'online'
      ? '#16a34a'
      : args.status === 'offline'
        ? '#dc2626'
        : args.status === 'degraded' || args.status === 'maintenance'
          ? '#d97706'
          : '#475569'

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #312e81 100%);
    color: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .card {
    width: 82%;
    max-width: 860px;
    padding: 52px 56px;
    border-radius: 28px;
    background: rgba(15, 23, 42, 0.72);
    border: 2px solid rgba(148, 163, 184, 0.25);
  }
  .badge {
    display: inline-block;
    padding: 10px 22px;
    border-radius: 999px;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.04em;
    background: ${statusBg};
    color: #ffffff;
    margin-bottom: 24px;
  }
  h1 {
    margin: 0 0 14px 0;
    font-size: 54px;
    line-height: 1.15;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .url {
    font-size: 28px;
    color: #cbd5e1;
    margin-bottom: 20px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .detail {
    font-size: 22px;
    color: #94a3b8;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="badge">${safeStatus}</div>
    <h1>${safeName}</h1>
    <div class="url">${safeUrl}</div>
    <div class="detail">${safeDetail}</div>
  </div>
</body>
</html>`
}

function previewHtmlResponse(html: string, cacheControl: string): Response {
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': STRICT_PREVIEW_CSP,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': cacheControl,
      'X-Multisites-Preview-Captured-At': new Date().toISOString(),
    },
  })
}

export function createSitePreviewEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/sites/:id/preview',
    method: 'get',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const idParam = (req.routeParams as Record<string, unknown> | undefined)?.id as
        | string
        | undefined
      if (!idParam) {
        return Response.json({ error: 'Missing site ID.' }, { status: 400 })
      }

      const siteDoc = await getManagedSiteDecrypted(req.payload, idParam)
      if (!siteDoc) {
        return Response.json({ error: 'Managed site not found.' }, { status: 404 })
      }

      const siteKey = `${String(siteDoc.id)}:${String(siteDoc.status || 'unknown')}`
      const siteName = String(siteDoc.name || siteDoc.siteId || 'Managed Site')
      const siteUrl = String(siteDoc.url || '')
      const siteStatus = String(siteDoc.status || 'unknown')

      let forceRefresh = false
      try {
        const sp = new URL(req.url || '', 'http://localhost').searchParams
        forceRefresh = sp.get('refresh') === '1'
      } catch {
        forceRefresh = false
      }

      if (forceRefresh) {
        previewCache.delete(siteKey)
      } else {
        const cached = getCachedPreview(siteKey)
        if (cached) {
          return previewHtmlResponse(cached, 'private, max-age=300')
        }
      }

      const opts = getMultisitesOptions(req.payload)
      const allowPrivateNetworks = Boolean(opts?.hub.allowPrivateNetworks)

      try {
        let currentUrl = siteUrl
        let finalRes: Response | null = null
        let finalOrigin = ''
        let finalUrl = siteUrl

        for (let hop = 0; hop <= MAX_PREVIEW_REDIRECTS; hop += 1) {
          const validated = await assertSafeOutboundUrl(currentUrl, {
            allowPrivateNetworks,
          })
          finalOrigin = validated.origin
          finalUrl = validated.toString()

          const res = await fetch(finalUrl, {
            method: 'GET',
            redirect: 'manual',
            ...(forceRefresh ? { cache: 'no-store' as const } : {}),
            headers: {
              Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
              'User-Agent': 'BunyaanMultisitesPreview/1.0',
              ...(forceRefresh ? { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } : {}),
            },
            signal: AbortSignal.timeout(PREVIEW_FETCH_TIMEOUT_MS),
          })

          if (res.status >= 300 && res.status < 400) {
            const location = res.headers.get('location')
            if (!location || hop === MAX_PREVIEW_REDIRECTS) {
              throw new Error(`Redirect loop or missing Location header (${res.status})`)
            }
            currentUrl = new URL(location, finalUrl).toString()
            continue
          }

          finalRes = res
          break
        }

        if (!finalRes || !finalRes.ok) {
          const code = finalRes ? `HTTP ${finalRes.status}` : 'Unreachable'
          return previewHtmlResponse(
            renderFallbackPreviewHtml({
              name: siteName,
              url: siteUrl,
              status: siteStatus,
              detail: code,
            }),
            'private, max-age=30',
          )
        }

        const contentType = (finalRes.headers.get('content-type') || '').toLowerCase()
        if (
          contentType &&
          !contentType.includes('text/html') &&
          !contentType.includes('application/xhtml+xml')
        ) {
          return previewHtmlResponse(
            renderFallbackPreviewHtml({
              name: siteName,
              url: siteUrl,
              status: siteStatus,
              detail: `Unsupported content type (${contentType})`,
            }),
            'private, max-age=30',
          )
        }

        const rawHtml = await readBoundedText(finalRes, MAX_PREVIEW_HTML_BYTES)
        const sanitized = sanitizeHomepagePreviewHtml(rawHtml, finalOrigin)
        const inlined = await inlinePreviewStylesheets({
          html: sanitized,
          pageUrl: finalUrl,
          linkHeader: finalRes.headers.get('link'),
          allowPrivateNetworks,
          forceRefresh,
        })
        setCachedPreview(siteKey, inlined)
        return previewHtmlResponse(
          inlined,
          forceRefresh ? 'private, no-store, max-age=0' : 'private, max-age=300',
        )
      } catch (err) {
        return previewHtmlResponse(
          renderFallbackPreviewHtml({
            name: siteName,
            url: siteUrl,
            status: siteStatus,
            detail: err instanceof Error ? err.message : 'Preview unavailable',
          }),
          'private, max-age=30',
        )
      }
    },
  }
}
