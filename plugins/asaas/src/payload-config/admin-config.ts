import type { Config } from 'payload'

export type AdminComponents = NonNullable<NonNullable<Config['admin']>['components']>
export type AdminDashboard = NonNullable<NonNullable<Config['admin']>['dashboard']>

export const asaasAdminComponents: AdminComponents = {
  providers: ['@/theme/admin/Admin.provider#AdminProvider'],
  views: {
    login: {
      Component: '@/accounts/admin/login/LoginView#LoginView',
    },
  },
  graphics: {
    Logo: '@/essentials/admin/logo/AdminLogo#AdminLogo',
    Icon: '@/essentials/admin/logo/AdminLogo#AdminIcon',
  },
  actions: [
    '@/essentials/admin/header/HomeAction',
    '@bunyaan/payload-realtime/admin/NotificationBellAction#NotificationBellAction',
    '@/essentials/admin/header/LogoutAction',
  ],
  beforeNavLinks: ['@/essentials/admin/navbar/NavSearch#NavSearch'],
}

export const asaasAdminDashboard: AdminDashboard = {
  defaultLayout: () => {
    return [
      { widgetSlug: 'welcome', width: 'full' },
      { widgetSlug: 'quick-stats', width: 'full' },
      { widgetSlug: 'quick-actions', width: 'full' },
      { widgetSlug: 'revenue-stats', width: 'full' },
      { widgetSlug: 'home-page-views', width: 'full' },
      { widgetSlug: 'users-registration', width: 'full' },
      { widgetSlug: 'home-page-views-by-country', width: 'full' },
      { widgetSlug: 'home-page-views-by-device', width: 'full' },
      { widgetSlug: 'home-page-views-by-browser', width: 'full' },
      { widgetSlug: 'live-visitors', width: 'full' },
      { widgetSlug: 'collections-overview', width: 'full' },
    ]
  },
  widgets: [
    {
      Component: {
        path: '@/essentials/admin/welcome/Widget',
        exportName: 'WelcomeWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/welcome-widget.png',
      slug: 'welcome',
    },
    {
      Component: {
        path: '@/analytics/admin/quick-stats/Widget',
        exportName: 'QuickStatsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/quick-stats-widget.png',
      slug: 'quick-stats',
    },
    {
      Component: {
        path: '@/essentials/admin/quick-actions/Widget',
        exportName: 'QuickActionsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/quick-actions-widget.png',
      slug: 'quick-actions',
    },
    {
      Component: {
        path: '@/ecommerce/admin/revenue-stats/Widget',
        exportName: 'RevenueStatsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/revenue-stats-widget.png',
      slug: 'revenue-stats',
    },
    {
      Component: {
        path: '@/accounts/admin/users-registrations/Widget',
        exportName: 'UsersRegisteredWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/users-registrations-widget.png',
      slug: 'users-registration',
    },
    {
      Component: {
        path: '@/analytics/admin/home-page-views/Widget',
        exportName: 'HomePageViewsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/home-page-views-widget.png',
      slug: 'home-page-views',
    },
    {
      Component: {
        path: '@/analytics/admin/home-page-views-by-country/Widget',
        exportName: 'HomePageViewsByCountryWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/views-by-country-widget.png',
      slug: 'home-page-views-by-country',
    },
    {
      Component: {
        path: '@/analytics/admin/home-page-views-by-device/Widget',
        exportName: 'HomePageViewsByDeviceWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/views-by-device-widget.png',
      label: ({ i18n }: any) => {
        const lang = i18n?.language === 'ar' ? 'ar' : 'en'
        return lang === 'ar' ? 'المشاهدات حسب نوع الجهاز' : 'Views by Device'
      },
      slug: 'home-page-views-by-device',
    },
    {
      Component: {
        path: '@/analytics/admin/home-page-views-by-browser/Widget',
        exportName: 'HomePageViewsByBrowserWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/views-by-browser-widget.png',
      label: ({ i18n }: any) => {
        const lang = i18n?.language === 'ar' ? 'ar' : 'en'
        return lang === 'ar' ? 'المشاهدات حسب المتصفح' : 'Views by Browser'
      },
      slug: 'home-page-views-by-browser',
    },
    {
      Component: {
        path: '@/essentials/admin/collections-overview/Widget',
        exportName: 'CollectionsOverviewWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/collections-overview-widget.png',
      label: ({ i18n }: any) => {
        const lang = i18n?.language === 'ar' ? 'ar' : 'en'
        return lang === 'ar' ? 'نظرة عامة على أساس' : 'Asaas Overview'
      },
      slug: 'collections-overview',
    },
    {
      Component: {
        path: '@/analytics/admin/live-visitors/Widget',
        exportName: 'LiveVisitorsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/live-visitors-widget.png',
      label: ({ i18n }: any) => {
        const lang = i18n?.language === 'ar' ? 'ar' : 'en'
        return lang === 'ar' ? 'زوار الموقع المباشرين' : 'Live Website Visitors'
      },
      slug: 'live-visitors',
    },
  ],
}

export const adminConfig = {
  components: asaasAdminComponents,
  dashboard: asaasAdminDashboard,
}
