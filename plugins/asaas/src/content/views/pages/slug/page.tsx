import type { Metadata } from 'next'
import { PayloadRedirects } from '@/payload-config/PayloadRedirects'
import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import { draftMode } from 'next/headers'
import { cache } from 'react'
import { generateMeta } from '@/core'
import { getRequestLocale } from '@/core'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import NotFound from '@/app/(frontend)/not-found'
import SinglePage from './SinglePage'
import { AppLocale } from '@/essentials/providers/types'
import { i18n } from '@/essentials/i18n'
import { enforceFrontendTwoFactorSetup } from '@/auth/enforceFrontendTwoFactorSetup'

export async function generateStaticParams() {
  try {
    const payload = await getPayload({ config: configPromise })
    const pages = await payload.find({
      collection: 'pages',
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: {
        slug: true,
      },
    })

    const params = pages.docs
      ?.filter((doc) => {
        return doc.slug != null && doc.slug !== '' && doc.slug !== 'home'
      })
      .map(({ slug }) => {
        return { slug }
      })
    return params
  } catch (error) {
    console.error('Database not reachable during build, skipping static generation', error)
    return []
  }
}

export type AsaasPageProps = {
  params: Promise<{
    slug?: string
  }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
  components?: Record<string, React.ComponentType<any>>
  fallback?: React.ComponentType<{ block: any; index: number; pageId: string }>
}

export default async function Page({
  params: paramsPromise,
  searchParams,
  components,
  fallback,
}: AsaasPageProps) {
  const { isEnabled: draft } = await draftMode()
  const locale = await getRequestLocale()
  const { slug = 'home' } = await paramsPromise
  // Decode to support slugs with special characters
  const decodedSlug = decodeURIComponent(slug)
  const url = '/' + decodedSlug
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  await enforceFrontendTwoFactorSetup({
    url,
    searchParams: resolvedSearchParams,
    isDraftMode: draft,
  })
  let page: RequiredDataFromCollectionSlug<'pages'> | null

  page = await queryPageBySlug({
    slug: decodedSlug,
    locale: locale as any,
  })

  if (!page) {
    return <PayloadRedirects url={url} />
  }

  return (
    <SinglePage
      page={page}
      url={url}
      draft={draft}
      components={components}
      fallback={fallback}
      locale={locale}
      searchParams={resolvedSearchParams}
    />
  )
}

export async function generateMetadata({
  params: paramsPromise,
}: AsaasPageProps): Promise<Metadata> {
  const { slug = 'home' } = await paramsPromise
  // Decode to support slugs with special characters
  const decodedSlug = decodeURIComponent(slug)
  const locale = await getRequestLocale()
  const page = await queryPageBySlug({
    slug: decodedSlug,
    locale: locale as any,
  })

  const appSettings = await appSettingsCache()
  return generateMeta({ doc: page, appSettings })
}

const queryPageBySlug = cache(async ({ slug, locale }: { slug: string; locale: AppLocale }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    draft,
    limit: 1,
    pagination: false,
    overrideAccess: draft,
    locale: locale as any,
    depth: 3, // Ensure nested relationships in Lexical blocks are populated
    where: {
      slug: {
        equals: slug,
      },
    },
  })

  const appSettings = await appSettingsCache()
  const searchSlug = appSettings?.searchSlug || 'search'
  const isSearchPage = slug === searchSlug || slug === 'search'
  const submitTestimonialSlug = appSettings?.submitTestimonialSlug || 'submit-testimonial'
  const isSubmitTestimonialPage = slug === submitTestimonialSlug || slug === 'submit-testimonial'
  const orderConfirmationSlug = (appSettings as any)?.orderConfirmationSlug || 'order-confirmation'
  const isOrderConfirmationPage = slug === orderConfirmationSlug || slug === 'order-confirmation'
  const newsletterUnsubscribeSlug =
    (appSettings as any)?.newsletterUnsubscribeSlug || 'newsletter/unsubscribe'
  const isNewsletterUnsubscribePage =
    slug === newsletterUnsubscribeSlug || slug === 'newsletter/unsubscribe'

  if (result.docs?.[0]) {
    const pageDoc = result.docs[0]
    if (isSearchPage) {
      const localeDict = i18n[locale] || i18n['en'] || {}
      const searchDict = (localeDict as any).search || {}
      const resultsTitle = searchDict.resultsTitle || searchDict.title || 'Search Results'
      const placeholder =
        searchDict.placeholder || 'Search for products, services, posts, or pages...'
      const emptyStateText =
        searchDict.noResultsSubtitle ||
        searchDict.noResultsTitle ||
        'No results found. Try a different search term.'

      const currentLayout = Array.isArray(pageDoc.layout) ? pageDoc.layout : []
      const hasSearchResultsBlock = currentLayout.some((b: any) => b.blockType === 'searchResults')

      if (!hasSearchResultsBlock) {
        pageDoc.layout = [
          ...currentLayout,
          {
            blockType: 'searchResults',
            title: resultsTitle,
            placeholder,
            searchIn: ['posts', 'products', 'services', 'pages'],
            resultsPerPage: 10,
            emptyStateText,
          },
        ]
      } else {
        pageDoc.layout = currentLayout.map((b: any) => {
          if (b.blockType === 'searchResults') {
            const isDefaultTitle =
              !b.title || b.title === 'Search Results' || b.title === 'Search the Site'
            const isDefaultPlaceholder =
              !b.placeholder ||
              b.placeholder.includes('Search for products') ||
              b.placeholder.includes('articles')
            return {
              ...b,
              title: isDefaultTitle ? resultsTitle : b.title,
              placeholder: isDefaultPlaceholder ? placeholder : b.placeholder,
              emptyStateText:
                !b.emptyStateText || b.emptyStateText.includes('different search term')
                  ? emptyStateText
                  : b.emptyStateText,
            }
          }
          return b
        })
      }
    } else if (isSubmitTestimonialPage) {
      const currentLayout = Array.isArray(pageDoc.layout) ? pageDoc.layout : []
      const hasSubmitBlock = currentLayout.some((b: any) => b.blockType === 'submitTestimonial')
      if (!hasSubmitBlock) {
        pageDoc.layout = [
          ...currentLayout,
          {
            blockType: 'submitTestimonial',
          } as any,
        ] as any
      }
    } else if (isOrderConfirmationPage) {
      const currentLayout = Array.isArray(pageDoc.layout) ? pageDoc.layout : []
      const hasOrderConfirmationBlock = currentLayout.some(
        (b: any) => b.blockType === 'orderConfirmation',
      )
      if (!hasOrderConfirmationBlock) {
        pageDoc.layout = [
          ...currentLayout,
          {
            blockType: 'orderConfirmation',
          } as any,
        ] as any
      }
    }
    return pageDoc
  }

  // Dynamically create /search page in pages collection if it doesn't exist
  if (isSearchPage) {
    const localeDict = i18n[locale] || i18n['en'] || {}
    const searchDict = (localeDict as any).search || {}
    const pageTitle = searchDict.pageTitle || searchDict.title || 'Search'
    const resultsTitle = searchDict.resultsTitle || searchDict.title || 'Search Results'
    const placeholder =
      searchDict.placeholder || 'Search for products, services, posts, or pages...'
    const emptyStateText =
      searchDict.noResultsSubtitle ||
      searchDict.noResultsTitle ||
      'No results found. Try a different search term.'

    try {
      const createdPage = await payload.create({
        collection: 'pages',
        data: {
          title: pageTitle,
          slug: slug,
          _status: 'published',
          publishedAt: new Date().toISOString(),
          layout: [
            {
              blockType: 'searchResults',
              title: resultsTitle,
              placeholder,
              searchIn: ['posts', 'products', 'services', 'pages'],
              resultsPerPage: 10,
              emptyStateText,
            },
          ] as any,
        },
        locale: locale as any,
        overrideAccess: true,
      })
      return createdPage as RequiredDataFromCollectionSlug<'pages'>
    } catch {
      return {
        id: 'dynamic-search-page',
        title: pageTitle,
        slug: slug,
        _status: 'published',
        layout: [
          {
            blockType: 'searchResults',
            title: resultsTitle,
            placeholder,
            searchIn: ['posts', 'products', 'services', 'pages'],
            resultsPerPage: 10,
            emptyStateText,
          },
        ],
      } as any
    }
  }

  // Dynamically provide /order-confirmation page if not yet created in pages collection
  if (isOrderConfirmationPage) {
    const isAr = locale === 'ar'
    const pageTitle = isAr ? 'تأكيد الطلب والحجز' : 'Order Confirmation'
    return {
      id: 'dynamic-order-confirmation-page',
      title: pageTitle,
      slug: slug,
      _status: 'published',
      layout: [
        {
          blockType: 'orderConfirmation',
          title: isAr ? 'تم تأكيد طلبك بنجاح! 🎉' : 'Order Confirmed! 🎉',
          subtitle: isAr
            ? 'شكراً لك. تم تأكيد تفاصيل طلبك وإرسال إشعار كامل إلى بريدك الإلكتروني.'
            : 'Thank you. Your order details have been confirmed and sent to your email.',
        },
      ],
    } as any
  }

  // Dynamically provide newsletter unsubscribe fallback if user configured a single-segment slug without seeding the CMS page
  if (isNewsletterUnsubscribePage) {
    const isAr = locale === 'ar'
    return {
      id: 'dynamic-newsletter-unsubscribe-page',
      title: isAr ? 'إلغاء الاشتراك في النشرة البريدية' : 'Newsletter Unsubscribe',
      slug,
      _status: 'published',
      layout: [
        {
          blockType: 'newsletterUnsubscribe',
        },
      ],
    } as any
  }

  return null
})
