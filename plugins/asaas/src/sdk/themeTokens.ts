import type { PageUrls } from '../core/services/pageUrls.service'
import type { PublicAppSettings } from '../essentials/actions/getAppSettings'
import type { ExtendedPageUrls } from './types'

/**
 * Semantic Tailwind CSS v4 class tokens mapped to Asaas's 8-color Light & Dark
 * theme architecture (`background`, `surface`, `card`, `foreground`, `muted-foreground`,
 * `primary`, `secondary`, `accent`, `destructive`, `border`, `--header-*`, `--footer-*`).
 *
 * Always use these tokens in custom blocks, headers, and footers instead of hardcoded
 * hex colors or raw `bg-white` / `text-black` classes.
 */
export const ASAAS_THEME_TOKENS = {
  section: 'bg-background text-foreground',
  sectionAlt: 'bg-surface theme-alt-bg text-foreground',
  card: 'bg-card text-card-foreground border border-border',
  heading: 'text-foreground',
  body: 'text-foreground theme-body-text',
  muted: 'text-muted-foreground',
  border: 'border-border',
  input:
    'bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring',
  badgePrimary: 'bg-primary/10 text-primary border border-primary/20',
  badgeAccent: 'bg-accent/10 text-accent border border-accent/20',
  badgeDestructive: 'bg-destructive/10 text-destructive border border-destructive/20',
  header: 'bg-[var(--header-bg)] text-[var(--header-foreground)]',
  footer: 'bg-[var(--footer-bg)] text-[var(--footer-foreground)]',
} as const

/**
 * Returns the canonical section background classes honoring a block's
 * `alternateBgColor` toggle in both Light and Dark modes.
 */
export function getSectionBgClass(alternateBgColor?: boolean | null): string {
  return alternateBgColor ? ASAAS_THEME_TOKENS.sectionAlt : ASAAS_THEME_TOKENS.section
}

/**
 * Safely extracts a localized display string from either a plain string,
 * number, or localized dictionary object (`{ en, ar, ... }`).
 */
export function localizeText(value: unknown, locale: string = 'en'): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const locVal = record[locale]
    if (typeof locVal === 'string' && locVal) return locVal

    const baseLocale = locale.split(/[-_]/)[0]
    if (baseLocale && typeof record[baseLocale] === 'string' && record[baseLocale]) {
      return record[baseLocale] as string
    }

    if (typeof record.en === 'string' && record.en) return record.en
    if (typeof record.ar === 'string' && record.ar) return record.ar

    for (const candidate of Object.values(record)) {
      if (typeof candidate === 'string' && candidate) return candidate
    }
  }

  return ''
}

function normalizeRouteSlug(slug: string | null | undefined, fallback: string): string {
  const clean = (slug || fallback).trim().replace(/^\/+/, '')
  return clean ? `/${clean}` : '/'
}

/**
 * Builds the complete normalized URL map from core `PageUrls` and `PublicAppSettings`.
 */
export function buildExtendedPageUrls(
  pageUrls: Partial<PageUrls> | null | undefined,
  settings: PublicAppSettings | null | undefined,
): ExtendedPageUrls {
  const accountBase = pageUrls?.account || normalizeRouteSlug(settings?.accountSlug, 'my-account')
  const cleanAccount = accountBase.replace(/^\/+/, '')

  return {
    home: pageUrls?.home || '/',
    signIn: pageUrls?.signIn || normalizeRouteSlug(settings?.loginSlug, 'login'),
    twoFactor: pageUrls?.twoFactor || normalizeRouteSlug(settings?.twoFactorSlug, 'two-factor'),
    twoFactorSetup:
      pageUrls?.twoFactorSetup ||
      normalizeRouteSlug(settings?.twoFactorSetupSlug, 'two-factor/setup'),
    cart: pageUrls?.cart || normalizeRouteSlug(settings?.cartSlug, 'cart'),
    checkout: pageUrls?.checkout || normalizeRouteSlug(settings?.checkoutSlug, 'checkout'),
    account: accountBase,
    accountOrders:
      pageUrls?.accountOrders ||
      `/${cleanAccount}/${(settings?.ordersSlug || 'orders').replace(/^\/+/, '')}`,
    accountAddresses:
      pageUrls?.accountAddresses ||
      `/${cleanAccount}/${(settings?.addressesSlug || 'addresses').replace(/^\/+/, '')}`,
    accountNotifications:
      pageUrls?.accountNotifications ||
      `/${cleanAccount}/${(settings?.notificationsSlug || 'notifications').replace(/^\/+/, '')}`,
    accountSecurity:
      pageUrls?.accountSecurity ||
      `/${cleanAccount}/${(settings?.securitySlug || 'security').replace(/^\/+/, '')}`,
    accountBookings:
      pageUrls?.accountBookings ||
      `/${cleanAccount}/${(settings?.bookingsSlug || 'bookings').replace(/^\/+/, '')}`,
    accountFavourites:
      pageUrls?.accountFavourites ||
      `/${cleanAccount}/${(settings?.favouritesSlug || 'favourites').replace(/^\/+/, '')}`,
    accountReviews:
      pageUrls?.accountReviews ||
      `/${cleanAccount}/${(settings?.reviewsSlug || 'reviews').replace(/^\/+/, '')}`,
    accountGiftCards:
      pageUrls?.accountGiftCards ||
      `/${cleanAccount}/${(settings?.giftCardsSlug || 'gift-cards').replace(/^\/+/, '')}`,
    posts: pageUrls?.posts || normalizeRouteSlug(settings?.postsSlug, 'posts'),
    products: pageUrls?.products || normalizeRouteSlug(settings?.productsSlug, 'products'),
    services: pageUrls?.services || normalizeRouteSlug(settings?.servicesSlug, 'services'),
    search: pageUrls?.search || normalizeRouteSlug(settings?.searchSlug, 'search'),
    newsletterUnsubscribe:
      pageUrls?.newsletterUnsubscribe ||
      normalizeRouteSlug(settings?.newsletterUnsubscribeSlug, 'newsletter/unsubscribe'),
    publicProfile:
      pageUrls?.publicProfile || normalizeRouteSlug(settings?.publicProfileSlug, 'u'),
    notFound: pageUrls?.notFound || normalizeRouteSlug(settings?.notFoundSlug, '404'),
    offline: pageUrls?.offline || normalizeRouteSlug(settings?.offlineSlug, 'offline'),
    // Extended slugs
    booking: normalizeRouteSlug(settings?.bookingSlug, 'booking'),
    orderConfirmation: normalizeRouteSlug(settings?.orderConfirmationSlug, 'order-confirmation'),
    register: normalizeRouteSlug(settings?.registerSlug, 'register'),
    forgotPassword: normalizeRouteSlug(settings?.forgotPasswordSlug, 'forgot-password'),
    passwordReset: normalizeRouteSlug(settings?.passwordResetSlug, 'password-reset'),
    contact: normalizeRouteSlug(settings?.contactSlug, 'contact'),
    faq: normalizeRouteSlug(settings?.faqSlug, 'faq'),
    terms: normalizeRouteSlug(settings?.termsSlug, 'terms'),
    privacy: normalizeRouteSlug(settings?.privacySlug, 'privacy'),
    submitTestimonial: normalizeRouteSlug(settings?.submitTestimonialSlug, 'submit-testimonial'),
    orderDetail: normalizeRouteSlug(settings?.orderDetailSlug, 'my-order-detail'),
    bookingDetail: normalizeRouteSlug(settings?.bookingDetailSlug, 'my-booking-detail'),
    profile: normalizeRouteSlug(settings?.profileSlug, 'my-profile'),
  }
}
