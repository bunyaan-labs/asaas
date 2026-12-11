import type { Config, Plugin } from 'payload'
import { Analytics } from '../analytics/config'
import { ActiveSessions } from '../analytics/collections/ActiveSessions'
import { BrowserAnalytics } from '../analytics/collections/BrowserAnalytics'
import { DeviceAnalytics } from '../analytics/collections/DeviceAnalytics'
import { DeletionLogs } from '../analytics/collections/DeletionLogs'
import { analyticsTrackEndpoint } from '../analytics/trackEndpoint'
import { geoMapEndpoint } from '../analytics/endpoints/geoMap'
import { homePageViewsAnalyticsEndpoint } from '../analytics/admin/home-page-views/service'
import { homePageViewsByCountryEndpoint } from '../analytics/admin/home-page-views-by-country/service'
import { homePageViewsByDeviceEndpoint } from '../analytics/admin/home-page-views-by-device/service'
import { homePageViewsByBrowserEndpoint } from '../analytics/admin/home-page-views-by-browser/service'
import {
  liveHeartbeatEndpoint,
  liveLeaveEndpoint,
  liveVisitorsStatsEndpoint,
} from '../analytics/admin/live-visitors/service'

export interface AnalyticsPluginOptions {
  disabled?: boolean
  globals?: {
    analytics?: boolean
  }
  collections?: {
    activeSessions?: boolean
    browserAnalytics?: boolean
    deviceAnalytics?: boolean
    deletionLogs?: boolean
  }
  endpoints?: {
    track?: boolean
    geoMap?: boolean
    homePageViews?: boolean
    homePageViewsByCountry?: boolean
    homePageViewsByDevice?: boolean
    homePageViewsByBrowser?: boolean
    liveVisitors?: boolean
  }
}

export const asaasAnalyticsPlugin =
  (options: AnalyticsPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    const config = { ...incomingConfig }

    if (!config.globals) config.globals = []
    if (!config.collections) config.collections = []
    if (!config.endpoints) config.endpoints = []

    // 1. Inject Global
    if (options.globals?.analytics !== false) {
      if (!config.globals.some((g) => g.slug === Analytics.slug)) {
        config.globals.push(Analytics)
      }
    }

    // 2. Inject Collections
    if (options.collections?.activeSessions !== false) {
      if (!config.collections.some((c) => c.slug === ActiveSessions.slug)) {
        config.collections.push(ActiveSessions)
      }
    }
    if (options.collections?.browserAnalytics !== false) {
      if (!config.collections.some((c) => c.slug === BrowserAnalytics.slug)) {
        config.collections.push(BrowserAnalytics)
      }
    }
    if (options.collections?.deviceAnalytics !== false) {
      if (!config.collections.some((c) => c.slug === DeviceAnalytics.slug)) {
        config.collections.push(DeviceAnalytics)
      }
    }
    if (options.collections?.deletionLogs !== false) {
      if (!config.collections.some((c) => c.slug === DeletionLogs.slug)) {
        config.collections.push(DeletionLogs)
      }
    }

    // 3. Inject Endpoints
    const endpointsToInject = [
      options.endpoints?.track !== false ? analyticsTrackEndpoint : null,
      options.endpoints?.geoMap !== false ? geoMapEndpoint : null,
      options.endpoints?.homePageViews !== false ? homePageViewsAnalyticsEndpoint : null,
      options.endpoints?.homePageViewsByCountry !== false ? homePageViewsByCountryEndpoint : null,
      options.endpoints?.homePageViewsByDevice !== false ? homePageViewsByDeviceEndpoint : null,
      options.endpoints?.homePageViewsByBrowser !== false ? homePageViewsByBrowserEndpoint : null,
      options.endpoints?.liveVisitors !== false ? liveVisitorsStatsEndpoint : null,
      options.endpoints?.liveVisitors !== false ? liveHeartbeatEndpoint : null,
      options.endpoints?.liveVisitors !== false ? liveLeaveEndpoint : null,
    ].filter(Boolean)

    for (const ep of endpointsToInject) {
      if (ep && !config.endpoints.some((e) => e.path === ep.path && e.method === ep.method)) {
        config.endpoints.push(ep)
      }
    }

    return config
  }

export default asaasAnalyticsPlugin

// ── Re-exports ───────────────────────────────────────────────────────────────
export { Analytics } from '../analytics/config'
export { ActiveSessions } from '../analytics/collections/ActiveSessions'
export { BrowserAnalytics } from '../analytics/collections/BrowserAnalytics'
export { DeviceAnalytics } from '../analytics/collections/DeviceAnalytics'
export { DeletionLogs } from '../analytics/collections/DeletionLogs'
export { analyticsTrackEndpoint } from '../analytics/trackEndpoint'
export { geoMapEndpoint } from '../analytics/endpoints/geoMap'
export { homePageViewsAnalyticsEndpoint } from '../analytics/admin/home-page-views/service'
export { homePageViewsByCountryEndpoint } from '../analytics/admin/home-page-views-by-country/service'
export { homePageViewsByDeviceEndpoint } from '../analytics/admin/home-page-views-by-device/service'
export { homePageViewsByBrowserEndpoint } from '../analytics/admin/home-page-views-by-browser/service'
export {
  getLiveVisitorsStats,
  liveHeartbeatEndpoint,
  liveLeaveEndpoint,
  liveVisitorsStatsEndpoint,
} from '../analytics/admin/live-visitors/service'
export { getLivePresenceDriver } from '../analytics/admin/live-visitors/drivers/driverManager'
export { DatabaseDriver } from '../analytics/admin/live-visitors/drivers/DatabaseDriver'
export { RedisDriver } from '../analytics/admin/live-visitors/drivers/RedisDriver'
export { AnalyticsTracker } from '../analytics/AnalyticsTracker'
export { LivePresenceTracker } from '../analytics/admin/live-visitors/LivePresenceTracker'
export {
  resolveLocationCoordinates,
  GLOBAL_CITY_COORDINATES,
} from '../analytics/geoData/cityCoordinates'
export { analyticsI18n, i18n } from '../analytics/i18n'
export * from '../analytics/admin/live-visitors/drivers/types'
export type { HomePageViewsResponse, Point } from '../analytics/admin/home-page-views/types'
export type {
  HomePageViewsByCountryResponse,
  CountryViews,
  PeriodKey as CountryPeriodKey,
} from '../analytics/admin/home-page-views-by-country/types'
export type {
  HomePageViewsByDeviceResponse,
  DeviceType,
  DeviceBreakdownItem,
  PeriodKey as DevicePeriodKey,
} from '../analytics/admin/home-page-views-by-device/types'
export type {
  HomePageViewsByBrowserResponse,
  BrowserType,
  BrowserBreakdownItem,
  PeriodKey as BrowserPeriodKey,
} from '../analytics/admin/home-page-views-by-browser/types'
