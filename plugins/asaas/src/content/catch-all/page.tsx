import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import AsaasPage, {
  generateMetadata as asaasPageGenerateMetadata,
  generateStaticParams as asaasPageGenerateStaticParams,
} from '@/content/views/pages/slug/page'
import SinglePage from '@/content/views/pages/slug/SinglePage'
import { RenderBlocks } from '@/essentials/RenderBlocks'
import { getPageUrls } from '@/core/services/pageUrls.service'
import { getServerSideURL, getRequestLocale, generateMeta } from '@/core'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { resolvePageTemplate } from '@/content/services/resolvePageTemplate.service'
import { isDraftDocument, withPublishedWhereIfDrafts } from '@/content/utils/drafts'
import { SELLABLE_PRODUCT_WHERE } from '@/ecommerce/utils/sellable'
import { catchAllLocales } from './locales'
import { enforceFrontendTwoFactorSetup } from '@/auth/enforceFrontendTwoFactorSetup'

const isDev = process.env.NODE_ENV === 'development'

export type AsaasCatchAllPageProps = {
  params: Promise<{
    slug?: string[] | string
  }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
  components?: Record<string, React.ComponentType<any>>
  fallback?: React.ComponentType<{ block: any; index: number; pageId: string }>
}

function resolveTwoFactorFallbackBlockType(
  url: string,
  pageUrls: Awaited<ReturnType<typeof getPageUrls>>,
): 'two-factor' | 'two-factor-setup' | 'accountSecurity' | 'account' | null {
  if (url === pageUrls.twoFactor) return 'two-factor'
  if (url === pageUrls.twoFactorSetup) return 'two-factor-setup'
  if (url === pageUrls.accountSecurity) return 'accountSecurity'
  if (url === pageUrls.account) return 'account'
  return null
}

function resolveTwoFactorFallbackTitle(
  url: string,
  pageUrls: Awaited<ReturnType<typeof getPageUrls>>,
  loc: 'en' | 'ar',
): string | undefined {
  if (url === pageUrls.twoFactor) return catchAllLocales.titleTwoFactor[loc]
  if (url === pageUrls.twoFactorSetup) return catchAllLocales.titleTwoFactorSetup[loc]
  if (url === pageUrls.accountSecurity) return catchAllLocales.titleSecurity[loc]
  if (url === pageUrls.account) return catchAllLocales.titleAccount[loc]
  return undefined
}

function resolveTemplateCollectionSlug(prefix: string, settings: any): string {
  const normalizedPrefix = decodeURIComponent(prefix).trim().replace(/^\/+|\/+$/g, '')
  const postsSlug = String(settings?.postsSlug || 'posts').replace(/^\/+|\/+$/g, '')
  const productsSlug = String(settings?.productsSlug || 'products').replace(/^\/+|\/+$/g, '')
  const servicesSlug = String(settings?.servicesSlug || 'services').replace(/^\/+|\/+$/g, '')

  if (normalizedPrefix === postsSlug) return 'posts'
  if (normalizedPrefix === productsSlug) return 'products'
  if (normalizedPrefix === servicesSlug) return 'services'
  return normalizedPrefix
}

type DynamicFallbackBlockType =
  | 'two-factor'
  | 'two-factor-setup'
  | 'accountSecurity'
  | 'account'
  | 'orderList'
  | 'addressList'
  | 'notificationsList'
  | 'bookingsList'
  | 'favouritesList'
  | 'reviewsList'
  | 'giftCardsList'
  | 'newsletterUnsubscribe'

function renderDynamicFallbackBlock(
  blockType: DynamicFallbackBlockType,
  props: AsaasCatchAllPageProps,
  locale?: string,
  searchParams?: Record<string, string | string[] | undefined>,
) {
  return (
    <main className="w-full flex-1">
      <RenderBlocks
        blocks={[{ blockType } as any]}
        pageId=""
        locale={locale}
        components={props.components}
        fallback={props.fallback}
        searchParams={searchParams}
      />
    </main>
  )
}

export default async function AsaasCatchAllPage(props: AsaasCatchAllPageProps) {
  const { slug } = await props.params
  const segments = Array.isArray(slug) ? slug : typeof slug === 'string' ? [slug] : ['home']

  // Single-segment route (e.g. /home, /about, /posts, /products, /services, /offline, /cart, /checkout, /two-factor)
  if (segments.length === 1) {
    const singleSlug = segments[0]
    const decodedSingle = decodeURIComponent(singleSlug)
    const pageUrls = await getPageUrls()

    // Always prefer dynamic CMS page in `pages` collection; render the decoupled block
    // via RenderBlocks if the page hasn't been seeded in CMS yet.
    const singleFallbackBlock = resolveTwoFactorFallbackBlockType(`/${decodedSingle}`, pageUrls)
    if (singleFallbackBlock) {
      const { isEnabled: draft } = await draftMode()
      const resolvedSearchParams = props.searchParams ? await props.searchParams : undefined
      await enforceFrontendTwoFactorSetup({
        url: `/${decodedSingle}`,
        searchParams: resolvedSearchParams,
        isDraftMode: draft,
      })
      try {
        const payload = await getPayload({ config: configPromise })
        const locale = await getRequestLocale()
        const pageRes = await payload.find({
          collection: 'pages',
          where: { slug: { in: [decodedSingle, singleSlug] } },
          limit: 1,
          draft,
          overrideAccess: draft,
          locale: locale as any,
        })
        if (pageRes.docs?.[0] && (draft || !isDraftDocument(pageRes.docs[0]))) {
          return (
            <SinglePage
              page={pageRes.docs[0] as any}
              url={`/${decodedSingle}`}
              draft={draft}
              locale={locale}
              components={props.components}
              fallback={props.fallback}
              searchParams={resolvedSearchParams}
            />
          )
        }
        return renderDynamicFallbackBlock(singleFallbackBlock, props, locale)
      } catch {
        return renderDynamicFallbackBlock(singleFallbackBlock, props)
      }
    }

    return (
      <AsaasPage
        params={Promise.resolve({ slug: singleSlug })}
        searchParams={props.searchParams}
        components={props.components}
        fallback={props.fallback}
      />
    )
  }

  // Multi-segment routes (e.g. /posts/[slug], /products/[id], /services/[slug], /two-factor/setup, /account/security)
  if (segments.length === 2) {
    const [prefix, identifier] = segments
    const decodedId = decodeURIComponent(identifier)
    const url = `/${prefix}/${decodedId}`
    const { isEnabled: draft } = await draftMode()
    const resolvedSearchParams = props.searchParams ? await props.searchParams : undefined

    await enforceFrontendTwoFactorSetup({
      url,
      searchParams: resolvedSearchParams,
      isDraftMode: draft,
    })

    // Check if this is a public user profile route (e.g. /u/[userId])
    const settings = await appSettingsCache()
    const publicProfileSlug = settings?.publicProfileSlug ?? 'u'
    if (prefix === publicProfileSlug) {
      const payload = await getPayload({ config: configPromise })
      const locale = await getRequestLocale()
      const templateMatch = await resolvePageTemplate({
        payload,
        collectionSlug: 'users',
        slugValue: decodedId,
        locale,
        draft,
      })
      if (templateMatch) {
        return (
          <SinglePage
            page={templateMatch.template}
            document={templateMatch.document}
            url={url}
            draft={draft}
            locale={locale}
            components={props.components}
            fallback={props.fallback}
            searchParams={resolvedSearchParams}
          />
        )
      }
      return notFound()
    }

    const pageUrls = await getPageUrls()
    const payload = await getPayload({ config: configPromise })
    const locale = await getRequestLocale()

    // 1. Check if a static CMS page exists in 'pages' collection with slug "prefix/identifier"
    try {
      const pageRes = await payload.find({
        collection: 'pages',
        where: {
          slug: {
            in: [`${prefix}/${decodedId}`, `${prefix}/${identifier}`],
          },
        },
        limit: 1,
        draft,
        overrideAccess: draft,
        locale: locale as any,
      })

      if (pageRes.docs?.[0] && (draft || !isDraftDocument(pageRes.docs[0]))) {
        return (
          <SinglePage
            page={pageRes.docs[0] as any}
            url={url}
            draft={draft}
            locale={locale}
            components={props.components}
            fallback={props.fallback}
            searchParams={resolvedSearchParams}
          />
        )
      }
    } catch (err) {
      if (isDev) {
        console.warn(
          `[AsaasCatchAllPage] CMS page lookup failed for "${prefix}/${decodedId}":`,
          err,
        )
      }
      // Continue to template check
    }

    // 2. Check page-templates collection for matching template and document
    const templateCollectionSlug = resolveTemplateCollectionSlug(prefix, settings)
    const templateMatch = await resolvePageTemplate({
      payload,
      collectionSlug: templateCollectionSlug,
      slugValue: decodedId,
      locale,
      draft,
    })

    if (templateMatch) {
      const { template, document } = templateMatch
      return (
        <SinglePage
          page={template}
          document={document}
          url={url}
          draft={draft}
          locale={locale}
          components={props.components}
          fallback={props.fallback}
          searchParams={resolvedSearchParams}
        />
      )
    }

    // 3. Fallbacks for configured account sub-pages, unsubscribe route, and 2FA pages before seedPages runs
    if (url === pageUrls.accountOrders)
      return renderDynamicFallbackBlock('orderList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountAddresses)
      return renderDynamicFallbackBlock('addressList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountNotifications)
      return renderDynamicFallbackBlock('notificationsList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountBookings)
      return renderDynamicFallbackBlock('bookingsList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountFavourites)
      return renderDynamicFallbackBlock('favouritesList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountReviews)
      return renderDynamicFallbackBlock('reviewsList', props, locale, resolvedSearchParams)
    if (url === pageUrls.accountGiftCards)
      return renderDynamicFallbackBlock('giftCardsList', props, locale, resolvedSearchParams)

    if (
      url === pageUrls.newsletterUnsubscribe ||
      (prefix === 'newsletter' && identifier === 'unsubscribe')
    ) {
      return renderDynamicFallbackBlock(
        'newsletterUnsubscribe',
        props,
        locale,
        resolvedSearchParams,
      )
    }

    const multiFallbackBlock = resolveTwoFactorFallbackBlockType(url, pageUrls)
    if (multiFallbackBlock) {
      return renderDynamicFallbackBlock(multiFallbackBlock, props, locale)
    }

    // No matching page or template found — 404
    return notFound()
  }

  // If more than 2 segments, attempt CMS page match with full path
  const fullSlug = segments.join('/')
  return (
    <AsaasPage
      params={Promise.resolve({ slug: fullSlug })}
      searchParams={props.searchParams}
      components={props.components}
      fallback={props.fallback}
    />
  )
}

export async function asaasCatchAllGenerateMetadata(
  props: AsaasCatchAllPageProps,
): Promise<Metadata> {
  const { slug } = await props.params
  const segments = Array.isArray(slug) ? slug : typeof slug === 'string' ? [slug] : ['home']
  const locale = await getRequestLocale()
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'

  if (segments.length === 1) {
    const singleSlug = segments[0]
    const baseMeta = await asaasPageGenerateMetadata({
      params: Promise.resolve({ slug: singleSlug }),
    })
    const decodedSlug = decodeURIComponent(singleSlug)
    const pageUrls = await getPageUrls()
    const baseUrl = getServerSideURL()
    const pageUrl = decodedSlug === 'home' ? baseUrl : `${baseUrl}/${decodedSlug}`

    const resolvedTitle =
      baseMeta?.title || resolveTwoFactorFallbackTitle(`/${decodedSlug}`, pageUrls, loc)

    return {
      ...baseMeta,
      ...(resolvedTitle ? { title: resolvedTitle } : {}),
      alternates: {
        canonical: pageUrl,
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
    }
  }

  if (segments.length === 2) {
    const [prefix, identifier] = segments
    const decodedId = decodeURIComponent(identifier)

    const pageUrls = await getPageUrls()
    const url = `/${prefix}/${decodedId}`
    if (
      url === pageUrls.newsletterUnsubscribe ||
      (prefix === 'newsletter' && identifier === 'unsubscribe')
    ) {
      return { title: catchAllLocales.titleUnsubscribe[loc] }
    }

    // Check if this is a public user profile route
    const settings = await appSettingsCache()
    const publicProfileSlug = settings?.publicProfileSlug ?? 'u'
    if (prefix === publicProfileSlug) {
      const payload = await getPayload({ config: configPromise })
      const templateMatch = await resolvePageTemplate({
        payload,
        collectionSlug: 'users',
        slugValue: decodedId,
        locale,
        draft: false,
      })
      return {
        title: templateMatch
          ? templateMatch.document?.displayName || templateMatch.document?.name || decodedId
          : decodedId,
      }
    }

    if (url === pageUrls.accountOrders) return { title: catchAllLocales.titleOrderHistory[loc] }
    if (url === pageUrls.accountAddresses)
      return { title: catchAllLocales.titleSavedAddresses[loc] }
    if (url === pageUrls.accountNotifications)
      return { title: catchAllLocales.titleNotifications[loc] }
    if (url === pageUrls.accountBookings) return { title: catchAllLocales.titleBookings[loc] }
    if (url === pageUrls.accountFavourites) return { title: catchAllLocales.titleFavourites[loc] }
    if (url === pageUrls.accountReviews) return { title: catchAllLocales.titleReviews[loc] }
    if (url === pageUrls.accountGiftCards) {
      return { title: loc === 'ar' ? 'بطاقات الهدايا' : 'Gift Cards' }
    }

    // Try resolving from page-templates for dynamic collection items
    try {
      const payload = await getPayload({ config: configPromise })
      const locale = await getRequestLocale()
      const templateCollectionSlug = resolveTemplateCollectionSlug(prefix, settings)
      const templateMatch = await resolvePageTemplate({
        payload,
        collectionSlug: templateCollectionSlug,
        slugValue: decodedId,
        locale,
        draft: false,
      })

      if (templateMatch) {
        const appSettings = await appSettingsCache()
        const metaDoc = templateMatch.document || templateMatch.template
        const meta = generateMeta({ doc: metaDoc, appSettings })
        const baseUrl = getServerSideURL()
        const itemUrl = `${baseUrl}/${prefix}/${decodedId}`

        return {
          ...meta,
          alternates: {
            canonical: itemUrl,
          },
        }
      }
    } catch (err) {
      if (isDev) {
        console.warn(
          `[asaasCatchAllGenerateMetadata] Template resolution failed for "${prefix}/${decodedId}":`,
          err,
        )
      }
      // ignore and fall through to pages-collection last resort
    }

    // Last resort: might be a CMS page whose slug contains a slash (e.g. slug "about/team")
    try {
      return await asaasPageGenerateMetadata({
        params: Promise.resolve({ slug: `${prefix}/${identifier}` }),
      })
    } catch (err) {
      if (isDev) {
        console.warn(
          `[asaasCatchAllGenerateMetadata] CMS page metadata lookup failed for "${prefix}/${identifier}":`,
          err,
        )
      }
      /* fall through */
    }

    // Fallback metadata for CMS auth/account security pages before seedPages runs
    const multiFallbackTitle = resolveTwoFactorFallbackTitle(url, pageUrls, loc)
    if (multiFallbackTitle) return { title: multiFallbackTitle }

    return { title: catchAllLocales.titleNotFound[loc] }
  }

  return asaasPageGenerateMetadata({ params: Promise.resolve({ slug: segments.join('/') }) })
}

export async function asaasCatchAllGenerateStaticParams() {
  const pageParams = await asaasPageGenerateStaticParams()

  const formattedPages = (pageParams || [])
    .filter((p: any) => p.slug != null && p.slug !== '')
    .map((p: any) => ({
      slug: String(p.slug).split('/').filter(Boolean),
    }))
    .filter((entry: { slug: string[] }) => entry.slug.length > 0)

  const payload = await getPayload({ config: configPromise })

  const [postsRes, productsRes, servicesRes] = await Promise.allSettled([
    payload.find({
      collection: 'posts',
      where: withPublishedWhereIfDrafts(payload, 'posts', undefined, false),
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: { slug: true },
    }),
    payload.find({
      collection: 'products' as any,
      where: withPublishedWhereIfDrafts(payload, 'products', SELLABLE_PRODUCT_WHERE, false),
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: { slug: true },
    }),
    payload.find({
      collection: 'services' as any,
      where: withPublishedWhereIfDrafts(payload, 'services', undefined, false),
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: { slug: true },
    }),
  ])

  let postsPrefix = 'posts'
  let productsPrefix = 'products'
  let servicesPrefix = 'services'
  try {
    const settings = await appSettingsCache()
    postsPrefix = settings?.postsSlug || 'posts'
    productsPrefix = settings?.productsSlug || 'products'
    servicesPrefix = settings?.servicesSlug || 'services'
  } catch {
    /* use defaults */
  }

  const formattedPosts =
    postsRes.status === 'fulfilled'
      ? (postsRes.value.docs || [])
          .filter((p: any) => p.slug != null && p.slug !== '')
          .map((p: any) => ({ slug: [postsPrefix, p.slug] }))
      : []

  const productParams =
    productsRes.status === 'fulfilled'
      ? (productsRes.value.docs || [])
          .filter((p: any) => p.slug != null && p.slug !== '')
          .map((p: any) => ({ slug: [productsPrefix, p.slug] }))
      : []

  const serviceParams =
    servicesRes.status === 'fulfilled'
      ? (servicesRes.value.docs || [])
          .filter((s: any) => s.slug != null && s.slug !== '')
          .map((s: any) => ({ slug: [servicesPrefix, s.slug] }))
      : []

  return [...formattedPages, ...formattedPosts, ...productParams, ...serviceParams]
}
