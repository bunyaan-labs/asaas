import type { ComponentType } from 'react'

/**
 * Custom block & shell UI renderer overrides wired automatically into `AsaasLayout`,
 * `AsaasPage`, `AsaasCatchAllPage`, and `AsaasNotFoundPage`.
 *
 * Examples:
 * ```ts
 * export const customBlockComponents: Record<string, ComponentType<any>> = {
 *   // Custom CMS blocks added to src/blocks/config.ts:
 *   // myPromoBanner: MyPromoBannerComponent,
 *   //
 *   // Replace any built-in Asaas storefront block or shell drawer:
 *   // 'booking-wizard': BrandBookingComponent,
 *   // cart: BrandCartComponent,
 *   // cartDrawer: BrandCartDrawerComponent,
 *   // checkout: BrandCheckoutComponent,
 *   // orderConfirmation: BrandConfirmationComponent,
 *   // account: BrandAccountDashboardComponent,
 *   // accountSecurity: BrandSecurityComponent,
 *   // profile: BrandProfileComponent,
 *   // notFound: BrandNotFoundComponent,
 *   // cookieBanner: BrandCookieBannerComponent,
 * }
 * ```
 */
export const customBlockComponents: Record<string, ComponentType<any>> = {}
