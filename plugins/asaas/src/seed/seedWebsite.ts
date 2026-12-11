import type { Payload } from 'payload'
import { ensureBlogCategories, seedWebsiteBlogPosts, seedWebsiteFaqs } from './website/blogAndFaqs'
import { upsertBilingualPage, upsertMediaAsset } from './website/helpers'
import { WEBSITE_MEDIA_SPECS } from './website/mediaSpecs'
import { buildWebsitePages } from './website/pagesData'

export interface SeedWebsiteOptions {
  silent?: boolean
  override?: boolean
}

export interface WebsiteSeedResult {
  success: boolean
  mediaCount: number
  pageIds: Record<string, string>
  postIds: Record<string, string>
  blogCategoryIds: Record<string, string>
  message: string
}

const TARGET_WEBSITE_SLUGS = [
  'home',
  'features',
  'admin-features',
  'for-admins',
  'for-developers',
  'for-content-creators',
  'how-to-build',
  'use-cases',
  'ecosystem',
  'support-us',
  'work-with-us',
  'blog',
  'posts',
  'contact-us',
  'contact',
  'about',
  'faq',
] as const

/**
 * Seeds the official bilingual (EN / AR RTL) marketing & showcase website
 * for Asaas Foundation across Pages, Page/Post Media, Blog Categories & Posts,
 * and FAQs — without modifying Header, Footer, Settings, Theme, or other Globals.
 */
export async function seedWebsite(
  payload: Payload,
  options: SeedWebsiteOptions = {},
): Promise<WebsiteSeedResult> {
  const log = options.silent ? () => {} : console.log

  log('================================================================')
  log('🌐 Starting Asaas Foundation Official Website Seeder (EN / AR)...')
  log('================================================================')

  const shouldOverride = Boolean(options.override)

  // Step 1: Upload / synchronize descriptive PNG placeholder visuals
  log('🖼️  Step 1: Synchronizing Placeholder Media Assets (page-media & post-media)...')
  const mediaIds: Record<string, string> = {}
  for (const spec of WEBSITE_MEDIA_SPECS) {
    mediaIds[spec.key] = await upsertMediaAsset(payload, spec, log, shouldOverride)
  }

  // Step 2: Ensure blog categories, publish bilingual articles, and seed FAQs
  log('📰 Step 2: Synchronizing Blog Categories, Articles & FAQs...')
  const blogCategoryIds = await ensureBlogCategories(payload, log, shouldOverride)
  const { postIds, featuredPostId } = await seedWebsiteBlogPosts(
    payload,
    mediaIds,
    blogCategoryIds,
    log,
    shouldOverride,
  )
  await seedWebsiteFaqs(payload, log, shouldOverride)

  // Step 3 (Pass 1): Resolve existing page IDs & ensure any new target pages exist
  log(`📄 Step 3: Resolving & Upserting ${TARGET_WEBSITE_SLUGS.length} Bilingual Website Pages...`)
  const pageIds: Record<string, string> = {}
  const preExistingSlugs = new Set<string>()
  const existingPages = await payload.find({
    collection: 'pages' as any,
    where: { slug: { in: [...TARGET_WEBSITE_SLUGS] } },
    limit: 50,
    depth: 0,
    overrideAccess: true,
  })

  for (const doc of existingPages.docs as any[]) {
    if (doc.slug) {
      pageIds[doc.slug] = String(doc.id)
      preExistingSlugs.add(String(doc.slug))
    }
  }

  // Ensure any new target slugs get their document ID before building cross-page references
  for (const slug of TARGET_WEBSITE_SLUGS) {
    if (!pageIds[slug]) {
      pageIds[slug] = await upsertBilingualPage(
        payload,
        {
          slug,
          title: { en: slug, ar: slug },
          metaTitle: { en: slug, ar: slug },
          metaDescription: { en: slug, ar: slug },
          layoutEn: [
            {
              blockType: 'pageHeader',
              title: slug,
              showBreadcrumbs: false,
            },
          ],
          layoutAr: [
            {
              blockType: 'pageHeader',
              title: slug,
              showBreadcrumbs: false,
            },
          ],
        },
        log,
        shouldOverride,
      )
    }
  }

  // Step 3 (Pass 2): Populate full bilingual layouts with resolved internal page references
  const websitePages = buildWebsitePages({
    mediaIds,
    pageIds,
    featuredPostId,
    blogCategoryIds,
  })

  for (const pageDef of websitePages) {
    pageIds[pageDef.slug] = await upsertBilingualPage(
      payload,
      pageDef,
      log,
      shouldOverride || !preExistingSlugs.has(pageDef.slug),
    )
  }

  log('\n================================================================')
  log('✅ Asaas Foundation Website Seed Completed!')
  log(`   Media Assets Processed : ${Object.keys(mediaIds).length}`)
  log(`   Blog Categories Ready  : ${Object.keys(blogCategoryIds).length}`)
  log(`   Blog Posts Published   : ${Object.keys(postIds).length}`)
  log(`   Bilingual Pages Ready  : ${Object.keys(pageIds).length}`)
  log('   Globals Modified       : None (Header, Footer, Settings preserved)')
  log('================================================================\n')

  return {
    success: true,
    mediaCount: Object.keys(mediaIds).length,
    pageIds,
    postIds,
    blogCategoryIds,
    message: 'Asaas Foundation website content seeded successfully.',
  }
}
