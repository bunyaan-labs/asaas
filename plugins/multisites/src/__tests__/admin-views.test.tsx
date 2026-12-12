import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@payloadcms/ui', () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
  useTranslation: () => ({ i18n: { language: 'en' } }),
  useConfig: () => ({ config: { routes: { admin: '/admin', api: '/api' } } }),
}))
import { AgentPairingPanel } from '../admin/components/AgentPairingPanel'
import { ConnectRealtimeCloudBanner } from '../admin/components/ConnectRealtimeCloudBanner'
import { DashboardHomeLink } from '../admin/components/DashboardHomeLink'
import { LiveConnectionPill } from '../admin/components/LiveConnectionPill'
import { LiveTickerValue } from '../admin/components/LiveTickerValue'
import { NetworkOverviewWidget } from '../admin/components/NetworkOverviewWidget'
import { NetworkNavLink } from '../admin/components/NetworkNavLink'
import { SecurityScoreGauge } from '../admin/components/SecurityScoreGauge'
import { SiteStatusBadge } from '../admin/components/SiteStatusBadge'
import {
  MULTISITES_NAV_LINK_PATH,
  MULTISITES_OVERVIEW_WIDGET_PATH,
  MULTISITES_OVERVIEW_WIDGET_SLUG,
} from '../export/admin'
import { multisitesPlugin } from '../plugin'
import { NetworkDashboardViewClient } from '../admin/views/NetworkDashboardView.client'
import { EventsFeedViewClient } from '../admin/views/EventsFeedView.client'
import { SecurityCenterViewClient } from '../admin/views/SecurityCenterView.client'
import {
  extractSiteIdFromPathname,
  extractSiteIdFromViewProps,
} from '../admin/views/siteRouteParams'
import { resolveAdminViewAuthRedirect } from '../admin/views/adminViewAuth'
import { buildPageNumbers, matchesSiteQuery, paginateItems } from '../admin/views/siteListUtils'
import {
  createSitePreviewEndpoint,
  inlinePreviewStylesheets,
  resetSitePreviewCache,
  rewriteAndSanitizeCss,
  sanitizeHomepagePreviewHtml,
} from '../hub/endpoints/sitePreview'
import type { LiveSnapshotData } from '../client/hooks/useMultisitesLive'

const SAMPLE_SNAPSHOT: LiveSnapshotData = {
  serverTime: '2026-11-24T12:00:00.000Z',
  realtimeCloudActive: false,
  fleetTotals: {
    totalSites: 2,
    online: 1,
    degraded: 0,
    offline: 1,
    maintenance: 0,
    paused: 0,
    pending: 0,
    openIncidents: 1,
    criticalIncidents: 1,
    outdatedSites: 1,
    expiringSslSites: 0,
    orders24h: 42,
    pendingOrders: 3,
    openRefunds: 1,
    bookingsToday: 5,
    failedTransactions24h: 1,
    revenue24h: { USD: 3200 },
    activeVisitors: 19,
    unreadContacts: 4,
    pendingBookings: 2,
  },
  sites: [
    {
      id: 's1',
      name: 'Alpha Store',
      siteId: 'alpha-store',
      url: 'https://alpha.example.com',
      environment: 'production',
      status: 'online',
      lastLatencyMs: 85,
      sslDaysRemaining: 45,
      ssoEnabled: true,
      versionStatus: 'up_to_date',
      installedVersions: {
        payload: '3.96.0',
        bunyaanPackages: { '@bunyaan/asaas': '1.0.3' },
      },
      securityScore: 95,
      openIncidents: 0,
      latestSummary: {
        metrics: {
          ecommerce: {
            orders24h: 42,
            pendingOrders: 3,
            revenue24h: { USD: 3200 },
            openRefunds: 1,
            failedTransactions24h: 1,
          },
          reservations: {
            bookingsToday: 5,
            pendingBookings: 2,
          },
          content: {
            unreadContacts: 4,
            pendingReviews: 2,
          },
          analytics: { activeVisitors: 19 },
        },
      },
    },
  ],
  recentEvents: [
    {
      id: 'ev-1',
      site: { id: 's1', name: 'Alpha Store' },
      category: 'commerce',
      eventType: 'commerce.order_placed',
      severity: 'info',
      title: 'Order #1042 placed ($120)',
      deepLinkPath: '/admin/collections/orders/1042',
      occurredAt: '2026-11-24T11:59:00.000Z',
    },
  ],
  openIncidents: [
    {
      id: 'inc-1',
      site: { id: 's1', name: 'Alpha Store' },
      severity: 'critical',
      status: 'open',
      title: 'Missing FIELD_ENCRYPTION_KEY',
      description: 'Encryption key not set in production.',
      occurrenceCount: 1,
    },
  ],
}

describe('Multisites Admin Components & Bilingual Views (EN / AR RTL)', () => {
  it('renders status badges, gauges, connection pills, tickers, and cloud CTA banner', () => {
    const onlineEn = renderToStaticMarkup(
      React.createElement(SiteStatusBadge, { status: 'online', locale: 'en' }),
    )
    expect(onlineEn).toContain('Online')

    const offlineAr = renderToStaticMarkup(
      React.createElement(SiteStatusBadge, { status: 'offline', locale: 'ar' }),
    )
    expect(offlineAr).toContain('غير متصل')

    const gauge = renderToStaticMarkup(
      React.createElement(SecurityScoreGauge, { score: 88, openIssues: 2 }),
    )
    expect(gauge).toContain('88/100')
    expect(gauge).toContain('(2)')

    const ticker = renderToStaticMarkup(
      React.createElement(LiveTickerValue, { value: '42', isHighlighted: true }),
    )
    expect(ticker).toContain('multisites-ticker--flash')

    const livePill = renderToStaticMarkup(
      React.createElement(LiveConnectionPill, {
        mode: 'live',
        presenceMembers: [{ id: 'u1', email: 'a@b.com' }],
        locale: 'en',
      }),
    )
    expect(livePill).toContain('Live · Bunyaan Cloud')
    expect(livePill).toContain('1 online')

    const bannerAr = renderToStaticMarkup(
      React.createElement(ConnectRealtimeCloudBanner, { visible: true, locale: 'ar' }),
    )
    expect(bannerAr).toContain('ربط سحابة بنيان الفورية')
    expect(bannerAr).toContain('https://hub.bunyaan.io')
    expect(bannerAr).toContain('/admin/globals/notification-settings')

    const bannerEn = renderToStaticMarkup(
      React.createElement(ConnectRealtimeCloudBanner, { visible: true, locale: 'en' }),
    )
    expect(bannerEn).toContain('SMTP Email-Only Mode')
    expect(bannerEn).toContain('Subscribe to Bunyaan Realtime Cloud')
    expect(bannerEn).toContain('https://hub.bunyaan.io')

    const pairingPanelEn = renderToStaticMarkup(React.createElement(AgentPairingPanel))
    expect(pairingPanelEn).toContain('Self-Hosted Hub')
    expect(pairingPanelEn).toContain('Free &amp; Open-Source')
    expect(pairingPanelEn).toContain('Pair with Self-Hosted Hub')
    expect(pairingPanelEn).toContain('Bunyaan Cloud Hub (hub.bunyaan.io)')
    expect(pairingPanelEn).toContain('Early Access · Realtime Included')

    const pairingPanelCloudEn = renderToStaticMarkup(
      React.createElement(AgentPairingPanel, { initialProviderMode: 'bunyaan-cloud' }),
    )
    expect(pairingPanelCloudEn).toContain('https://hub.bunyaan.io/connect')
    expect(pairingPanelCloudEn).toContain('Early Access')
  })

  it('renders NetworkDashboardViewClient, EventsFeedViewClient, SecurityCenterViewClient, and Widget in EN & AR RTL', () => {
    const widgetHtml = renderToStaticMarkup(
      React.createElement(NetworkOverviewWidget, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(widgetHtml).toContain('Network Hub Overview')
    expect(widgetHtml).toContain('href="/admin/multisites"')
    expect(widgetHtml).toContain('href="/admin/multisites/events"')
    expect(widgetHtml).toContain('href="/admin/multisites/security"')
    expect(widgetHtml).toContain('Connected Websites')
    expect(widgetHtml).toContain('Critical Alerts &amp; Events')
    expect(widgetHtml).toContain('Fleet Security Score')
    expect(widgetHtml).toContain('95/100')
    expect(widgetHtml).toContain('42')

    const widgetArHtml = renderToStaticMarkup(
      React.createElement(NetworkOverviewWidget, {
        locale: 'ar',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(widgetArHtml).toContain('dir="rtl"')
    expect(widgetArHtml).toContain('نظرة عامة على شبكة المواقع')
    expect(widgetArHtml).toContain('المواقع المرتبطة')
    expect(widgetArHtml).toContain('التنبيهات والأحداث الحرجة')

    const dashEn = renderToStaticMarkup(
      React.createElement(NetworkDashboardViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(dashEn).toContain('Alpha Store')
    expect(dashEn).toContain('/api/multisites/hub/sites/s1/preview')
    expect(dashEn).toContain('sandbox=""')
    expect(dashEn).toContain('USD 3,200')
    expect(dashEn).toContain('Unread Messages')
    expect(dashEn).toContain('Open Refunds')
    expect(dashEn).toContain('Order #1042 placed')

    const dashAr = renderToStaticMarkup(
      React.createElement(NetworkDashboardViewClient, {
        locale: 'ar',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(dashAr).toContain('dir="rtl"')
    expect(dashAr).toContain('مركز قيادة شبكة المواقع')
    expect(dashAr).toContain('Alpha Store')
    expect(dashAr).toContain('/api/multisites/hub/sites/s1/preview')
    expect(dashAr).toContain('رسائل التواصل')
    expect(dashAr).toContain('الاستردادات')
    expect(dashAr).toContain('الإنتاج')
    expect(dashAr).not.toContain('Bulk')
    expect(dashAr).not.toContain('Confirm Remote Action')

    const eventsHtml = renderToStaticMarkup(
      React.createElement(EventsFeedViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(eventsHtml).toContain('Order #1042 placed')
    expect(eventsHtml).toContain('Acknowledge')

    const eventsArHtml = renderToStaticMarkup(
      React.createElement(EventsFeedViewClient, {
        locale: 'ar',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(eventsArHtml).toContain('dir="rtl"')
    expect(eventsArHtml).toContain('تأكيد المراجعة')
    expect(eventsArHtml).toContain('جميع الفئات')
    expect(eventsArHtml).not.toContain('All Categories')
    expect(eventsArHtml).not.toContain('All Severities')

    const secHtml = renderToStaticMarkup(
      React.createElement(SecurityCenterViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(secHtml).toContain('Missing FIELD_ENCRYPTION_KEY')
  })

  it('mounts NetworkNavLink in beforeNavLinks and renders titled collapsible EN/AR RTL nav groups', () => {
    const hubConfig = multisitesPlugin({ role: 'hub' })({} as any) as any
    expect(hubConfig?.admin?.components?.beforeNavLinks).toContain(MULTISITES_NAV_LINK_PATH)
    expect(hubConfig?.admin?.components?.afterNavLinks ?? []).not.toContain(
      MULTISITES_NAV_LINK_PATH,
    )

    const navEn = renderToStaticMarkup(React.createElement(NetworkNavLink, { locale: 'en' }))
    expect(navEn).toContain('nav-group multisites-nav-group')
    expect(navEn).toContain('aria-expanded="true"')
    expect(navEn).toContain('Network Command')
    expect(navEn).toContain('href="/admin/multisites"')
    expect(navEn).toContain('href="/admin/multisites/events"')
    expect(navEn).toContain('href="/admin/multisites/security"')

    const navAr = renderToStaticMarkup(React.createElement(NetworkNavLink, { locale: 'ar' }))
    expect(navAr).toContain('dir="rtl"')
    expect(navAr).toContain('مركز قيادة الشبكة')
    expect(navAr).toContain('مركز إدارة الشبكة')
  })

  it('registers movable/hideable NetworkOverviewWidget in admin.dashboard instead of beforeDashboard', () => {
    const standaloneHub = multisitesPlugin({ role: 'hub' })({} as any) as any
    expect(standaloneHub?.admin?.components?.beforeDashboard ?? []).not.toContain(
      MULTISITES_OVERVIEW_WIDGET_PATH,
    )

    const widgets = standaloneHub?.admin?.dashboard?.widgets ?? []
    const widgetDef = widgets.find((w: any) => w?.slug === MULTISITES_OVERVIEW_WIDGET_SLUG)
    expect(widgetDef).toBeDefined()
    expect(widgetDef.Component).toBe(MULTISITES_OVERVIEW_WIDGET_PATH)
    expect(widgetDef.minWidth).toBe('medium')
    expect(widgetDef.maxWidth).toBe('full')
    expect(widgetDef.label({ i18n: { language: 'en' } })).toBe('Network Hub Overview')
    expect(widgetDef.label({ i18n: { language: 'ar' } })).toBe('نظرة عامة على شبكة المواقع')

    expect(standaloneHub.admin.dashboard.defaultLayout.map((item: any) => item.widgetSlug)).toEqual(
      [MULTISITES_OVERVIEW_WIDGET_SLUG, 'collections'],
    )

    const asaasLikeHub = multisitesPlugin({ role: 'hub' })({
      admin: {
        dashboard: {
          widgets: [{ slug: 'welcome', Component: '@/essentials/admin/welcome/Widget' }],
          defaultLayout: () => [
            { widgetSlug: 'welcome', width: 'full' },
            { widgetSlug: 'quick-stats', width: 'full' },
          ],
        },
      },
    } as any) as any

    const syncLayout = asaasLikeHub.admin.dashboard.defaultLayout({ req: {} })
    expect(Array.isArray(syncLayout)).toBe(true)
    expect(syncLayout.map((item: any) => item.widgetSlug)).toEqual([
      'welcome',
      MULTISITES_OVERVIEW_WIDGET_SLUG,
      'quick-stats',
    ])
  })
})

describe('multisitesPlugin disable & hidden controls', () => {
  it('mounts nothing when enabled: false or disabled: true', () => {
    const baseConfig = {
      collections: [{ slug: 'users', fields: [] }],
      globals: [{ slug: 'site-settings', fields: [] }],
      endpoints: [{ path: '/ping', method: 'get', handler: async () => new Response('ok') }],
      admin: {
        components: { beforeNavLinks: ['@/existing/Nav'] },
        dashboard: { widgets: [{ slug: 'welcome', Component: '@/Welcome' }] },
      },
    } as any

    const disabledByFlag = multisitesPlugin({ role: 'hub', disabled: true })(baseConfig) as any
    expect(disabledByFlag.collections).toHaveLength(1)
    expect(disabledByFlag.globals).toHaveLength(1)
    expect(disabledByFlag.endpoints).toHaveLength(1)
    expect(disabledByFlag.admin.components.beforeNavLinks).toEqual(['@/existing/Nav'])
    expect(disabledByFlag.admin.dashboard.widgets).toHaveLength(1)

    const disabledByEnabled = multisitesPlugin({ role: 'both', enabled: false })(baseConfig) as any
    expect(disabledByEnabled.collections).toHaveLength(1)
    expect(disabledByEnabled.globals).toHaveLength(1)
    expect(disabledByEnabled.endpoints).toHaveLength(1)
    expect(disabledByEnabled.admin.components.beforeNavLinks).toEqual(['@/existing/Nav'])
    expect(disabledByEnabled.admin.dashboard.widgets).toHaveLength(1)
  })

  it('keeps endpoints & tasks active while hiding all Admin UI when hidden: true', () => {
    const hiddenHub = multisitesPlugin({ role: 'hub', hidden: true })({} as any) as any
    const msCollectionSlugs = [
      'multisites-sites',
      'multisites-health-checks',
      'multisites-events',
      'multisites-security-incidents',
      'multisites-audit-logs',
    ]
    for (const slug of msCollectionSlugs) {
      const col = hiddenHub.collections.find((c: any) => c.slug === slug)
      expect(col).toBeDefined()
      expect(col.admin?.hidden).toBe(true)
    }

    const hubSettings = hiddenHub.globals.find((g: any) => g.slug === 'multisites-hub-settings')
    expect(hubSettings?.admin?.hidden).toBe(true)
    expect(hiddenHub.endpoints.length).toBeGreaterThan(0)
    expect(hiddenHub.jobs?.tasks?.length).toBeGreaterThan(0)
    expect(hiddenHub.admin?.components?.beforeNavLinks ?? []).not.toContain(
      MULTISITES_NAV_LINK_PATH,
    )
    expect(hiddenHub.admin?.dashboard?.widgets ?? []).toEqual([])
    expect(hiddenHub.admin?.components?.views?.multisitesDashboard).toBeUndefined()
    expect(hiddenHub.admin?.components?.views?.multisitesSiteDetail).toBeUndefined()
    expect(hiddenHub.admin?.components?.views?.multisitesEvents).toBeUndefined()
    expect(hiddenHub.admin?.components?.views?.multisitesSecurity).toBeUndefined()

    const hiddenAgent = multisitesPlugin({ role: 'agent', hidden: true })({} as any) as any
    const agentSettings = hiddenAgent.globals.find(
      (g: any) => g.slug === 'multisites-agent-settings',
    )
    expect(agentSettings?.admin?.hidden).toBe(true)
    expect(hiddenAgent.endpoints.length).toBeGreaterThan(0)
    expect(hiddenAgent.jobs?.tasks?.length).toBeGreaterThan(0)
  })
})

describe('SiteDetailView route parameter extraction', () => {
  it('extracts siteId from Payload catch-all params.segments and pathname fallbacks', () => {
    expect(
      extractSiteIdFromViewProps({
        params: { segments: ['multisites', 'sites', '6b05921099d5056253c64f5f'] },
      }),
    ).toBe('6b05921099d5056253c64f5f')

    expect(
      extractSiteIdFromViewProps({
        params: { segments: ['multisites', 'sites', 'my%20site'] },
      }),
    ).toBe('my site')

    expect(
      extractSiteIdFromViewProps({
        params: { siteId: 'asaas-demo' },
      }),
    ).toBe('asaas-demo')

    expect(
      extractSiteIdFromViewProps({
        params: { segments: ['multisites'] },
        initPageResult: {
          req: { url: '/admin/multisites/sites/asaas-demo?tab=overview' },
        },
      }),
    ).toBe('asaas-demo')

    expect(extractSiteIdFromPathname('/admin/multisites/sites/6b05921099d5056253c64f5f')).toBe(
      '6b05921099d5056253c64f5f',
    )
  })
})

describe('Site search, pagination & thumbnail refresh', () => {
  it('matches sites by title, slug (siteId), domain, and hyphen/space normalized tokens', () => {
    const sampleSite = {
      name: 'Alpha Store',
      siteId: 'alpha-store-prod',
      url: 'https://shop.alpha.example.com',
      clientGroup: 'VIP Clients',
    }

    expect(matchesSiteQuery(sampleSite, '')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'alpha store')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'alpha-store-prod')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'store-prod')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'alpha-store')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'alpha store prod')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'shop.alpha.example')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'vip')).toBe(true)
    expect(matchesSiteQuery(sampleSite, 'nonexistent-slug')).toBe(false)
  })

  it('paginates lists cleanly and builds page numbers with ellipsis for larger fleets', () => {
    const items = Array.from({ length: 28 }, (_, i) => i + 1)
    const p1 = paginateItems(items, 1, 12)
    expect(p1.items).toHaveLength(12)
    expect(p1.startIndex).toBe(1)
    expect(p1.endIndex).toBe(12)
    expect(p1.totalPages).toBe(3)

    const clamped = paginateItems(items, 99, 12)
    expect(clamped.page).toBe(3)
    expect(clamped.items).toEqual([25, 26, 27, 28])
    expect(clamped.startIndex).toBe(25)
    expect(clamped.endIndex).toBe(28)

    expect(buildPageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(buildPageNumbers(6, 12)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12])
  })

  it('renders Refresh Thumbnails, slug badges, and pagination controls on NetworkDashboardViewClient', () => {
    const sites15 = Array.from({ length: 15 }, (_, idx) => {
      const n = String(idx + 1).padStart(2, '0')
      return {
        ...SAMPLE_SNAPSHOT.sites[0],
        id: `id-${n}`,
        name: `Spoke Site ${n}`,
        siteId: `spoke-site-${n}`,
        url: `https://site-${n}.example.com`,
      }
    })

    const html = renderToStaticMarkup(
      React.createElement(NetworkDashboardViewClient, {
        locale: 'en',
        initialSnapshot: {
          ...SAMPLE_SNAPSHOT,
          sites: sites15,
        },
      }),
    )

    expect(html).toContain('Search by title, slug (Site ID)')
    expect(html).toContain('Refresh Thumbnails')
    expect(html).toContain('Refresh homepage preview')
    expect(html).toContain('spoke-site-01')
    expect(html).toContain('Spoke Site 01')
    expect(html).toContain('Spoke Site 12')
    expect(html).not.toContain('Spoke Site 13')
    expect(html).toContain('multisites-pagination')
    expect(html).toContain('Per page')
    expect(html).toContain('Next')
  })

  it('bypasses preview cache and sets no-store headers on GET /preview?refresh=1', async () => {
    resetSitePreviewCache()
    const origFetch = globalThis.fetch
    let callCount = 0

    try {
      globalThis.fetch = (async () => {
        callCount += 1
        return new Response(
          `<!doctype html><html><head><title>Preview</title></head><body><h1>${
            callCount === 1 ? 'First Homepage' : 'Updated Homepage'
          }</h1></body></html>`,
          {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          },
        )
      }) as any

      const endpoint = createSitePreviewEndpoint()
      const fakeReqBase = {
        user: { id: 'admin-1', role: 'admin', email: 'admin@hub.local' },
        routeParams: { id: 's1' },
        payload: {
          config: { custom: {} },
          findByID: async () => ({
            id: 's1',
            name: 'Public Spoke',
            siteId: 'public-spoke',
            url: 'https://93.184.216.34',
            status: 'online',
          }),
        },
      }

      const cachedRes1 = await endpoint.handler({
        ...fakeReqBase,
        url: 'http://localhost:3040/api/multisites/hub/sites/s1/preview',
      } as any)
      const html1 = await cachedRes1.text()
      expect(html1).toContain('First Homepage')
      expect(cachedRes1.headers.get('cache-control')).toBe('private, max-age=300')
      expect(cachedRes1.headers.get('x-multisites-preview-captured-at')).toBeTruthy()
      expect(callCount).toBe(1)

      // Without ?refresh=1 it serves cached copy without calling fetch again
      const cachedRes2 = await endpoint.handler({
        ...fakeReqBase,
        url: 'http://localhost:3040/api/multisites/hub/sites/s1/preview',
      } as any)
      expect(await cachedRes2.text()).toContain('First Homepage')
      expect(callCount).toBe(1)

      // With ?refresh=1 it clears cache and returns Updated Homepage with no-store
      const refreshedRes = await endpoint.handler({
        ...fakeReqBase,
        url: 'http://localhost:3040/api/multisites/hub/sites/s1/preview?refresh=1&v=1',
      } as any)
      const htmlRefreshed = await refreshedRes.text()
      expect(htmlRefreshed).toContain('Updated Homepage')
      expect(refreshedRes.headers.get('cache-control')).toBe('private, no-store, max-age=0')
      expect(callCount).toBe(2)
    } finally {
      globalThis.fetch = origFetch
      resetSitePreviewCache()
    }
  })

  it('rewriteAndSanitizeCss resolves relative URLs, keeps safe schemes, and neutralizes dangerous CSS', () => {
    const rawCss = [
      '@charset "UTF-8";',
      '@font-face { src: url(../media/font.woff2) format("woff2"); }',
      ".hero { background-image: url('/images/hero.png'); }",
      '.icon { mask-image: url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E"); }',
      '.blob { background: url(blob:https://example.com/123); }',
      '.clip { clip-path: url(#hero-clip); }',
      '.cdn { src: url("https://cdn.example.com/theme.woff2"); }',
      '.proto { background: url("//cdn.example.com/bg.png"); }',
      '.xss1 { content: "</style><script>alert(1)</script>"; }',
      '.xss2 { background: url("javascript:alert(1)"); -moz-binding: url("x"); width: expression(alert(1)); }',
    ].join('\n')

    const rewritten = rewriteAndSanitizeCss(
      rawCss,
      'http://localhost:3030/_next/static/css/app.css',
    )

    expect(rewritten).not.toContain('@charset')
    expect(rewritten).toContain('http://localhost:3030/_next/static/media/font.woff2')
    expect(rewritten).toContain('http://localhost:3030/images/hero.png')
    expect(rewritten).toContain('url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E")')
    expect(rewritten).toContain('url(blob:https://example.com/123)')
    expect(rewritten).toContain('url(#hero-clip)')
    expect(rewritten).toContain('url("https://cdn.example.com/theme.woff2")')
    expect(rewritten).toContain('url("//cdn.example.com/bg.png")')
    expect(rewritten.toLowerCase()).not.toContain('</style>')
    expect(rewritten).toContain('\\3c /style')
    expect(rewritten).not.toContain('javascript:')
    expect(rewritten).toContain('url("about:invalid")')
    expect(rewritten).toContain('blocked-expression(')
    expect(rewritten).toContain('-moz-blocked-binding')
  })

  it('sanitizeHomepagePreviewHtml promotes deferred stylesheets, sets light theme default, and settles animations', () => {
    const rawHtml = [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<link rel="stylesheet" href="/deferred.css" media="print" onload="this.media=\'all\'" crossorigin="anonymous" integrity="sha384-abc">',
      '<link rel="preload" as="style" href="/lazy.css" onload="this.onload=null;this.rel=\'stylesheet\'">',
      '<style>.prose::after { content: "onclick=ignore-inside-css"; }</style>',
      '</head>',
      '<body onclick="alert(1)"><a href="javascript:alert(1)">Hi</a><p>Keep text onclick=example in body</p></body>',
      '</html>',
    ].join('')

    const sanitized = sanitizeHomepagePreviewHtml(rawHtml, 'https://93.184.216.34')
    expect(sanitized).toContain('<html data-theme="light" lang="en">')
    expect(sanitized).toContain('media="all"')
    expect(sanitized).toContain('rel="stylesheet"')
    expect(sanitized).not.toContain('crossorigin')
    expect(sanitized).not.toContain('integrity')
    expect(sanitized).not.toContain('onclick="alert(1)"')
    expect(sanitized).not.toContain('javascript:alert')
    expect(sanitized).toContain('content: "onclick=ignore-inside-css"')
    expect(sanitized).toContain('Keep text onclick=example in body')
    expect(sanitized).toContain('animation-duration: 0.001ms !important')
    expect(sanitized).not.toContain('animation-play-state: paused')

    const explicitDark = sanitizeHomepagePreviewHtml(
      '<html data-theme="dark"><head></head><body></body></html>',
      'https://93.184.216.34',
    )
    expect(explicitDark).toContain('<html data-theme="dark">')
    expect(explicitDark).not.toContain('data-theme="light"')
  })

  it('inlines external, deferred, Link-header, and @import stylesheets while deduplicating and blocking unsafe SSRF URLs', async () => {
    resetSitePreviewCache()
    const origFetch = globalThis.fetch
    const fetchedUrls: string[] = []

    try {
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
        fetchedUrls.push(url)

        if (url === 'https://93.184.216.34' || url === 'https://93.184.216.34/') {
          return new Response(
            [
              '<!doctype html>',
              '<html lang="en">',
              '<head>',
              '<link rel="preload" as="style" href="/_next/static/css/app.css">',
              '<link rel="stylesheet" href="/_next/static/css/app.css" crossorigin="">',
              '<link rel="stylesheet" href="/_next/static/css/deferred.css" media="print" onload="this.media=\'all\'">',
              '<link rel="stylesheet" href="/_next/static/css/broken.css" crossorigin="anonymous" integrity="sha384-xyz">',
              '</head>',
              '<body><main class="hero">Styled Hero</main></body>',
              '</html>',
            ].join(''),
            {
              status: 200,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                Link: '</_next/static/css/app.css>; rel=preload; as="style", </_next/static/css/header-only.css>; rel=preload; as="style"',
              },
            },
          )
        }

        if (url === 'https://93.184.216.34/_next/static/css/app.css') {
          return new Response(
            '@import url("./tokens.css");\n@import url("http://169.254.169.254/secret.css");\n.hero { background: url(../media/hero.png); color: var(--brand); }',
            { status: 200, headers: { 'Content-Type': 'text/css' } },
          )
        }

        if (url === 'https://93.184.216.34/_next/static/css/tokens.css') {
          return new Response(':root { --brand: #112233; }', {
            status: 200,
            headers: { 'Content-Type': 'text/css' },
          })
        }

        if (url === 'https://93.184.216.34/_next/static/css/deferred.css') {
          return new Response('.btn { border-radius: 8px; }', {
            status: 200,
            headers: { 'Content-Type': 'text/css' },
          })
        }

        if (url === 'https://93.184.216.34/_next/static/css/header-only.css') {
          return new Response('.badge { font-weight: 700; }', {
            status: 200,
            headers: { 'Content-Type': 'text/css' },
          })
        }

        if (url === 'https://93.184.216.34/_next/static/css/broken.css') {
          return new Response('Not Found', { status: 404 })
        }

        return new Response('Unexpected URL', { status: 500 })
      }) as any

      const endpoint = createSitePreviewEndpoint()
      const res = await endpoint.handler({
        user: { id: 'admin-1', role: 'admin', email: 'admin@hub.local' },
        routeParams: { id: 's1' },
        url: 'http://localhost:3040/api/multisites/hub/sites/s1/preview',
        payload: {
          config: { custom: {} },
          findByID: async () => ({
            id: 's1',
            name: 'Public Spoke',
            siteId: 'public-spoke',
            url: 'https://93.184.216.34',
            status: 'online',
          }),
        },
      } as any)

      expect(res.status).toBe(200)
      const html = await res.text()

      // app.css appears in preload tag, stylesheet tag, and HTTP Link header, but is fetched once
      expect(
        fetchedUrls.filter((u) => u === 'https://93.184.216.34/_next/static/css/app.css'),
      ).toHaveLength(1)
      // Private metadata IP @import is never fetched when allowPrivateNetworks is false
      expect(fetchedUrls.some((u) => u.includes('169.254.169.254'))).toBe(false)

      // Inlined styles replace <link rel="stylesheet"> in-place and inject Link-header-only CSS
      expect(html).toContain('<style data-multisites-inlined="1">')
      expect(html).toContain(':root { --brand: #112233; }')
      expect(html).toContain('url("https://93.184.216.34/_next/static/media/hero.png")')
      expect(html).toContain('.btn { border-radius: 8px; }')
      expect(html).toContain('.badge { font-weight: 700; }')

      // Redundant preload tag removed, deferred print link promoted, broken CSS falls back cleanly
      expect(html).not.toContain('rel="preload"')
      expect(html).toContain('href="https://93.184.216.34/_next/static/css/broken.css"')
      expect(html).not.toContain('crossorigin')
      expect(html).not.toContain('integrity')
      expect(html).toContain('<html data-theme="light" lang="en">')
      expect(html).toContain('animation-duration: 0.001ms !important')

      // Direct inlinePreviewStylesheets smoke check for preload-only links
      const standalone = await inlinePreviewStylesheets({
        html: '<html><head><link rel="preload" as="style" href="/_next/static/css/header-only.css"></head></html>',
        pageUrl: 'https://93.184.216.34/',
        allowPrivateNetworks: false,
      })
      expect(standalone).toContain(
        '<style data-multisites-inlined="1">.badge { font-weight: 700; }</style>',
      )
    } finally {
      globalThis.fetch = origFetch
      resetSitePreviewCache()
    }
  })

  it('resolveAdminViewAuthRedirect redirects unauthenticated visitors to admin login and unauthorized users to unauthorized', async () => {
    const basePayload = { config: { custom: {} } }

    // Unauthenticated via params.segments for all 4 routes
    expect(
      await resolveAdminViewAuthRedirect({
        payload: basePayload,
        params: { segments: ['multisites'] },
      }),
    ).toBe('/admin/login?redirect=%2Fadmin%2Fmultisites')

    expect(
      await resolveAdminViewAuthRedirect({
        payload: basePayload,
        params: { segments: ['multisites', 'events'] },
      }),
    ).toBe('/admin/login?redirect=%2Fadmin%2Fmultisites%2Fevents')

    expect(
      await resolveAdminViewAuthRedirect({
        payload: basePayload,
        params: { segments: ['multisites', 'security'] },
      }),
    ).toBe('/admin/login?redirect=%2Fadmin%2Fmultisites%2Fsecurity')

    expect(
      await resolveAdminViewAuthRedirect({
        payload: basePayload,
        params: { segments: ['multisites', 'sites', 's1'] },
      }),
    ).toBe('/admin/login?redirect=%2Fadmin%2Fmultisites%2Fsites%2Fs1')

    // Unauthenticated via defaultViewPath fallback when params.segments is absent
    expect(await resolveAdminViewAuthRedirect({ payload: basePayload }, '/multisites/events')).toBe(
      '/admin/login?redirect=%2Fadmin%2Fmultisites%2Fevents',
    )

    // Preserves non-redirect query params while dropping existing redirect params
    expect(
      await resolveAdminViewAuthRedirect(
        {
          payload: basePayload,
          searchParams: { severity: 'critical', redirect: 'https://evil.example' },
        },
        '/multisites/security',
      ),
    ).toBe('/admin/login?redirect=%2Fadmin%2Fmultisites%2Fsecurity%3Fseverity%3Dcritical')

    // Respects custom config.routes.admin and config.admin.routes.login
    expect(
      await resolveAdminViewAuthRedirect(
        {
          payload: {
            config: {
              routes: { admin: '/cms' },
              admin: { routes: { login: '/sign-in' } },
              custom: {},
            },
          },
          params: { segments: ['multisites', 'events'] },
        },
        '/multisites/events',
      ),
    ).toBe('/cms/sign-in?redirect=%2Fcms%2Fmultisites%2Fevents')

    // Authenticated member with canAccessAdmin: false -> /admin/unauthorized
    expect(
      await resolveAdminViewAuthRedirect({
        initPageResult: {
          req: { user: { id: 'u1', role: 'member' }, payload: basePayload },
          permissions: { canAccessAdmin: false },
        },
      }),
    ).toBe('/admin/unauthorized')

    // Authenticated editor (canAccessAdmin: true, but not Hub super-admin) -> /admin/unauthorized
    expect(
      await resolveAdminViewAuthRedirect({
        initPageResult: {
          req: { user: { id: 'u2', role: 'editor' }, payload: basePayload },
          permissions: { canAccessAdmin: true },
        },
      }),
    ).toBe('/admin/unauthorized')

    // Authenticated Hub Super Admin -> null (authorized)
    expect(
      await resolveAdminViewAuthRedirect({
        initPageResult: {
          req: { user: { id: 'a1', role: 'admin' }, payload: basePayload },
          permissions: { canAccessAdmin: true },
        },
      }),
    ).toBeNull()
  })

  it('renders DashboardHomeLink before view titles and configures clickable StepNav breadcrumbs across all multisites views', async () => {
    const enBtn = renderToStaticMarkup(React.createElement(DashboardHomeLink, { locale: 'en' }))
    expect(enBtn).toContain('href="/admin"')
    expect(enBtn).toContain('multisites-dashboard-home-btn')
    expect(enBtn).toContain('aria-label="Back to Dashboard"')

    const arBtn = renderToStaticMarkup(
      React.createElement(DashboardHomeLink, { locale: 'ar', adminRoute: '/cms' }),
    )
    expect(arBtn).toContain('href="/cms"')
    expect(arBtn).toContain('العودة إلى لوحة التحكم')

    const rootBtn = renderToStaticMarkup(
      React.createElement(DashboardHomeLink, { locale: 'en', adminRoute: '' }),
    )
    expect(rootBtn).toContain('href="/"')

    const dashHtml = renderToStaticMarkup(
      React.createElement(NetworkDashboardViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(dashHtml.indexOf('multisites-dashboard-home-btn')).toBeGreaterThan(-1)
    expect(dashHtml.indexOf('multisites-dashboard-home-btn')).toBeLessThan(
      dashHtml.indexOf('<h1 class="multisites-title"'),
    )

    const eventsHtml = renderToStaticMarkup(
      React.createElement(EventsFeedViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(eventsHtml.indexOf('multisites-dashboard-home-btn')).toBeGreaterThan(-1)
    expect(eventsHtml.indexOf('multisites-dashboard-home-btn')).toBeLessThan(
      eventsHtml.indexOf('<h1 class="multisites-title"'),
    )

    const secHtml = renderToStaticMarkup(
      React.createElement(SecurityCenterViewClient, {
        locale: 'en',
        initialSnapshot: SAMPLE_SNAPSHOT,
      }),
    )
    expect(secHtml.indexOf('multisites-dashboard-home-btn')).toBeGreaterThan(-1)
    expect(secHtml.indexOf('multisites-dashboard-home-btn')).toBeLessThan(
      secHtml.indexOf('<h1 class="multisites-title"'),
    )

    const fs = await import('node:fs')
    const path = await import('node:path')
    for (const file of [
      '../admin/views/NetworkDashboardView.client.tsx',
      '../admin/views/EventsFeedView.client.tsx',
      '../admin/views/SecurityCenterView.client.tsx',
      '../admin/views/SiteDetailView.client.tsx',
    ]) {
      const src = fs.readFileSync(path.resolve(__dirname, file), 'utf8')
      expect(src).toContain('useMultisitesBreadcrumb')
      expect(src).toContain('<DashboardHomeLink')
    }
  })
})
