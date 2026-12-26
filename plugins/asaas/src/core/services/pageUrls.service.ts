import { appSettingsCache } from '../../essentials/actions/getAppSettings'

export interface PageUrls {
  home: string
  signIn: string
  twoFactor: string
  twoFactorSetup: string
  cart: string
  checkout: string
  account: string
  accountOrders: string
  accountAddresses: string
  accountNotifications: string
  accountSecurity: string
  accountBookings: string
  accountFavourites: string
  accountReviews: string
  accountGiftCards: string
  posts: string
  products: string
  services: string
  search: string
  newsletterUnsubscribe: string
  publicProfile: string
  notFound: string
  offline: string
}

export async function getPageUrls(): Promise<PageUrls> {
  // Delegate entirely to appSettingsCache(), which uses Next.js cache tags (revalidateTag)
  // that are invalidated globally across all serverless instances — avoiding the stale-per-process
  // issue of a module-level variable.
  const settings = await appSettingsCache()
  const accountBase = `/${settings?.accountSlug ?? 'my-account'}`
  return {
    home: '/',
    signIn: `/${settings?.loginSlug ?? 'login'}`,
    twoFactor: `/${settings?.twoFactorSlug ?? 'two-factor'}`,
    twoFactorSetup: `/${settings?.twoFactorSetupSlug ?? 'two-factor/setup'}`,
    cart: `/${settings?.cartSlug ?? 'cart'}`,
    checkout: `/${settings?.checkoutSlug ?? 'checkout'}`,
    account: accountBase,
    accountOrders: `${accountBase}/${settings?.ordersSlug ?? 'orders'}`,
    accountAddresses: `${accountBase}/${settings?.addressesSlug ?? 'addresses'}`,
    accountNotifications: `${accountBase}/${settings?.notificationsSlug ?? 'notifications'}`,
    accountSecurity: `${accountBase}/${settings?.securitySlug ?? 'security'}`,
    accountBookings: `${accountBase}/${settings?.bookingsSlug ?? 'bookings'}`,
    accountFavourites: `${accountBase}/${settings?.favouritesSlug ?? 'favourites'}`,
    accountReviews: `${accountBase}/${settings?.reviewsSlug ?? 'reviews'}`,
    accountGiftCards: `${accountBase}/${settings?.giftCardsSlug ?? 'gift-cards'}`,
    posts: `/${settings?.postsSlug ?? 'posts'}`,
    products: `/${settings?.productsSlug ?? 'products'}`,
    services: `/${settings?.servicesSlug ?? 'services'}`,
    search: `/${settings?.searchSlug ?? 'search'}`,
    newsletterUnsubscribe: `/${settings?.newsletterUnsubscribeSlug ?? 'newsletter/unsubscribe'}`,
    publicProfile: `/${settings?.publicProfileSlug ?? 'u'}`,
    notFound: `/${settings?.notFoundSlug ?? '404'}`,
    offline: `/${settings?.offlineSlug ?? 'offline'}`,
  }
}

export async function getPageUrl(
  page: keyof PageUrls,
  params?: Record<string, string>,
): Promise<string> {
  const urls = await getPageUrls()
  let url = urls[page]
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`:${key}`, encodeURIComponent(value))
    })
  }
  return url
}

/** @deprecated Cache is now managed by appSettingsCache / revalidateTag. This is a no-op. */
export function invalidatePageUrlsCache(): void {
  // No-op: the module-level cache has been removed. appSettingsCache() uses Next.js
  // revalidateTag('global_settings') which propagates invalidation across all warm instances.
}
