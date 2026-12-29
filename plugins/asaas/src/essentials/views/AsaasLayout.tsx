import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import type { Metadata, Viewport } from 'next'
import { cn } from '@/core'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import React from 'react'
import { AdminBar } from '@/essentials/admin/admin-bar'
import { ThemeVariables } from '@/theme/ThemeVariables'
import { Footer } from '@/content/globals/footer/Footer'
import { Providers } from '@/essentials/providers'
import { InitTheme } from '@/theme/InitTheme'
import { mergeOpenGraph } from '@/core'
import { draftMode, headers } from 'next/headers'
import { getAuthSettings } from '@/auth/getAuthSettings'
import { getServerSideURL } from '@/core'
import { Header } from '@/content/globals/header/Header'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import Script from 'next/script'
import { getRequestLocale, getRequestCurrency } from '@/core'
import { getCachedGlobal } from '@/export/payload'
import { AnalyticsTracker } from '@/analytics'
import type { Theme as ThemeGlobal } from '@/payload-types'
import { resolveThemeData } from '@/theme/resolveThemeData'
import type { ThemeGlobalData } from '@/theme/types'
import { type AppLocale, localeDir } from '@/essentials/providers/types'
import { FrontendEditToolbar } from '@bunyaan/payload-frontend-editor/client'
import { CookieBannerWrapper, type CookieConsentGlobalData } from './CookieBannerWrapper'
import { getPaymentSettingsCache } from '@/payments'
import { DEFAULT_ANNOUNCEMENT_INTERVAL, getMarketingSettings } from '@bunyaan/payload-marketing'
import { AnnouncementBar } from '@bunyaan/payload-marketing/client'
import { getRoleChecks, canAccessAdmin } from '@/auth/roleChecks'
import { findBlockComponent, type AsaasComponentOverrides } from '@/export/blocksRegistry'
import { getComponentOverride } from '@/core/extensibility'
import { FloatingCartDrawer } from '@/ecommerce/components/cart/FloatingCartDrawer'
import { LivePresenceTracker } from '@/analytics'
import { PageUrlsProvider } from '@/core/providers/PageUrlsProvider'
import { MustResetPasswordGuard } from '@/auth/components/MustResetPasswordGuard'
import { TwoFactorSetupGuard } from '@/auth/components/TwoFactorSetupGuard'
import { RealtimeToastListener } from '@bunyaan/payload-realtime/client'

export interface AsaasLayoutProps {
  children: React.ReactNode
  /**
   * Custom Header element to render instead of the default Asaas Header.
   * Pass `null` or set `hideHeader={true}` to suppress the header.
   */
  header?: React.ReactNode | null
  /**
   * Custom Header React component reference (Server or Client Component) to render instead of the default Asaas Header.
   * Example: `<AsaasLayout headerComponent={CustomHeader}>`
   */
  headerComponent?: React.ComponentType<any>
  /**
   * Custom Footer element to render instead of the default Asaas Footer.
   * Pass `null` or set `hideFooter={true}` to suppress the footer.
   */
  footer?: React.ReactNode | null
  /**
   * Custom Footer React component reference (Server or Client Component) to render instead of the default Asaas Footer.
   * Example: `<AsaasLayout footerComponent={CustomFooter}>`
   */
  footerComponent?: React.ComponentType<any>
  /**
   * Custom Announcement component or element to render instead of default AnnouncementBar.
   * Pass `null` or set `hideAnnouncement={true}` to suppress the announcement bar.
   */
  announcement?: React.ReactNode | null
  /**
   * Custom React component to render the announcement bar.
   * Receives `{ announcements, interval, countdownComponent }`.
   */
  announcementComponent?: React.ComponentType<any>
  /**
   * Custom React component to render the countdown timer inside announcements.
   * Receives `{ dueDate, textColor, className, onExpire }`.
   */
  countdownComponent?: React.ComponentType<any>
  counterComponent?: React.ComponentType<any>
  /**
   * Convenient boolean toggle to hide the header completely.
   */
  hideHeader?: boolean
  /**
   * Convenient boolean toggle to hide the footer completely.
   */
  hideFooter?: boolean
  /**
   * Convenient boolean toggle to hide the announcement bar completely.
   */
  hideAnnouncement?: boolean
  /**
   * Map of component overrides for layout elements (header, footer, announcement, countdown/counter).
   */
  components?: AsaasComponentOverrides
  /**
   * Whether to include the accessible Skip-to-content anchor and wrap children in `<main id="main-content">`.
   * @default true
   */
  skipToContent?: boolean
  /**
   * Whether to output Schema.org JSON-LD structured data (Organization and WebSite SearchAction).
   * @default true
   */
  enableJsonLd?: boolean
  /**
   * Optional custom Organization JSON-LD structure override.
   */
  organizationJsonLd?: Record<string, any>
  /**
   * Optional custom WebSite JSON-LD structure override.
   */
  websiteJsonLd?: Record<string, any>
  /**
   * Whether to track live visitors via WebSocket/SSE presence.
   * Defaults to CMS appSettings.enableLiveVisitors.
   */
  enableLivePresence?: boolean
  /**
   * Whether to mount the slide-out floating shopping cart drawer.
   * Defaults to CMS appSettings.enableEcommerce.
   */
  enableFloatingCart?: boolean
  /**
   * Custom Cart Drawer element to render instead of the default FloatingCartDrawer.
   * Pass `null` to suppress the drawer.
   */
  cartDrawer?: React.ReactNode | null
  /**
   * Custom Cart Drawer React component to render instead of the default FloatingCartDrawer.
   */
  cartDrawerComponent?: React.ComponentType<any>
  /**
   * Custom Cookie Consent Banner element to render instead of the default CookieBannerWrapper.
   * Pass `null` to suppress the banner.
   */
  cookieBanner?: React.ReactNode | null
  /**
   * Custom Cookie Consent Banner component receiving `{ consentData }`.
   */
  cookieBannerComponent?: React.ComponentType<{ consentData: CookieConsentGlobalData | null }>
}

export async function AsaasLayout({
  children,
  header,
  headerComponent,
  footer,
  footerComponent,
  announcement,
  announcementComponent,
  countdownComponent,
  counterComponent,
  cartDrawer,
  cartDrawerComponent,
  cookieBanner,
  cookieBannerComponent,
  hideHeader = false,
  hideFooter = false,
  hideAnnouncement = false,
  components,
  skipToContent = true,
  enableJsonLd = true,
  organizationJsonLd,
  websiteJsonLd,
  enableLivePresence,
  enableFloatingCart,
}: AsaasLayoutProps) {
  const { isEnabled } = await draftMode()
  const payload = await getResolvedPayload()
  const { user } = await payload.auth({ headers: await headers() })

  const now = new Date().toISOString()
  const mktOpts =
    (payload.config.custom as any)?.marketingOptions ||
    (payload.config.custom as any)?.marketingPluginOptions ||
    {}
  let announcements: any[] = []
  let announcementIntervalMs =
    (typeof mktOpts.announcement?.interval === 'number' &&
    Number.isFinite(mktOpts.announcement.interval) &&
    mktOpts.announcement.interval > 0
      ? mktOpts.announcement.interval
      : DEFAULT_ANNOUNCEMENT_INTERVAL * 1000)

  try {
    const [{ docs }, marketingSettings] = await Promise.all([
      payload.find({
        collection: 'announcements',
        where: {
          and: [
            { enabled: { equals: true } },
            { showFrom: { less_than_equal: now } },
            { showUntil: { greater_than_equal: now } },
          ],
        },
      }),
      getMarketingSettings(payload),
    ])
    announcements = docs
    const intervalSeconds = marketingSettings?.announcementInterval
    if (
      typeof intervalSeconds === 'number' &&
      Number.isFinite(intervalSeconds) &&
      intervalSeconds > 0
    ) {
      announcementIntervalMs = intervalSeconds * 1000
    }
  } catch {
    // Marketing plugin disabled or announcements collection unavailable
  }

  const canViewAdminToolbar = Boolean(user && canAccessAdmin(user))
  const locale = await getRequestLocale()
  const rawCurrency = await getRequestCurrency()
  const dir = localeDir(locale)

  const appSettings = await appSettingsCache()
  const supportedCurrencySet = new Set(
    (appSettings?.supportedCurrencies || []).map((c) => c.trim().toUpperCase()),
  )
  const currency =
    rawCurrency &&
    (supportedCurrencySet.size === 0 || supportedCurrencySet.has(rawCurrency.trim().toUpperCase()))
      ? rawCurrency.trim().toUpperCase()
      : appSettings?.defaultCurrency || 'USD'
  const isLockedForMaintenance =
    appSettings?.maintenanceMode === true &&
    !!appSettings?.maintenancePage &&
    !getRoleChecks().isAdmin(user)

  const authSettings = await getAuthSettings()
  const paymentSettings = await getPaymentSettingsCache()

  // ── Resolve theme data from the CMS theme global ──────────────────────
  const themeGlobal: ThemeGlobal = await getCachedGlobal('theme', 1)()
  const themeData: ThemeGlobalData = resolveThemeData(themeGlobal)

  // Fetch cookie consent behavioral settings — falls back to provider defaults on failure.
  // A single query covers both the provider config (autoDetectRegion, consentDuration) and
  // the banner/modal presentation fields, eliminating a duplicate findGlobal in
  // CookieBannerWrapper.
  let cookieConsentAutoDetect: boolean | undefined
  let cookieConsentDuration: number | undefined
  let cookieConsentData: CookieConsentGlobalData | null = null
  try {
    cookieConsentData = (await payload.findGlobal({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      slug: 'cookie-consent' as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      locale: locale as any,
      depth: 0,
    })) as CookieConsentGlobalData | null
    if (cookieConsentData?.settings) {
      cookieConsentAutoDetect = cookieConsentData.settings.autoDetectRegion ?? undefined
      cookieConsentDuration = cookieConsentData.settings.consentDuration ?? undefined
    }
  } catch {
    // Cookie consent global not registered — CookieConsentProvider will use its defaults
  }

  const baseUrl = getServerSideURL()
  const isLivePresenceActive =
    enableLivePresence !== undefined
      ? enableLivePresence
      : appSettings?.enableLiveVisitors !== false
  const isFloatingCartActive =
    enableFloatingCart !== undefined ? enableFloatingCart : appSettings?.enableEcommerce !== false

  const defaultOrgJsonLd = organizationJsonLd || {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: appSettings?.ogTitle || 'Asaas',
    url: baseUrl,
    logo: `${baseUrl}/icon-bunyaan.png`,
  }

  const defaultWebJsonLd = websiteJsonLd || {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: appSettings?.ogTitle || 'Asaas',
    url: baseUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <html
      className={cn(GeistSans.variable, GeistMono.variable)}
      dir={dir}
      lang={locale}
      suppressHydrationWarning
    >
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        {appSettings?.adsenseId && (
          <>
            <meta name="google-adsense-account" content={appSettings?.adsenseId} />
            <Script
              async
              id="adsbygoogle-init"
              strategy="afterInteractive"
              crossOrigin="anonymous"
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${appSettings?.adsenseId}`}
            />
          </>
        )}
        <InitTheme />
        <ThemeVariables themeData={themeData} />
        <link href="/favicon.ico" rel="icon" sizes="any" />
      </head>
      <body>
        <PageUrlsProvider>
          <Providers
            authSettings={authSettings!}
            appSettings={appSettings!}
            paymentSettings={paymentSettings}
            themeData={themeData}
            initialLocale={locale as AppLocale}
            initialCurrency={currency}
            cookieConsentAutoDetect={cookieConsentAutoDetect}
            cookieConsentDuration={cookieConsentDuration}
          >
            <AnalyticsTracker />
            {isLivePresenceActive && <LivePresenceTracker enabled={true} />}
            {enableJsonLd && (
              <>
                <script
                  type="application/ld+json"
                  dangerouslySetInnerHTML={{ __html: JSON.stringify(defaultOrgJsonLd) }}
                />
                <script
                  type="application/ld+json"
                  dangerouslySetInnerHTML={{ __html: JSON.stringify(defaultWebJsonLd) }}
                />
              </>
            )}
            <MustResetPasswordGuard />
            <TwoFactorSetupGuard />
            {canViewAdminToolbar && (
              <AdminBar
                adminBarProps={{
                  preview: isEnabled,
                }}
              />
            )}
            {Boolean(user) && <RealtimeToastListener locale={locale} />}
            {!hideAnnouncement &&
              announcement !== null &&
              announcements &&
              announcements.length > 0 &&
              (announcement !== undefined
                ? announcement
                : (() => {
                    const CustomAnnouncement =
                      announcementComponent ||
                      components?.announcement ||
                      findBlockComponent('announcement') ||
                      mktOpts.announcement?.component ||
                      mktOpts.components?.announcement
                    const CustomCountdown =
                      countdownComponent ||
                      counterComponent ||
                      components?.countdown ||
                      components?.counter ||
                      findBlockComponent('countdown') ||
                      findBlockComponent('counter') ||
                      mktOpts.announcement?.counterComponent ||
                      mktOpts.components?.counter ||
                      mktOpts.components?.countdown

                    if (CustomAnnouncement) {
                      return (
                        <CustomAnnouncement
                          announcements={announcements}
                          interval={announcementIntervalMs}
                          countdownComponent={CustomCountdown}
                        />
                      )
                    }

                    return (
                      <AnnouncementBar
                        announcements={announcements}
                        interval={announcementIntervalMs}
                        countdownComponent={CustomCountdown}
                      />
                    )
                  })())}
            {!isLockedForMaintenance &&
              !hideHeader &&
              (header !== undefined
                ? header
                : (() => {
                    const CustomHeader =
                      headerComponent || components?.header || findBlockComponent('header')
                    return CustomHeader ? (
                      <CustomHeader
                        locale={locale}
                        dir={dir}
                        currency={currency}
                        isLoggedIn={Boolean(user)}
                      />
                    ) : (
                      <Header />
                    )
                  })())}
            {skipToContent ? (
              <>
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:ring-2 focus:ring-ring focus:rounded-md shadow-lg"
                >
                  Skip to main content
                </a>
                <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col outline-none">
                  {children}
                </main>
              </>
            ) : (
              children
            )}
            {!isLockedForMaintenance &&
              !hideFooter &&
              (footer !== undefined
                ? footer
                : (() => {
                    const CustomFooter =
                      footerComponent || components?.footer || findBlockComponent('footer')
                    return CustomFooter ? (
                      <CustomFooter
                        locale={locale}
                        dir={dir}
                        currency={currency}
                        isLoggedIn={Boolean(user)}
                      />
                    ) : (
                      <Footer />
                    )
                  })())}
            {isFloatingCartActive &&
              cartDrawer !== null &&
              (cartDrawer !== undefined
                ? cartDrawer
                : (() => {
                    const CustomCartDrawer =
                      cartDrawerComponent ||
                      components?.cartDrawer ||
                      components?.['cart-drawer'] ||
                      components?.CartDrawer ||
                      findBlockComponent('cartDrawer') ||
                      getComponentOverride('CartDrawer') ||
                      getComponentOverride('cartDrawer')
                    return CustomCartDrawer ? <CustomCartDrawer /> : <FloatingCartDrawer />
                  })())}
            <FrontendEditToolbar />
            {cookieBanner !== null &&
              (cookieBanner !== undefined
                ? cookieBanner
                : (() => {
                    const CustomCookieBanner =
                      cookieBannerComponent ||
                      components?.cookieBanner ||
                      components?.['cookie-banner'] ||
                      components?.CookieBanner ||
                      findBlockComponent('cookieBanner') ||
                      getComponentOverride('CookieBanner') ||
                      getComponentOverride('cookieBanner')
                    return CustomCookieBanner ? (
                      <CustomCookieBanner consentData={cookieConsentData} />
                    ) : (
                      <CookieBannerWrapper consentData={cookieConsentData} />
                    )
                  })())}
          </Providers>
        </PageUrlsProvider>
      </body>
    </html>
  )
}

export async function asaasGenerateMetadata(overrides?: Partial<Metadata>): Promise<Metadata> {
  const appSettings = await appSettingsCache()
  const baseUrl = getServerSideURL()
  const siteName = appSettings?.ogTitle || 'Asaas'
  const description =
    appSettings?.ogDescription ||
    'A high-performance, accessible, and SEO-optimized website template powered by Next.js and Payload CMS.'

  const baseOg = await mergeOpenGraph(undefined, appSettings)

  const defaultMeta: Metadata = {
    metadataBase: new URL(baseUrl),
    title: {
      default: `${siteName} Foundation`,
      template: `%s | ${siteName}`,
    },
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    alternates: {
      canonical: baseUrl,
      languages: {
        'en-US': `${baseUrl}/en`,
        'ar-SA': `${baseUrl}/ar`,
      },
    },
    openGraph: {
      type: 'website',
      siteName,
      locale: 'en_US',
      alternateLocale: ['ar_SA'],
      ...baseOg,
    },
    twitter: {
      card: 'summary_large_image',
      creator: '@payloadcms',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: siteName,
    },
    icons: {
      icon: appSettings?.faviconUpdatedAt
        ? `/favicon.ico?v=${appSettings.faviconUpdatedAt}`
        : '/favicon.ico',
      shortcut: appSettings?.faviconUpdatedAt
        ? `/favicon.ico?v=${appSettings.faviconUpdatedAt}`
        : '/favicon.ico',
      apple: appSettings?.faviconUpdatedAt
        ? `/favicon.ico?v=${appSettings.faviconUpdatedAt}`
        : '/favicon.ico',
    },
    formatDetection: {
      telephone: false,
    },
  }

  if (!overrides) return defaultMeta

  return {
    ...defaultMeta,
    ...overrides,
    title:
      typeof overrides.title === 'string'
        ? {
            default: overrides.title,
            template: `%s | ${overrides.title}`,
          }
        : overrides.title || defaultMeta.title,
    openGraph: {
      ...defaultMeta.openGraph,
      ...overrides.openGraph,
    },
    twitter: {
      ...defaultMeta.twitter,
      ...overrides.twitter,
    },
    alternates: {
      ...defaultMeta.alternates,
      ...overrides.alternates,
    },
    robots: overrides.robots ?? defaultMeta.robots,
  }
}

export const asaasViewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
}
