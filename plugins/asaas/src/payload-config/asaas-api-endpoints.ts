import type { Endpoint } from 'payload'
import {
  analyticsTrackEndpoint,
  homePageViewsAnalyticsEndpoint,
  homePageViewsByCountryEndpoint,
  homePageViewsByDeviceEndpoint,
  homePageViewsByBrowserEndpoint,
  liveHeartbeatEndpoint,
  liveLeaveEndpoint,
  liveVisitorsStatsEndpoint,
} from '@/analytics'
import { usersRegistrationsEndpoint } from '@/accounts/admin/users-registrations/service'
import {
  generateSitemapEndpoint,
  sitemapStatusEndpoint,
} from '@/essentials/services/sitemap.service'
import { collectionStatsEndpoint } from '@/essentials/admin/collections-overview/service'
import { seedInitialDataEndpoint } from '../seed/seedEndpoint'
import { seedPagesEndpoint } from '../seed/seedPagesEndpoint'
import { seedContentEndpoint } from '../seed/seedContentEndpoint'
import {
  adminThumbnailsEndpoint,
  asaasThumbnailsEndpoint,
} from '../admin/endpoints/thumbnailsEndpoint'
import { healthEndpoint } from '../essentials/endpoints/healthEndpoint'
import { monthlyAvailabilityEndpoint } from '../reservations/endpoints/monthlyAvailabilityEndpoint'
import { maintenanceStatusEndpoint } from '../essentials/endpoints/maintenanceStatusEndpoint'
import { twoFactorStatusEndpoint } from '../auth/endpoints/twoFactorStatusEndpoint'
import { twoFactorAdminEndpoints } from '../auth/endpoints/twoFactorAdminEndpoint'
import { searchEndpoint } from '../search/endpoints/searchEndpoint'
import { verifyTestimonialEndpoint } from '../testimonials/endpoints/verifyEndpoint'
import { uploadFaviconEndpoint } from '../admin/endpoints/uploadFaviconEndpoint'
import { magicResetEndpoint } from '../auth/endpoints/magicResetEndpoint'
import { authEndpoints } from '../auth/endpoints/authEndpoint'
import { registrationRoleEndpoints } from '../auth/endpoints/registrationRoleEndpoints'
import {
  previewEndpoint,
  nextPreviewEndpoint,
  exitPreviewEndpoint,
  nextExitPreviewEndpoint,
} from '../essentials/endpoints/previewEndpoints'

export const asaasApiEndpoints: Omit<Endpoint, 'root'>[] = [
  healthEndpoint,
  maintenanceStatusEndpoint,
  twoFactorStatusEndpoint,
  ...twoFactorAdminEndpoints,
  searchEndpoint,
  verifyTestimonialEndpoint,
  uploadFaviconEndpoint,
  previewEndpoint,
  nextPreviewEndpoint,
  exitPreviewEndpoint,
  nextExitPreviewEndpoint,
  magicResetEndpoint,
  ...authEndpoints,
  ...registrationRoleEndpoints,
  usersRegistrationsEndpoint,
  homePageViewsAnalyticsEndpoint,
  homePageViewsByCountryEndpoint,
  homePageViewsByDeviceEndpoint,
  homePageViewsByBrowserEndpoint,
  analyticsTrackEndpoint,
  generateSitemapEndpoint,
  sitemapStatusEndpoint,
  liveHeartbeatEndpoint,
  liveLeaveEndpoint,
  liveVisitorsStatsEndpoint,
  collectionStatsEndpoint,
  seedInitialDataEndpoint,
  seedPagesEndpoint,
  seedContentEndpoint,
  // Note: `populateProductVariantsEndpoint` (`POST /populate-variants`) is mounted directly
  // on the `products` collection so Payload resolves `POST /api/products/populate-variants`.
  adminThumbnailsEndpoint,
  asaasThumbnailsEndpoint,
  monthlyAvailabilityEndpoint,
]
