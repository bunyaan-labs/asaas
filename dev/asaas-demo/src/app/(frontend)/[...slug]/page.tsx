import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import {
  AsaasCatchAllPage,
  RenderBlocks,
  asaasCatchAllGenerateMetadata,
  asaasCatchAllGenerateStaticParams,
  type AsaasCatchAllPageProps,
} from '@bunyaan/asaas/views'
import { asaasServer, getRequestLocale } from '@bunyaan/asaas/sdk/server'
import { demoBlockComponents } from '@/blocks/components'

const SHOWCASE_FALLBACK_BLOCKS: Record<
  string,
  { blockType: string; titleEn: string; titleAr: string }
> = {
  'platform-booking': {
    blockType: 'platformBooking',
    titleEn: 'Platform Booking',
    titleAr: 'حجز المنصة',
  },
  'platform-checkout': {
    blockType: 'platformCheckout',
    titleEn: 'Platform Checkout',
    titleAr: 'دفع المنصة',
  },
  'learning-hero': {
    blockType: 'learningHero',
    titleEn: 'Learning Hero Showcase',
    titleAr: 'عرض الواجهة التعليمية',
  },
}

export async function generateStaticParams() {
  try {
    return await asaasCatchAllGenerateStaticParams()
  } catch (error) {
    console.error('Database not reachable during build, skipping static generation', error)
    return []
  }
}

export async function generateMetadata(props: AsaasCatchAllPageProps): Promise<Metadata> {
  const { slug } = await props.params
  const segments = Array.isArray(slug) ? slug : typeof slug === 'string' ? [slug] : ['home']
  const singleSlug = segments.length === 1 ? decodeURIComponent(segments[0]!) : null

  try {
    const meta = await asaasCatchAllGenerateMetadata(props)
    if (meta?.title || !singleSlug || !SHOWCASE_FALLBACK_BLOCKS[singleSlug]) {
      return meta
    }
  } catch {
    // Fall back cleanly if the CMS page is not seeded yet
  }

  if (singleSlug && SHOWCASE_FALLBACK_BLOCKS[singleSlug]) {
    const locale = await getRequestLocale().catch(() => 'en')
    const spec = SHOWCASE_FALLBACK_BLOCKS[singleSlug]!
    return {
      title: locale === 'ar' ? spec.titleAr : spec.titleEn,
    }
  }

  return {}
}

export default async function CatchAllRoutePage(props: AsaasCatchAllPageProps) {
  const { slug } = await props.params
  const segments = Array.isArray(slug) ? slug : typeof slug === 'string' ? [slug] : ['home']

  if (segments.length === 1) {
    const singleSlug = decodeURIComponent(segments[0]!)
    const showcaseFallback = SHOWCASE_FALLBACK_BLOCKS[singleSlug]

    if (showcaseFallback) {
      const { isEnabled: draft } = await draftMode()
      const locale = await getRequestLocale().catch(() => 'en')
      const cmsPage = await asaasServer.collections
        .findBySlug<Record<string, any>>('pages', singleSlug, {
          locale,
          draft,
          depth: 0,
          overrideAccess: draft,
        })
        .catch(() => null)

      const isPublishedOrDraft = Boolean(
        cmsPage && (draft || !cmsPage._status || cmsPage._status === 'published'),
      )

      if (!isPublishedOrDraft) {
        return (
          <main className="w-full flex-1">
            <RenderBlocks
              blocks={[{ blockType: showcaseFallback.blockType } as any]}
              pageId=""
              locale={locale}
              components={demoBlockComponents}
            />
          </main>
        )
      }
    }
  }

  return <AsaasCatchAllPage {...props} components={demoBlockComponents} />
}
