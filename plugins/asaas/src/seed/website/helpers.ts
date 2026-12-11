import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Payload } from 'payload'

export const REPO_BASE_URL = 'https://github.com/bunyaan-tech/Asaas'
export const BUNYAAN_URL = 'https://bunyaan.io'
export const GITHUB_SUPPORT_URL = 'https://github.com/bunyaan-tech/Asaas'
export const DOCS_BASE_URL = `${REPO_BASE_URL}/blob/main/packages/create-asaas-app/template/docs`
export const PLUGINS_BASE_URL = `${REPO_BASE_URL}/blob/main/plugins`
export const DOCS_INDEX_URL = `${DOCS_BASE_URL}/index.md`
export const DOCS_SETUP_URL = `${DOCS_BASE_URL}/1.0-project-setup-guide.md`

export const docUrl = (filename: string): string => `${DOCS_BASE_URL}/${filename}`
export const pluginReadmeUrl = (pluginDir: string): string => `${PLUGINS_BASE_URL}/${pluginDir}/README.md`

export interface BilingualString {
  en: string
  ar: string
}

export const bi = (en: string, ar: string): BilingualString => ({ en, ar })

export interface LexicalInlineRun {
  text: string
  bold?: boolean
  url?: string
  newTab?: boolean
}

export type LexicalBlockSpec =
  | { type: 'heading'; tag: 'h2' | 'h3'; text: string }
  | { type: 'paragraph'; runs: Array<string | LexicalInlineRun> }

function makeTextNode(text: string, format = 0) {
  return {
    type: 'text',
    detail: 0,
    format,
    mode: 'normal',
    style: '',
    text,
    version: 1,
  }
}

function makeLinkNode(text: string, url: string, newTab = true) {
  return {
    type: 'link',
    fields: {
      linkType: 'custom',
      newTab,
      url,
    },
    format: '',
    indent: 0,
    version: 3,
    direction: null,
    children: [makeTextNode(text)],
  }
}

export function createRichLexical(
  blocks: Array<string | LexicalBlockSpec>,
  direction: 'ltr' | 'rtl' = 'ltr',
) {
  const children = blocks.map((entry) => {
    if (typeof entry === 'string') {
      return {
        type: 'paragraph',
        direction,
        format: '',
        indent: 0,
        textFormat: 0,
        version: 1,
        children: [makeTextNode(entry)],
      }
    }

    if (entry.type === 'heading') {
      return {
        type: 'heading',
        tag: entry.tag,
        direction,
        format: '',
        indent: 0,
        version: 1,
        children: [makeTextNode(entry.text)],
      }
    }

    const inlineChildren = entry.runs.map((run) => {
      if (typeof run === 'string') return makeTextNode(run)
      if (run.url) return makeLinkNode(run.text, run.url, run.newTab ?? true)
      return makeTextNode(run.text, run.bold ? 1 : 0)
    })

    return {
      type: 'paragraph',
      direction,
      format: '',
      indent: 0,
      textFormat: 0,
      version: 1,
      children: inlineChildren,
    }
  })

  return {
    root: {
      type: 'root',
      direction,
      format: '',
      indent: 0,
      version: 1,
      children,
    },
  }
}

export interface MediaPlaceholderSpec {
  key: string
  collection: 'page-media' | 'post-media'
  filename: string
  alt: string
  categoryTag: string
  headline: string
  width: number
  height: number
  accentHex?: string
  wireframeMode?: 'dashboard' | 'mobile' | 'grid' | 'editor' | 'terminal' | 'badge' | 'commerce'
  captionText: string
  usedOn: string
  sourceUrl?: string
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const w of words) {
    if ((current ? `${current} ${w}` : w).length <= maxChars) {
      current = current ? `${current} ${w}` : w
    } else {
      if (current) lines.push(current)
      current = w
      if (lines.length >= maxLines - 1) break
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current)
  }
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[lines.length - 1]
    if (!text.endsWith(last) && last.length > 3) {
      lines[lines.length - 1] = `${last.slice(0, maxChars - 3)}...`
    }
  }
  return lines
}

function buildWireframeOverlay(
  mode: MediaPlaceholderSpec['wireframeMode'],
  w: number,
  h: number,
  accent: string,
): string {
  if (mode === 'badge') {
    const cx = Math.round(w / 2)
    const cy = Math.round(h / 2) - 18
    return `
      <rect x="${cx - 58}" y="${cy - 58}" width="116" height="116" rx="28" fill="#0f172a" stroke="${accent}" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="30" fill="${accent}" fill-opacity="0.18" />
    `
  }

  const frameX = Math.round(w * 0.08)
  const frameY = Math.round(h * 0.14)
  const frameW = Math.round(w * 0.84)
  const frameH = Math.round(h * 0.72)

  return `
    <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" rx="20" fill="#0b1220" stroke="#1e293b" stroke-width="2" />
    <rect x="${frameX + 24}" y="${frameY + 28}" width="${Math.round(frameW * 0.22)}" height="${frameH - 56}" rx="12" fill="#111c33" />
    <rect x="${frameX + 24 + Math.round(frameW * 0.25)}" y="${frameY + 28}" width="${Math.round(frameW * 0.68)}" height="110" rx="12" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-opacity="0.35" />
  `
}

type SharpFactory = (input: Buffer) => any

/**
 * Resolves `sharp` from Payload config or workspace filesystem at runtime
 * without `createRequire(import.meta.url)` so Next.js/Turbopack does not emit
 * static "Can't resolve 'sharp'" warnings when bundling `@bunyaan/asaas`.
 */
function loadSharp(sharpOverride?: unknown): SharpFactory | null {
  if (typeof sharpOverride === 'function') {
    return sharpOverride as SharpFactory
  }

  const pkgName = ['sh', 'arp'].join('')
  const searchRoots: string[] = [
    process.cwd(),
    path.join(process.cwd(), 'dev', 'asaas-demo'),
  ]
  let current = process.cwd()
  for (let i = 0; i < 4; i++) {
    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
    searchRoots.push(current, path.join(current, 'dev', 'asaas-demo'))
  }

  for (const root of searchRoots) {
    const pkgJsonPath = path.join(root, 'package.json')
    const sharpPkgPath = path.join(root, 'node_modules', pkgName, 'package.json')
    if (!existsSync(pkgJsonPath) || !existsSync(sharpPkgPath)) continue

    try {
      const req = createRequire(pkgJsonPath)
      const mod = req(pkgName)
      const resolved = mod?.default || mod
      if (typeof resolved === 'function') return resolved
    } catch {
      // Try next candidate root
    }
  }

  return null
}

export async function renderPlaceholderPng(
  spec: MediaPlaceholderSpec,
  sharpOverride?: unknown,
): Promise<Buffer> {
  const { width: w, height: h, categoryTag, headline, captionText, wireframeMode = 'dashboard' } = spec
  const accent = spec.accentHex || '#38bdf8'
  const isCompact = w <= 680

  const titleLines = wrapLines(headline, isCompact ? 24 : 36, 2)
  const descLines = wrapLines(captionText, isCompact ? 38 : 66, 3)

  const titleStartY = wireframeMode === 'badge' ? Math.round(h * 0.64) : Math.round(h * 0.45)
  const titleFontSize = isCompact ? 22 : 34
  const descFontSize = isCompact ? 13 : 18

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="50%" y="${titleStartY + idx * (titleFontSize + 8)}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${titleFontSize}" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join('\n')

  const descStartY = titleStartY + titleLines.length * (titleFontSize + 8) + 18
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="50%" y="${descStartY + idx * (descFontSize + 7)}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${descFontSize}" font-weight="400">${escapeXml(line)}</text>`,
    )
    .join('\n')

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#020617" />
      <stop offset="55%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#334155" stroke-width="0.6" stroke-opacity="0.35" />
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  <rect width="${w}" height="${h}" fill="url(#grid)" />
  <circle cx="${Math.round(w * 0.85)}" cy="${Math.round(h * 0.15)}" r="${Math.round(w * 0.18)}" fill="${accent}" fill-opacity="0.12" />
  ${buildWireframeOverlay(wireframeMode, w, h, accent)}
  <rect x="${Math.round(w / 2 - 115)}" y="${titleStartY - 54}" width="230" height="28" rx="14" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-opacity="0.55" />
  <text x="50%" y="${titleStartY - 35}" text-anchor="middle" fill="${accent}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2">${escapeXml(categoryTag.toUpperCase())}</text>
  ${titleSvg}
  ${descSvg}
</svg>`

  const sharpFn = loadSharp(sharpOverride)
  if (!sharpFn) {
    throw new Error('sharp is required to rasterize placeholder PNG artwork cleanly.')
  }
  return await sharpFn(Buffer.from(svg, 'utf8')).png({ compressionLevel: 8 }).toBuffer()
}

export async function upsertMediaAsset(
  payload: Payload,
  spec: MediaPlaceholderSpec,
  log: (msg: string) => void = console.log,
  override = false,
): Promise<string> {
  const existing = await payload.find({
    collection: spec.collection as any,
    where: { filename: { equals: spec.filename } },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0 && !override) {
    const id = String(existing.docs[0].id)
    log(`  - Skipped existing ${spec.collection}: ${spec.filename}`)
    return id
  }

  const caption = createRichLexical([
    {
      type: 'paragraph',
      runs: [
        { text: 'Visual reference: ', bold: true },
        spec.captionText,
      ],
    },
  ])

  if (existing.docs.length > 0) {
    const id = String(existing.docs[0].id)
    await payload.update({
      collection: spec.collection as any,
      id,
      data: {
        alt: spec.alt,
        caption,
      } as any,
      overrideAccess: true,
    })
    log(`  ~ Updated caption/alt on existing ${spec.collection}: ${spec.filename}`)
    return id
  }

  let buffer: Buffer | null = null
  if (spec.sourceUrl) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      const res = await fetch(spec.sourceUrl, { signal: controller.signal })
      clearTimeout(timer)
      if (res.ok) {
        const arr = await res.arrayBuffer()
        if (arr.byteLength > 0) buffer = Buffer.from(arr)
      }
    } catch {
      // Fallback gracefully to locally generated placeholder when offline
    }
  }
  if (!buffer) {
    const publicLogo = path.resolve(process.cwd(), 'public', 'icon-bunyaan.png')
    if (spec.key === 'bunyaanLogo' && existsSync(publicLogo)) {
      buffer = readFileSync(publicLogo)
    }
  }
  if (!buffer) {
    buffer = await renderPlaceholderPng(spec, (payload?.config as any)?.sharp)
  }
  const created = await payload.create({
    collection: spec.collection as any,
    data: {
      alt: spec.alt,
      caption,
    } as any,
    file: {
      data: buffer,
      mimetype: 'image/png',
      name: spec.filename,
      size: buffer.length,
    },
    overrideAccess: true,
  })

  log(`  + Uploaded placeholder ${spec.collection}: ${spec.filename} (${buffer.length} bytes)`)
  return String(created.id)
}

/**
 * Recursively copies Payload-generated `id` fields from an English saved tree onto
 * its matching Arabic structure so bilingual localized updates never regenerate
 * block or array row IDs and wipe out the English locale values.
 */
function alignArrayAndBlockIds(sourceEn: unknown, targetAr: unknown): unknown {
  if (Array.isArray(targetAr)) {
    const enArr = Array.isArray(sourceEn) ? sourceEn : []
    return targetAr.map((item, idx) => alignArrayAndBlockIds(enArr[idx], item))
  }

  if (targetAr && typeof targetAr === 'object') {
    const enObj = sourceEn && typeof sourceEn === 'object' ? (sourceEn as Record<string, any>) : {}
    const arObj = targetAr as Record<string, any>
    const merged: Record<string, any> = {}

    if (enObj.id && !arObj.id) {
      merged.id = enObj.id
    }

    for (const key of Object.keys(arObj)) {
      merged[key] = alignArrayAndBlockIds(enObj[key], arObj[key])
    }

    return merged
  }

  return targetAr
}

export interface BilingualPageDefinition {
  slug: string
  title: BilingualString
  metaTitle: BilingualString
  metaDescription: BilingualString
  layoutEn: any[]
  layoutAr: any[]
}

export async function upsertBilingualPage(
  payload: Payload,
  def: BilingualPageDefinition,
  log: (msg: string) => void = console.log,
  override = false,
): Promise<string> {
  const found = await payload.find({
    collection: 'pages' as any,
    where: { slug: { equals: def.slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  if (found.docs.length > 0 && !override) {
    const id = String(found.docs[0].id)
    log(`  - Skipped existing page "${def.slug}" (id: ${id})`)
    return id
  }

  const enPayload: Record<string, any> = {
    title: def.title.en,
    slug: def.slug,
    generateSlug: false,
    _status: 'published',
    publishedAt: new Date().toISOString(),
    meta: {
      title: def.metaTitle.en,
      description: def.metaDescription.en,
    },
    layout: def.layoutEn,
  }

  let savedEn: any
  if (found.docs.length > 0) {
    savedEn = await payload.update({
      collection: 'pages' as any,
      id: found.docs[0].id,
      locale: 'en',
      data: enPayload,
      depth: 0,
      overrideAccess: true,
    })
    log(`  ~ Updated page "${def.slug}" [en] (id: ${savedEn.id})`)
  } else {
    savedEn = await payload.create({
      collection: 'pages' as any,
      locale: 'en',
      data: enPayload,
      depth: 0,
      overrideAccess: true,
    })
    log(`  + Created page "${def.slug}" [en] (id: ${savedEn.id})`)
  }

  const mergedArLayout = alignArrayAndBlockIds(savedEn.layout || [], def.layoutAr) as any[]

  await payload.update({
    collection: 'pages' as any,
    id: savedEn.id,
    locale: 'ar',
    data: {
      title: def.title.ar,
      slug: def.slug,
      generateSlug: false,
      _status: 'published',
      meta: {
        title: def.metaTitle.ar,
        description: def.metaDescription.ar,
      },
      layout: mergedArLayout,
    } as any,
    depth: 0,
    overrideAccess: true,
  })
  log(`  ✓ Synchronized page "${def.slug}" [ar] (${mergedArLayout.length} blocks)`)

  return String(savedEn.id)
}

export function internalPageLink(
  pageIds: Record<string, string>,
  slug: string,
  label: string,
) {
  const id = pageIds[slug]
  if (id) {
    return {
      type: 'reference' as const,
      newTab: false,
      reference: {
        relationTo: 'pages' as const,
        value: id,
      },
      label,
    }
  }
  return {
    type: 'custom' as const,
    newTab: false,
    url: slug === 'home' ? '/' : `/${slug}`,
    label,
  }
}

export function externalDocLink(url: string, label: string, newTab = true) {
  return {
    type: 'custom' as const,
    newTab,
    url,
    label,
  }
}

export function customRouteLink(url: string, label: string, newTab = false) {
  return {
    type: 'custom' as const,
    newTab,
    url,
    label,
  }
}
