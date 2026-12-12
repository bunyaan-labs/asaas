import type { Config } from 'payload'

export type AdminComponents = NonNullable<NonNullable<Config['admin']>['components']>
export type AdminDashboard = NonNullable<NonNullable<Config['admin']>['dashboard']>

export const asaasAdminComponents: AdminComponents = {
  providers: ['@bunyaan/asaas/admin/AdminProvider#AdminProvider'],
  views: {
    login: {
      Component: '@bunyaan/asaas/admin/LoginView#LoginView',
    },
  },
  graphics: {
    Logo: '@bunyaan/asaas/admin/AdminLogo#AdminLogo',
    Icon: '@bunyaan/asaas/admin/AdminLogo#AdminIcon',
  },
  actions: [
    '@bunyaan/asaas/admin/HomeAction',
    '@bunyaan/payload-realtime/admin/NotificationBellAction#NotificationBellAction',
    '@bunyaan/asaas/admin/LogoutAction',
  ],
  beforeNavLinks: ['@bunyaan/asaas/admin/NavSearch#NavSearch'],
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
        path: '@bunyaan/asaas/admin/widgets/WelcomeWidget',
        exportName: 'WelcomeWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/welcome-widget.png',
      slug: 'welcome',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/QuickStatsWidget',
        exportName: 'QuickStatsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/quick-stats-widget.png',
      slug: 'quick-stats',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/QuickActionsWidget',
        exportName: 'QuickActionsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/quick-actions-widget.png',
      slug: 'quick-actions',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/RevenueStatsWidget',
        exportName: 'RevenueStatsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/revenue-stats-widget.png',
      slug: 'revenue-stats',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/UsersRegisteredWidget',
        exportName: 'UsersRegisteredWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/users-registrations-widget.png',
      slug: 'users-registration',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/HomePageViewsWidget',
        exportName: 'HomePageViewsWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/home-page-views-widget.png',
      slug: 'home-page-views',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/HomePageViewsByCountryWidget',
        exportName: 'HomePageViewsByCountryWidget',
      },
      // @ts-expect-error - imageURL is used by the custom dashboard modal
      imageURL: '/admin/thumbnails/views-by-country-widget.png',
      slug: 'home-page-views-by-country',
    },
    {
      Component: {
        path: '@bunyaan/asaas/admin/widgets/HomePageViewsByDeviceWidget',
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
        path: '@bunyaan/asaas/admin/widgets/HomePageViewsByBrowserWidget',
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
        path: '@bunyaan/asaas/admin/widgets/CollectionsOverviewWidget',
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
        path: '@bunyaan/asaas/admin/widgets/LiveVisitorsWidget',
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
