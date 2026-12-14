import type { Payload } from 'payload'

export interface SeedDefaultPageTemplatesOptions {
  override?: boolean
  dryRun?: boolean
  silent?: boolean
}

export interface SeedDefaultPageTemplatesResult {
  created: string[]
  skipped: string[]
  errors: string[]
}

export interface DefaultPageTemplateDefinition {
  collectionSlug: 'posts' | 'products' | 'services' | 'users'
  title: { en: string; ar: string }
  onSlug: string
  isDefault: true
  layout: Record<string, unknown>[]
}

/**
 * Canonical single template definition per dynamic collection (`posts`, `products`, `services`, `users`).
 * Used across startup seeding, `seedPages`, `seedDemoContent`, and `migratePages` so each
 * collection gets at most one default template without duplicates.
 */
export const DEFAULT_PAGE_TEMPLATES: readonly DefaultPageTemplateDefinition[] = [
  {
    collectionSlug: 'posts',
    title: { en: 'Default Posts Template', ar: 'قالب المقالات الافتراضي' },
    onSlug: 'slug',
    isDefault: true,
    layout: [
      {
        blockType: 'singlePost',
        showReviews: true,
        showRelatedPosts: true,
      },
    ],
  },
  {
    collectionSlug: 'products',
    title: { en: 'Default Products Template', ar: 'قالب المنتجات الافتراضي' },
    onSlug: 'slug',
    isDefault: true,
    layout: [
      {
        blockType: 'singleProduct',
        showReviews: true,
        showRelatedProducts: true,
      },
    ],
  },
  {
    collectionSlug: 'services',
    title: { en: 'Default Services Template', ar: 'قالب الخدمات الافتراضي' },
    onSlug: 'slug',
    isDefault: true,
    layout: [
      {
        blockType: 'singleService',
        showReviews: true,
      },
    ],
  },
  {
    collectionSlug: 'users',
    title: { en: 'Default User Profile Template', ar: 'قالب الملف الشخصي الافتراضي' },
    onSlug: 'id',
    isDefault: true,
    layout: [
      {
        blockType: 'publicProfile',
        showBadges: true,
        showActivity: true,
        showBio: true,
      },
    ],
  },
]

function hasRegisteredCollection(payload: Payload, collectionSlug: string): boolean {
  const configured = payload?.config?.collections
  if (!Array.isArray(configured) || configured.length === 0) return true
  const normalized = collectionSlug.toLowerCase()
  return configured.some((col: any) => String(col?.slug || '').toLowerCase() === normalized)
}

/**
 * Seeds exactly one default `page-templates` entry per supported dynamic collection
 * (`posts`, `products`, `services`, `users`).
 *
 * Non-destructive by default: skips whenever any template already exists for a given
 * `collectionSlug` (preventing duplicate templates) unless `options.override` is true.
 */
export async function seedDefaultPageTemplates(
  payload: Payload,
  options: SeedDefaultPageTemplatesOptions = {},
): Promise<SeedDefaultPageTemplatesResult> {
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []
  const log = options.silent ? () => {} : console.log

  if (!hasRegisteredCollection(payload, 'page-templates')) {
    return { created, skipped, errors }
  }

  for (const tpl of DEFAULT_PAGE_TEMPLATES) {
    if (!hasRegisteredCollection(payload, tpl.collectionSlug)) {
      skipped.push(`Page Template: ${tpl.collectionSlug} (collection not registered)`)
      continue
    }

    try {
      // Check ANY template for this collectionSlug (default or custom) so we never create duplicates
      const existing = await payload.find({
        collection: 'page-templates' as any,
        where: {
          collectionSlug: { equals: tpl.collectionSlug },
        },
        sort: '-isDefault',
        limit: 10,
        overrideAccess: true,
      })

      if ((existing.docs?.length ?? 0) > 0) {
        if (!options.override) {
          skipped.push(`Page Template: ${tpl.collectionSlug}`)
          continue
        }

        const primaryDoc =
          existing.docs.find((doc: any) => Boolean(doc?.isDefault)) ?? existing.docs[0]

        if (!options.dryRun) {
          await payload.update({
            collection: 'page-templates' as any,
            id: primaryDoc.id,
            data: {
              title: tpl.title.en,
              collectionSlug: tpl.collectionSlug,
              onSlug: tpl.onSlug,
              isDefault: true,
              _status: 'published',
              layout: tpl.layout as any,
            } as any,
            locale: 'en',
            overrideAccess: true,
          })

          try {
            await payload.update({
              collection: 'page-templates' as any,
              id: primaryDoc.id,
              data: {
                title: tpl.title.ar,
                _status: 'published',
              } as any,
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {
            // Arabic locale update is optional when app disables secondary locales
          }
        }

        created.push(`Page Template (overwritten): ${tpl.collectionSlug}`)
        log(`  ✓ Updated default page template for "${tpl.collectionSlug}"`)
        continue
      }

      if (!options.dryRun) {
        const createdDoc = await payload.create({
          collection: 'page-templates' as any,
          data: {
            title: tpl.title.en,
            collectionSlug: tpl.collectionSlug,
            onSlug: tpl.onSlug,
            isDefault: true,
            _status: 'published',
            publishedAt: new Date().toISOString(),
            layout: tpl.layout as any,
          } as any,
          locale: 'en',
          overrideAccess: true,
        })

        try {
          await payload.update({
            collection: 'page-templates' as any,
            id: createdDoc.id,
            data: {
              title: tpl.title.ar,
              _status: 'published',
            } as any,
            locale: 'ar',
            overrideAccess: true,
          })
        } catch {
          // Arabic locale update is optional when app disables secondary locales
        }
      }

      created.push(`Page Template: ${tpl.collectionSlug}`)
      log(
        `  + ${options.dryRun ? '[DRY RUN] Would create' : 'Created'} default page template for "${tpl.collectionSlug}"`,
      )
    } catch (err: any) {
      errors.push(`Page Template ${tpl.collectionSlug}: ${err?.message || String(err)}`)
      console.warn(
        `[seedDefaultPageTemplates] Could not seed template for ${tpl.collectionSlug}:`,
        err,
      )
    }
  }

  return { created, skipped, errors }
}
