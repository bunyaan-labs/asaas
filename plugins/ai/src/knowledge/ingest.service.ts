import 'only-server'
import MiniSearch from 'minisearch'
import { readdir, readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import type { Payload } from 'payload'
import { getKnowledgeSources, type KnowledgeEntry } from './sources'

// Internal document shape used for the MiniSearch index.
interface IngestEntry {
  id: string
  heading: string
  content: string
  locale?: string
  adminPath?: string
  source?: string
}

let searchIndex: MiniSearch<IngestEntry> | null = null
let indexedAt: Date | null = null

export function getSearchIndex(): MiniSearch<IngestEntry> | null {
  return searchIndex
}

export function getIndexedAt(): Date | null {
  return indexedAt
}

/**
 * Reads all *.md files in `dir`, splits each file into sections on `\n## `,
 * and returns a flat array of KnowledgeEntry objects tagged with `locale` and
 * `source`.
 */
async function readMarkdownDir(
  dir: string,
  locale: string,
  sourceId: string,
): Promise<KnowledgeEntry[]> {
  let files: string[]
  try {
    files = await readdir(dir)
  } catch {
    return []
  }

  const mdFiles = files.filter((f) => extname(f) === '.md')
  const entries: KnowledgeEntry[] = []

  for (const filename of mdFiles) {
    const text = await readFile(join(dir, filename), 'utf-8')
    // Split on \n## — each piece after the split is a new section.
    const rawSections = text.split('\n## ')

    rawSections.forEach((section, idx) => {
      let heading: string
      let content: string

      if (idx === 0) {
        // The intro section before any `## ` heading.
        const firstLine = section.split('\n')[0] ?? ''
        heading = firstLine.replace(/^#+\s*/, '').trim() || filename.replace(/\.md$/, '')
        content = section.replace(/^[^\n]*\n/, '').trim()
      } else {
        // A section that started with `## Heading`.
        const lines = section.split('\n')
        heading = lines[0]?.trim() ?? ''
        content = lines.slice(1).join('\n').trim()
      }

      entries.push({
        id: `${sourceId}:${locale}:${filename}:${idx}`,
        heading,
        content,
        locale,
        source: sourceId,
      })
    })
  }

  return entries
}

/**
 * Builds (or rebuilds) the in-memory MiniSearch index from all registered
 * knowledge sources plus a synthetic entry for every visible collection schema.
 *
 * Called automatically from retrieve.service.ts on first search, and manually
 * from the `aiIngestKnowledge` scheduled task.
 *
 * @param locales - locale codes whose subdirectories are scanned for markdown
 *   knowledge files. Defaults to `['en', 'ar']` to preserve existing behaviour.
 *   The first entry is the primary locale: its subdir falls back to the source
 *   root when no matching subdir exists.
 *   // TODO: Pass getSupportedLocales().map(l => l.code) from the caller once circular dep to @bunyaan/asaas is resolved
 */
export async function ingestKnowledge(
  payload: Payload,
  locales: string[] = ['en', 'ar'],
): Promise<void> {
  const sources = getKnowledgeSources(payload)
  const allEntries: IngestEntry[] = []

  for (const source of sources) {
    if (Array.isArray(source.content)) {
      // Direct entry array — push as-is.
      for (const entry of source.content) {
        allEntries.push(entry as IngestEntry)
      }
    } else {
      // Directory path — look for locale subdirs; fall back to root for the first locale.
      const dir = source.content

      for (const locale of locales) {
        const localeDir = join(dir, locale)
        try {
          await readdir(localeDir)
          const entries = await readMarkdownDir(localeDir, locale, source.id)
          allEntries.push(...(entries as IngestEntry[]))
        } catch {
          if (locale === locales[0]) {
            // No subdir for primary locale — scan the root dir directly.
            const entries = await readMarkdownDir(dir, locale, source.id)
            allEntries.push(...(entries as IngestEntry[]))
          }
          // Non-primary locales: nothing to add if subdir is missing.
        }
      }
    }
  }

  // Synthetic schema entries — one per visible collection, one per visible global.
  // Include top-level field names so the knowledge search can match field-level queries
  // (e.g. "change logo" → finds the theme global entry with "logo (upload)").

  function buildFieldLine(field: Record<string, unknown>): string | null {
    if (typeof field.name !== 'string' || !field.name) return null
    const extras: string[] = []
    if (field.required) extras.push('required')
    if (field.hasMany) extras.push('hasMany')
    return extras.length > 0
      ? `${field.name} (${field.type}, ${extras.join(', ')})`
      : `${field.name} (${field.type})`
  }

  // Collections
  for (const col of payload.config.collections) {
    if (col.admin?.hidden === true) continue

    const singularLabel = col.labels?.singular
    const heading =
      typeof singularLabel === 'string'
        ? singularLabel
        : // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload label union
          ((singularLabel as any)?.en ?? col.slug)

    const description = typeof col.admin?.description === 'string' ? col.admin.description : ''

    const fieldLines = col.fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f) => buildFieldLine(f as any))
      .filter(Boolean)
      .join(', ')

    allEntries.push({
      id: `schema:collection:${col.slug}`,
      heading: heading as string,
      content: [
        description,
        fieldLines ? `Fields: ${fieldLines}` : '',
        `Admin path: /admin/collections/${col.slug}`,
      ]
        .filter(Boolean)
        .join('\n'),
      adminPath: `/admin/collections/${col.slug}`,
      source: 'schema',
    })
  }

  // Globals
  for (const global of payload.config.globals ?? []) {
    if ((global.admin as { hidden?: boolean } | undefined)?.hidden === true) continue

    const label = global.admin as { group?: unknown; description?: string } | undefined
    const description = typeof label?.description === 'string' ? label.description : ''
    const heading =
      typeof global.slug === 'string'
        ? global.slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : global.slug

    const fieldLines = global.fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f) => buildFieldLine(f as any))
      .filter(Boolean)
      .join(', ')

    allEntries.push({
      id: `schema:global:${global.slug}`,
      heading,
      content: [
        description,
        fieldLines ? `Fields: ${fieldLines}` : '',
        `Admin path: /admin/globals/${global.slug}`,
        `Type: global setting`,
      ]
        .filter(Boolean)
        .join('\n'),
      adminPath: `/admin/globals/${global.slug}`,
      source: 'schema',
    })
  }

  // Build the MiniSearch index.
  const index = new MiniSearch<IngestEntry>({
    fields: ['heading', 'content'],
    storeFields: ['id', 'heading', 'content', 'locale', 'adminPath', 'source'],
    searchOptions: { boost: { heading: 2 }, fuzzy: 0.2 },
  })

  index.addAll(allEntries)
  searchIndex = index
  indexedAt = new Date()
}
