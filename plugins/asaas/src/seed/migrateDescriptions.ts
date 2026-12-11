import type { Payload } from 'payload'

export interface MigrateDescriptionsOptions {
  dryRun?: boolean
  silent?: boolean
  collections?: ('products' | 'services')[]
}

export interface MigrateDescriptionsResult {
  success: boolean
  migrated: { collection: string; id: string | number; locale?: string }[]
  skipped: { collection: string; id: string | number; reason: string }[]
  errors: { collection: string; id: string | number; error: string }[]
}

function isLexicalObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'root' in value
}

function detectDirection(text: string): 'rtl' | 'ltr' {
  return /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr'
}

/**
 * Converts a plain-text description into a Payload Lexical editor JSON object,
 * preserving paragraph breaks and detecting RTL/LTR direction.
 */
export function textToLexicalDescription(text: string) {
  const paragraphs = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  const lines = paragraphs.length > 0 ? paragraphs : ['']

  return {
    root: {
      type: 'root',
      direction: detectDirection(text),
      format: '' as const,
      indent: 0,
      version: 1,
      children: lines.map((line) => ({
        type: 'paragraph',
        direction: detectDirection(line),
        format: '' as const,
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
            text: line,
            version: 1,
          },
        ],
      })),
    },
  }
}

/**
 * Migrates legacy plain-text `description` fields in `products` and `services`
 * to Lexical richText JSON without losing existing production data.
 */
export async function migrateDescriptions(
  payload: Payload,
  options: MigrateDescriptionsOptions = {},
): Promise<MigrateDescriptionsResult> {
  const { dryRun = false, silent = false, collections = ['products', 'services'] } = options
  const log = silent ? () => {} : console.log

  const migrated: MigrateDescriptionsResult['migrated'] = []
  const skipped: MigrateDescriptionsResult['skipped'] = []
  const errors: MigrateDescriptionsResult['errors'] = []

  log(`\n📦 ${dryRun ? '[DRY RUN] ' : ''}Starting Descriptions Migration...`)

  for (const collection of collections) {
    const hasCollection = payload.config?.collections?.some((c) => c.slug === collection)
    if (!hasCollection) {
      log(`  - Collection "${collection}" not registered, skipping.`)
      continue
    }

    let page = 1
    let hasNextPage = true

    while (hasNextPage) {
      const result = await payload.find({
        collection: collection as any,
        limit: 100,
        page,
        depth: 0,
        draft: true,
        locale: 'all' as any,
        overrideAccess: true,
      })

      for (const doc of result.docs as any[]) {
        const desc = doc.description
        const isDraft = doc._status === 'draft'

        if (!desc) {
          skipped.push({ collection, id: doc.id, reason: 'empty' })
          continue
        }

        try {
          if (typeof desc === 'string') {
            if (!desc.trim()) {
              skipped.push({ collection, id: doc.id, reason: 'blank' })
              continue
            }
            if (!dryRun) {
              await payload.update({
                collection: collection as any,
                id: doc.id,
                draft: isDraft,
                data: { description: textToLexicalDescription(desc) } as any,
                overrideAccess: true,
              })
            }
            migrated.push({ collection, id: doc.id })
            log(`  ✓ ${dryRun ? '[DRY RUN] Would migrate' : 'Migrated'} ${collection}/${doc.id}`)
          } else if (isLexicalObject(desc)) {
            skipped.push({ collection, id: doc.id, reason: 'already-lexical' })
          } else if (typeof desc === 'object') {
            // Localized description map: { en: '...', ar: '...' }
            let migratedAnyLocale = false
            for (const [loc, val] of Object.entries(desc)) {
              if (typeof val === 'string' && val.trim()) {
                if (!dryRun) {
                  await payload.update({
                    collection: collection as any,
                    id: doc.id,
                    locale: loc as any,
                    draft: isDraft,
                    data: { description: textToLexicalDescription(val) } as any,
                    overrideAccess: true,
                  })
                }
                migrated.push({ collection, id: doc.id, locale: loc })
                migratedAnyLocale = true
                log(
                  `  ✓ ${dryRun ? '[DRY RUN] Would migrate' : 'Migrated'} ${collection}/${doc.id} (${loc})`,
                )
              }
            }
            if (!migratedAnyLocale) {
              skipped.push({ collection, id: doc.id, reason: 'already-lexical-or-empty' })
            }
          }
        } catch (err: any) {
          const message = err?.message || String(err)
          errors.push({ collection, id: doc.id, error: message })
          log(`  ✗ Failed ${collection}/${doc.id}: ${message}`)
        }
      }

      hasNextPage = Boolean(result.hasNextPage)
      page += 1
    }
  }

  log(
    `\n✅ Migration complete: ${migrated.length} migrated, ${skipped.length} skipped, ${errors.length} errors.`,
  )

  return {
    success: errors.length === 0,
    migrated,
    skipped,
    errors,
  }
}

