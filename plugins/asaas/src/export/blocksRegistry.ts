import type { Block, Field } from 'payload'
import React from 'react'
import { getVisibleBlocks, isBlockHidden } from '../blocks/registry'

/**
 * Default administrative group categorizations for all built-in Asaas blocks.
 * In Payload CMS v3, `admin.group` organizes blocks neatly in the block picker.
 */
export const DEFAULT_BLOCK_GROUPS: Record<string, string> = {
  // Hero & Media
  heroCarousel: 'Hero & Media',
  heroVideo: 'Hero & Media',
  heroSplit: 'Hero & Media',
  'hero-split': 'Hero & Media',
  heroLeadCapture: 'Hero & Media',
  'hero-lead-capture': 'Hero & Media',
  imageText: 'Hero & Media',

  // Content & Layout
  ctaBanner: 'Content & Layout',
  faq: 'Content & Layout',
  featureCardsGrid: 'Content & Layout',
  statsBlock: 'Content & Layout',
  'stats-block': 'Content & Layout',
  processSteps: 'Content & Layout',
  'process-steps': 'Content & Layout',
  teamBlock: 'Content & Layout',
  'team-block': 'Content & Layout',
  logoCards: 'Content & Layout',
  richTextEditor: 'Content & Layout',
  postsList: 'Content & Layout',
  'posts-list': 'Content & Layout',
  pageHeader: 'Content & Layout',
  'page-header': 'Content & Layout',
  sectionNav: 'Content & Layout',
  'section-nav': 'Content & Layout',
  featureSpotlight: 'Content & Layout',
  'feature-spotlight': 'Content & Layout',
  showcaseBento: 'Content & Layout',
  'showcase-bento': 'Content & Layout',
  featuredPost: 'Content & Layout',
  'featured-post': 'Content & Layout',
  singlePost: 'Content & Layout',
  'single-post': 'Content & Layout',
  post: 'Content & Layout',
  searchResults: 'Content & Layout',
  'search-results': 'Content & Layout',

  // Forms & Interaction
  contactBlock: 'Forms',
  formBlock: 'Forms',
  submitTestimonial: 'Forms',
  'submit-testimonial': 'Forms',

  // E-Commerce
  featuredProducts: 'E-Commerce',
  productCategories: 'E-Commerce',
  productPromoBanner: 'E-Commerce',
  singleProductHero: 'E-Commerce',
  singleProduct: 'E-Commerce',
  'single-product': 'E-Commerce',
  product: 'E-Commerce',
  checkout: 'E-Commerce',
  cart: 'E-Commerce',
  productsList: 'E-Commerce',
  'products-list': 'E-Commerce',
  orderHistory: 'E-Commerce',
  'order-history': 'E-Commerce',
  orderDetail: 'E-Commerce',
  'order-detail': 'E-Commerce',
  favouriteProducts: 'E-Commerce',
  'favourite-products': 'E-Commerce',
  orderConfirmation: 'E-Commerce',
  'order-confirmation': 'E-Commerce',

  // Reservations & Booking
  'services-grid': 'Reservations',
  servicesGrid: 'Reservations',
  'booking-wizard': 'Reservations',
  bookingWizard: 'Reservations',
  'featured-service': 'Reservations',
  featuredService: 'Reservations',
  'single-service': 'Reservations',
  singleService: 'Reservations',
  service: 'Reservations',
  servicesList: 'Reservations',
  'services-list': 'Reservations',
  bookingHistory: 'Reservations',
  'booking-history': 'Reservations',
  bookingDetail: 'Reservations',
  'booking-detail': 'Reservations',

  // Auth & Accounts
  login: 'Auth & Accounts',
  register: 'Auth & Accounts',
  account: 'Auth & Accounts',
  profile: 'Auth & Accounts',
  'forgot-password': 'Auth & Accounts',
  forgotPassword: 'Auth & Accounts',
  'reset-password': 'Auth & Accounts',
  resetPassword: 'Auth & Accounts',
  'two-factor': 'Auth & Accounts',
  twoFactor: 'Auth & Accounts',
  twoFactorChallenge: 'Auth & Accounts',
  'two-factor-challenge': 'Auth & Accounts',
  'two-factor-setup': 'Auth & Accounts',
  twoFactorSetup: 'Auth & Accounts',
  'account-security': 'Auth & Accounts',
  accountSecurity: 'Auth & Accounts',
  userDashboard: 'Auth & Accounts',
  'user-dashboard': 'Auth & Accounts',
  orderList: 'Auth & Accounts',
  'order-list': 'Auth & Accounts',
  addressList: 'Auth & Accounts',
  'address-list': 'Auth & Accounts',
  notificationsList: 'Auth & Accounts',
  'notifications-list': 'Auth & Accounts',
  bookingsList: 'Auth & Accounts',
  'bookings-list': 'Auth & Accounts',
  favouritesList: 'Auth & Accounts',
  'favourites-list': 'Auth & Accounts',
  reviewsList: 'Auth & Accounts',
  'reviews-list': 'Auth & Accounts',

  publicProfile: 'Auth & Accounts',
  'public-profile': 'Auth & Accounts',

  // Essentials
  notFound: 'Essentials',
  'not-found': 'Essentials',
  offline: 'Essentials',

  // Marketing
  subscriptionBlock: 'Marketing',
  newsletterUnsubscribe: 'Marketing',
  'newsletter-unsubscribe': 'Marketing',
  adsenseBlock: 'Marketing',
  testimonialsBlock: 'Marketing',
  'testimonials-block': 'Marketing',
  pricingTable: 'Marketing',
  'pricing-table': 'Marketing',
  comparisonTable: 'Marketing',
  'comparison-table': 'Marketing',

  // System & Maintenance
  maintenance: 'System & Maintenance',

  // Tax & VAT
  taxBreakdown: 'Tax & VAT',
  'tax-breakdown': 'Tax & VAT',
}

export type BlockGroup = string | Record<string, string>

/**
 * Block override definition: allows replacing with a custom Block,
 * merging partial properties (admin, labels, imageURL, fields),
 * or transforming via a callback function.
 */
export type BlockOverride = Block | Partial<Block> | ((defaultBlock: Block) => Block)

/**
 * Map of customizable block and layout frontend React components.
 * Developers can easily supply their own branded UI components
 * for any of the built-in Asaas blocks or layout elements.
 */
export interface AsaasComponentOverrides {
  /**
   * Custom Header component to render in the layout.
   */
  header?: React.ComponentType<any>
  /**
   * Custom Footer component to render in the layout.
   */
  footer?: React.ComponentType<any>
  /**
   * Custom Announcement component to replace the default AnnouncementBar.
   */
  announcement?: React.ComponentType<any>
  /**
   * Custom Counter / Countdown component to replace the default CountdownTimer.
   */
  counter?: React.ComponentType<any>
  countdown?: React.ComponentType<any>
  /**
   * Custom Login block / form component.
   */
  login?: React.ComponentType<any>
  /**
   * Custom Signup / Register block / form component.
   */
  signup?: React.ComponentType<any>
  register?: React.ComponentType<any>
  /**
   * Custom Forgot Password block / form component.
   */
  forgotPassword?: React.ComponentType<any>
  'forgot-password'?: React.ComponentType<any>
  forgetPassword?: React.ComponentType<any>
  'forget-password'?: React.ComponentType<any>
  /**
   * Custom Reset Password block / form component.
   */
  resetPassword?: React.ComponentType<any>
  'reset-password'?: React.ComponentType<any>
  /**
   * Custom Two-Factor Verification Challenge block component.
   */
  twoFactor?: React.ComponentType<any>
  'two-factor'?: React.ComponentType<any>
  twoFactorChallenge?: React.ComponentType<any>
  'two-factor-challenge'?: React.ComponentType<any>
  /**
   * Custom Two-Factor Setup block component.
   */
  twoFactorSetup?: React.ComponentType<any>
  'two-factor-setup'?: React.ComponentType<any>
  /**
   * Custom Account Security & 2FA Settings block component.
   */
  accountSecurity?: React.ComponentType<any>
  'account-security'?: React.ComponentType<any>
  /**
   * Custom User Profile block / view component.
   */
  profile?: React.ComponentType<any>
  /**
   * Custom User Account / Dashboard block / view component.
   */
  account?: React.ComponentType<any>
  /**
   * Custom FAQ block component.
   */
  faq?: React.ComponentType<any>
  FAQ?: React.ComponentType<any>
  /**
   * Custom Featured Products block component.
   */
  featuredProducts?: React.ComponentType<any>
  'featured-products'?: React.ComponentType<any>
  /**
   * Custom Product Categories block component.
   */
  productCategories?: React.ComponentType<any>
  'product-categories'?: React.ComponentType<any>
  /**
   * Custom Single Product Hero block component.
   */
  singleProductHero?: React.ComponentType<any>
  'single-product-hero'?: React.ComponentType<any>
  /**
   * Custom Single Product block component.
   */
  singleProduct?: React.ComponentType<any>
  'single-product'?: React.ComponentType<any>
  product?: React.ComponentType<any>
  /**
   * Custom Cart block / view component.
   */
  cart?: React.ComponentType<any>
  /**
   * Custom Checkout block / view component.
   */
  checkout?: React.ComponentType<any>
  /**
   * Custom Services Grid block component.
   */
  servicesGrid?: React.ComponentType<any>
  'services-grid'?: React.ComponentType<any>
  serviceGrid?: React.ComponentType<any>
  'service-grid'?: React.ComponentType<any>
  /**
   * Custom Booking Wizard block component.
   */
  bookingWizard?: React.ComponentType<any>
  'booking-wizard'?: React.ComponentType<any>
  /**
   * Custom Featured Services block component.
   */
  featuredService?: React.ComponentType<any>
  'featured-service'?: React.ComponentType<any>
  featuredServices?: React.ComponentType<any>
  'featured-services'?: React.ComponentType<any>
  /**
   * Custom Single Service block component.
   */
  singleService?: React.ComponentType<any>
  'single-service'?: React.ComponentType<any>
  service?: React.ComponentType<any>
  /**
   * Custom Maintenance block component.
   */
  maintenance?: React.ComponentType<any>
  /**
   * Custom Posts List block component.
   */
  postsList?: React.ComponentType<any>
  'posts-list'?: React.ComponentType<any>
  /**
   * Custom Single Post block component.
   */
  singlePost?: React.ComponentType<any>
  'single-post'?: React.ComponentType<any>
  post?: React.ComponentType<any>
  /**
   * Custom Products List block component.
   */
  productsList?: React.ComponentType<any>
  'products-list'?: React.ComponentType<any>
  /**
   * Custom Order History block component.
   */
  orderHistory?: React.ComponentType<any>
  'order-history'?: React.ComponentType<any>
  /**
   * Custom Order Detail block component.
   */
  orderDetail?: React.ComponentType<any>
  'order-detail'?: React.ComponentType<any>
  /**
   * Custom Favourite Products (Wishlist) block component.
   */
  favouriteProducts?: React.ComponentType<any>
  'favourite-products'?: React.ComponentType<any>
  wishlist?: React.ComponentType<any>
  /**
   * Custom Order & Booking Confirmation block component.
   */
  orderConfirmation?: React.ComponentType<any>
  'order-confirmation'?: React.ComponentType<any>
  /**
   * Custom Services List block component.
   */
  servicesList?: React.ComponentType<any>
  'services-list'?: React.ComponentType<any>
  /**
   * Custom Search Results block component.
   */
  searchResults?: React.ComponentType<any>
  'search-results'?: React.ComponentType<any>
  /**
   * Custom Submit Testimonial block component.
   */
  submitTestimonial?: React.ComponentType<any>
  'submit-testimonial'?: React.ComponentType<any>
  /**
   * Custom Booking History (Appointments) block component.
   */
  bookingHistory?: React.ComponentType<any>
  'booking-history'?: React.ComponentType<any>
  appointments?: React.ComponentType<any>
  /**
   * Custom Booking Detail block component.
   */
  bookingDetail?: React.ComponentType<any>
  'booking-detail'?: React.ComponentType<any>

  /**
   * Custom Hero Split block component.
   */
  heroSplit?: React.ComponentType<any>
  'hero-split'?: React.ComponentType<any>
  /**
   * Custom Stats & Metrics block component.
   */
  statsBlock?: React.ComponentType<any>
  'stats-block'?: React.ComponentType<any>
  stats?: React.ComponentType<any>
  /**
   * Custom Testimonials block component.
   */
  testimonialsBlock?: React.ComponentType<any>
  'testimonials-block'?: React.ComponentType<any>
  testimonials?: React.ComponentType<any>
  /**
   * Custom Pricing Table block component.
   */
  pricingTable?: React.ComponentType<any>
  'pricing-table'?: React.ComponentType<any>
  pricing?: React.ComponentType<any>
  /**
   * Custom Process Steps block component.
   */
  processSteps?: React.ComponentType<any>
  'process-steps'?: React.ComponentType<any>
  steps?: React.ComponentType<any>
  /**
   * Custom Team block component.
   */
  teamBlock?: React.ComponentType<any>
  'team-block'?: React.ComponentType<any>
  team?: React.ComponentType<any>
  /**
   * Custom Hero Lead Capture block component.
   */
  heroLeadCapture?: React.ComponentType<any>
  'hero-lead-capture'?: React.ComponentType<any>
  /**
   * Custom Page Header block component.
   */
  pageHeader?: React.ComponentType<any>
  'page-header'?: React.ComponentType<any>
  /**
   * Custom Section Nav (sub-navigation) block component.
   */
  sectionNav?: React.ComponentType<any>
  'section-nav'?: React.ComponentType<any>
  /**
   * Custom Comparison Table block component.
   */
  comparisonTable?: React.ComponentType<any>
  'comparison-table'?: React.ComponentType<any>
  comparison?: React.ComponentType<any>
  /**
   * Custom Feature Spotlight block component.
   */
  featureSpotlight?: React.ComponentType<any>
  'feature-spotlight'?: React.ComponentType<any>
  /**
   * Custom Showcase Bento & Gallery block component.
   */
  showcaseBento?: React.ComponentType<any>
  'showcase-bento'?: React.ComponentType<any>
  /**
   * Custom Featured Post block component.
   */
  featuredPost?: React.ComponentType<any>
  'featured-post'?: React.ComponentType<any>
  /**
   * Custom Not Found (404) block component.
   */
  notFound?: React.ComponentType<any>
  'not-found'?: React.ComponentType<any>
  /**
   * Custom Offline block component.
   */
  offline?: React.ComponentType<any>
  /**
   * Custom Public Profile block component.
   */
  publicProfile?: React.ComponentType<any>
  'public-profile'?: React.ComponentType<any>
  /**
   * Custom Account Reviews List block component.
   */
  reviewsList?: React.ComponentType<any>
  'reviews-list'?: React.ComponentType<any>
  /**
   * Custom Newsletter Unsubscribe block component.
   */
  newsletterUnsubscribe?: React.ComponentType<any>
  'newsletter-unsubscribe'?: React.ComponentType<any>

  /**
   * Custom Tax Breakdown block component.
   */
  taxBreakdown?: React.ComponentType<any>
  'tax-breakdown'?: React.ComponentType<any>

  /**
   * Custom Gift Cards List block component.
   */
  giftCardsList?: React.ComponentType<any>
  'gift-cards-list'?: React.ComponentType<any>

  /**
   * Custom Floating Cart Drawer & Cookie Banner shell components.
   */
  cartDrawer?: React.ComponentType<any>
  'cart-drawer'?: React.ComponentType<any>
  CartDrawer?: React.ComponentType<any>
  cookieBanner?: React.ComponentType<any>
  'cookie-banner'?: React.ComponentType<any>
  CookieBanner?: React.ComponentType<any>

  /**
   * Custom Product & Service card components.
   */
  productCard?: React.ComponentType<any>
  'product-card'?: React.ComponentType<any>
  ProductCard?: React.ComponentType<any>
  serviceCard?: React.ComponentType<any>
  'service-card'?: React.ComponentType<any>
  ServiceCard?: React.ComponentType<any>

  /**
   * Any additional arbitrary custom block components.
   */
  [slug: string]: React.ComponentType<any> | undefined
}

/**
 * Options for configuring and grouping blocks in `asaasPlugin`.
 */
export interface BlockConfigOptions {
  /**
   * Additional custom blocks to append to the default block list.
   */
  extra?: Block[]
  /**
   * Custom group mapping for blocks by slug.
   * Pass a group name (or localized map), or `false`/`null`/`''` to ungroup.
   * Example: `{ myPromo: 'Marketing', faq: 'Help Center' }`
   */
  groups?: Record<string, BlockGroup | false | null | ''>
  /**
   * Default group name for blocks that don't have an explicit group assigned.
   * @default 'Custom'
   */
  defaultGroup?: BlockGroup
  /**
   * Complete block list override or transform callback.
   */
  items?: Block[] | ((defaultBlocks: Block[]) => Block[])
  /**
   * Granular overrides or replacements for specific blocks by slug.
   * Allows replacing a built-in block with a custom Block definition,
   * merging partial properties, or transforming it via a function: `(defaultBlock) => Block`.
   *
   * Example:
   * ```ts
   * overrides: {
   *   faq: { labels: { singular: 'Help Item', plural: 'Help Items' } },
   *   login: customLoginBlock,
   * }
   * ```
   */
  overrides?: Record<string, BlockOverride>
  /**
   * Frontend component overrides mapping block slugs to React components.
   * Automatically registered in the global block registry.
   */
  components?: AsaasComponentOverrides
}

export interface CreateBlockOptions extends Omit<Block, 'slug' | 'fields' | 'labels'> {
  slug: string
  fields: Field[]
  group?: BlockGroup
  label?: string | Record<string, string>
  labels?:
    | Block['labels']
    | {
        singular?: string | Record<string, string>
        plural?: string | Record<string, string>
      }
  imageURL?: string
  imageAltText?: string
}

/**
 * Convenience helper to define a new Payload Block with group categorization,
 * label normalization, and visual image preview support.
 */
export function createBlock(options: CreateBlockOptions): Block {
  const { group, admin, imageURL, imageAltText, label, labels, ...rest } = options
  const resolvedLabels = labels || (label ? { singular: label, plural: label } : undefined)
  return {
    ...rest,
    ...(resolvedLabels ? { labels: resolvedLabels } : {}),
    ...(imageURL ? { imageURL } : {}),
    ...(imageAltText ? { imageAltText } : {}),
    admin: {
      ...admin,
      ...(group ? { group } : {}),
    },
  } as Block
}

/**
 * Applies group categorizations to an array of blocks.
 * If a block doesn't have an explicit group, it resolves from `customGroups`,
 * then `DEFAULT_BLOCK_GROUPS`, and finally `defaultGroup` (defaulting to 'Custom').
 */
export function groupBlocks(
  blocks: Block[],
  customGroups?: Record<string, BlockGroup | false | null | ''>,
  defaultGroup?: BlockGroup,
): Block[] {
  if (!Array.isArray(blocks)) return []

  return blocks.map((block) => {
    const slug = block.slug

    // If explicitly set to false, null, or empty string, remove any group
    if (customGroups && slug in customGroups) {
      const explicit = customGroups[slug]
      if (explicit === false || explicit === null || explicit === '') {
        const { group: _, ...adminWithoutGroup } = block.admin || {}
        return {
          ...block,
          admin: adminWithoutGroup,
        }
      }
    }

    const resolvedGroup =
      customGroups?.[slug] ||
      block.admin?.group ||
      DEFAULT_BLOCK_GROUPS[slug] ||
      defaultGroup ||
      'Custom'

    if (resolvedGroup) {
      return {
        ...block,
        admin: {
          ...block.admin,
          group: resolvedGroup,
        },
      }
    }

    return block
  })
}

export interface ResolvePageBlocksOptions {
  /**
   * Additional custom blocks to append to the default block list.
   */
  extraBlocks?: Block[]
  /**
   * Custom group mapping for blocks by slug.
   * Example: `{ myBlock: 'Marketing', heroVideo: 'Headers' }`
   */
  blockGroups?: Record<string, BlockGroup | false | null | ''>
  /**
   * Default group name for blocks that don't have an explicit group assigned.
   * @default 'Custom'
   */
  defaultGroup?: BlockGroup
  /**
   * Alias for defaultGroup
   */
  defaultBlockGroup?: BlockGroup
  /**
   * Custom page builder block configuration, array, or transform callback.
   */
  pageBlocks?: Block[] | ((defaultBlocks: Block[]) => Block[]) | BlockConfigOptions
  /**
   * Primary alias for `pageBlocks`
   */
  blocks?: Block[] | ((defaultBlocks: Block[]) => Block[]) | BlockConfigOptions
  /**
   * Granular overrides or replacements for specific blocks by slug.
   */
  overrides?: Record<string, BlockOverride>
  /**
   * Alias for overrides
   */
  blockOverrides?: Record<string, BlockOverride>
  /**
   * Frontend component overrides mapping block slugs to React components.
   */
  components?: AsaasComponentOverrides
  /**
   * Subsystem hide predicate function to filter out blocks from disabled modules
   */
  shouldHideBlock?: (slug: string) => boolean
}

/**
 * Canonical block slug alias mapping to support all common naming variations,
 * synonyms (e.g. signup <-> register, forget-password <-> forgot-password),
 * and casing styles (kebab-case vs camelCase).
 */
export const BLOCK_SLUG_ALIASES: Record<string, string[]> = {
  // Auth & Accounts
  login: ['login'],
  register: ['register', 'signup', 'sign-up', 'signUp'],
  signup: ['register', 'signup', 'sign-up', 'signUp'],
  'sign-up': ['register', 'signup', 'sign-up', 'signUp'],
  signUp: ['register', 'signup', 'sign-up', 'signUp'],
  'forgot-password': ['forgot-password', 'forgotPassword', 'forget-password', 'forgetPassword'],
  forgotPassword: ['forgot-password', 'forgotPassword', 'forget-password', 'forgetPassword'],
  'forget-password': ['forgot-password', 'forgotPassword', 'forget-password', 'forgetPassword'],
  forgetPassword: ['forgot-password', 'forgotPassword', 'forget-password', 'forgetPassword'],
  'reset-password': ['reset-password', 'resetPassword'],
  resetPassword: ['reset-password', 'resetPassword'],
  'two-factor': ['two-factor', 'twoFactor', 'twoFactorChallenge', 'two-factor-challenge'],
  twoFactor: ['two-factor', 'twoFactor', 'twoFactorChallenge', 'two-factor-challenge'],
  twoFactorChallenge: ['two-factor', 'twoFactor', 'twoFactorChallenge', 'two-factor-challenge'],
  'two-factor-challenge': ['two-factor', 'twoFactor', 'twoFactorChallenge', 'two-factor-challenge'],
  'two-factor-setup': ['two-factor-setup', 'twoFactorSetup'],
  twoFactorSetup: ['two-factor-setup', 'twoFactorSetup'],
  'account-security': ['account-security', 'accountSecurity'],
  accountSecurity: ['account-security', 'accountSecurity'],
  profile: ['profile'],
  account: ['account'],
  userDashboard: ['userDashboard', 'user-dashboard'],
  'user-dashboard': ['userDashboard', 'user-dashboard'],
  orderList: ['orderList', 'order-list'],
  'order-list': ['orderList', 'order-list'],
  addressList: ['addressList', 'address-list'],
  'address-list': ['addressList', 'address-list'],
  notificationsList: ['notificationsList', 'notifications-list'],
  'notifications-list': ['notificationsList', 'notifications-list'],
  bookingsList: ['bookingsList', 'bookings-list'],
  'bookings-list': ['bookingsList', 'bookings-list'],
  favouritesList: ['favouritesList', 'favourites-list'],
  'favourites-list': ['favouritesList', 'favourites-list'],
  reviewsList: ['reviewsList', 'reviews-list'],
  'reviews-list': ['reviewsList', 'reviews-list'],

  // Content & Layout
  faq: ['faq', 'FAQ'],
  FAQ: ['faq', 'FAQ'],
  heroCarousel: ['heroCarousel', 'hero-carousel'],
  'hero-carousel': ['heroCarousel', 'hero-carousel'],
  heroVideo: ['heroVideo', 'hero-video'],
  'hero-video': ['heroVideo', 'hero-video'],
  imageText: ['imageText', 'image-text'],
  'image-text': ['imageText', 'image-text'],
  ctaBanner: ['ctaBanner', 'cta-banner'],
  'cta-banner': ['ctaBanner', 'cta-banner'],
  featureCardsGrid: ['featureCardsGrid', 'feature-cards-grid'],
  'feature-cards-grid': ['featureCardsGrid', 'feature-cards-grid'],
  logoCards: ['logoCards', 'logo-cards'],
  'logo-cards': ['logoCards', 'logo-cards'],
  richTextEditor: ['richTextEditor', 'rich-text-editor', 'richtext'],
  'rich-text-editor': ['richTextEditor', 'rich-text-editor', 'richtext'],
  postsList: ['postsList', 'posts-list', 'posts'],
  'posts-list': ['postsList', 'posts-list', 'posts'],
  featureSpotlight: ['featureSpotlight', 'feature-spotlight'],
  'feature-spotlight': ['featureSpotlight', 'feature-spotlight'],
  showcaseBento: ['showcaseBento', 'showcase-bento'],
  'showcase-bento': ['showcaseBento', 'showcase-bento'],
  featuredPost: ['featuredPost', 'featured-post'],
  'featured-post': ['featuredPost', 'featured-post'],
  singlePost: ['singlePost', 'single-post', 'post'],
  'single-post': ['singlePost', 'single-post', 'post'],
  post: ['singlePost', 'single-post', 'post'],
  searchResults: ['searchResults', 'search-results', 'search'],
  'search-results': ['searchResults', 'search-results', 'search'],
  submitTestimonial: ['submitTestimonial', 'submit-testimonial'],
  'submit-testimonial': ['submitTestimonial', 'submit-testimonial'],

  // E-Commerce
  featuredProducts: ['featuredProducts', 'featured-products'],
  'featured-products': ['featuredProducts', 'featured-products'],
  productCategories: ['productCategories', 'product-categories'],
  'product-categories': ['productCategories', 'product-categories'],
  singleProductHero: ['singleProductHero', 'single-product-hero'],
  'single-product-hero': ['singleProductHero', 'single-product-hero'],
  singleProduct: ['singleProduct', 'single-product', 'product'],
  'single-product': ['singleProduct', 'single-product', 'product'],
  product: ['singleProduct', 'single-product', 'product'],
  productPromoBanner: ['productPromoBanner', 'product-promo-banner'],
  'product-promo-banner': ['productPromoBanner', 'product-promo-banner'],
  cart: ['cart'],
  checkout: ['checkout'],
  productsList: ['productsList', 'products-list', 'products'],
  'products-list': ['productsList', 'products-list', 'products'],
  orderHistory: ['orderHistory', 'order-history', 'orders-history', 'orders'],
  'order-history': ['orderHistory', 'order-history', 'orders-history', 'orders'],
  orderDetail: ['orderDetail', 'order-detail', 'order'],
  'order-detail': ['orderDetail', 'order-detail', 'order'],
  favouriteProducts: ['favouriteProducts', 'favourite-products', 'wishlist', 'favorites'],
  'favourite-products': ['favouriteProducts', 'favourite-products', 'wishlist', 'favorites'],
  wishlist: ['favouriteProducts', 'favourite-products', 'wishlist', 'favorites'],
  orderConfirmation: ['orderConfirmation', 'order-confirmation'],
  'order-confirmation': ['orderConfirmation', 'order-confirmation'],

  // Reservations & Booking
  'services-grid': ['services-grid', 'servicesGrid', 'service-grid', 'serviceGrid'],
  servicesGrid: ['services-grid', 'servicesGrid', 'service-grid', 'serviceGrid'],
  'service-grid': ['services-grid', 'servicesGrid', 'service-grid', 'serviceGrid'],
  serviceGrid: ['services-grid', 'servicesGrid', 'service-grid', 'serviceGrid'],
  'booking-wizard': ['booking-wizard', 'bookingWizard'],
  bookingWizard: ['booking-wizard', 'bookingWizard'],
  'featured-service': [
    'featured-service',
    'featuredService',
    'featuredServices',
    'featured-services',
  ],
  featuredService: ['featured-service', 'featuredService', 'featuredServices', 'featured-services'],
  featuredServices: [
    'featured-service',
    'featuredService',
    'featuredServices',
    'featured-services',
  ],
  'featured-services': [
    'featured-service',
    'featuredService',
    'featuredServices',
    'featured-services',
  ],
  servicesList: ['servicesList', 'services-list', 'services'],
  'services-list': ['servicesList', 'services-list', 'services'],
  singleService: ['singleService', 'single-service', 'service'],
  'single-service': ['singleService', 'single-service', 'service'],
  service: ['singleService', 'single-service', 'service'],
  bookingHistory: ['bookingHistory', 'booking-history', 'appointments', 'my-appointments'],
  'booking-history': ['bookingHistory', 'booking-history', 'appointments', 'my-appointments'],
  appointments: ['bookingHistory', 'booking-history', 'appointments', 'my-appointments'],
  bookingDetail: ['bookingDetail', 'booking-detail', 'appointment-detail'],
  'booking-detail': ['bookingDetail', 'booking-detail', 'appointment-detail'],

  // Marketing & Announcement
  announcement: ['announcement', 'announcementBar', 'announcements'],
  announcementBar: ['announcement', 'announcementBar', 'announcements'],
  announcements: ['announcement', 'announcementBar', 'announcements'],
  counter: ['counter', 'countdown', 'countdownTimer', 'timer'],
  countdown: ['counter', 'countdown', 'countdownTimer', 'timer'],
  countdownTimer: ['counter', 'countdown', 'countdownTimer', 'timer'],
  newsletterUnsubscribe: ['newsletterUnsubscribe', 'newsletter-unsubscribe'],
  'newsletter-unsubscribe': ['newsletterUnsubscribe', 'newsletter-unsubscribe'],

  // Layout & Globals
  header: ['header', 'Header'],
  footer: ['footer', 'Footer'],

  // System & Maintenance
  maintenance: ['maintenance'],
  notFound: ['notFound', 'not-found'],
  'not-found': ['notFound', 'not-found'],
  offline: ['offline'],
  publicProfile: ['publicProfile', 'public-profile'],
  'public-profile': ['publicProfile', 'public-profile'],

  // Phase 1 Enriched Blocks
  heroSplit: ['heroSplit', 'hero-split'],
  'hero-split': ['heroSplit', 'hero-split'],
  statsBlock: ['statsBlock', 'stats-block', 'stats'],
  'stats-block': ['statsBlock', 'stats-block', 'stats'],
  stats: ['statsBlock', 'stats-block', 'stats'],
  testimonialsBlock: ['testimonialsBlock', 'testimonials-block', 'testimonials', 'reviews'],
  'testimonials-block': ['testimonialsBlock', 'testimonials-block', 'testimonials', 'reviews'],
  testimonials: ['testimonialsBlock', 'testimonials-block', 'testimonials', 'reviews'],
  pricingTable: ['pricingTable', 'pricing-table', 'pricing'],
  'pricing-table': ['pricingTable', 'pricing-table', 'pricing'],
  pricing: ['pricingTable', 'pricing-table', 'pricing'],

  // Phase 2 Enriched Blocks
  processSteps: ['processSteps', 'process-steps', 'steps', 'how-it-works', 'howItWorks'],
  'process-steps': ['processSteps', 'process-steps', 'steps', 'how-it-works', 'howItWorks'],
  steps: ['processSteps', 'process-steps', 'steps', 'how-it-works', 'howItWorks'],
  teamBlock: ['teamBlock', 'team-block', 'team', 'members'],
  'team-block': ['teamBlock', 'team-block', 'team', 'members'],
  team: ['teamBlock', 'team-block', 'team', 'members'],
  heroLeadCapture: ['heroLeadCapture', 'hero-lead-capture', 'lead-capture', 'waitlist'],
  'hero-lead-capture': ['heroLeadCapture', 'hero-lead-capture', 'lead-capture', 'waitlist'],

  // Phase 3 Enriched Blocks
  pageHeader: ['pageHeader', 'page-header'],
  'page-header': ['pageHeader', 'page-header'],
  sectionNav: ['sectionNav', 'section-nav', 'subnav'],
  'section-nav': ['sectionNav', 'section-nav', 'subnav'],
  comparisonTable: ['comparisonTable', 'comparison-table', 'comparison', 'compare'],
  'comparison-table': ['comparisonTable', 'comparison-table', 'comparison', 'compare'],
  comparison: ['comparisonTable', 'comparison-table', 'comparison', 'compare'],

  // Tax & VAT Blocks
  taxBreakdown: ['taxBreakdown', 'tax-breakdown'],
  'tax-breakdown': ['taxBreakdown', 'tax-breakdown'],

  // Gift Cards & Loyalty
  giftCardsList: ['giftCardsList', 'gift-cards-list'],
  'gift-cards-list': ['giftCardsList', 'gift-cards-list'],

  // Shell Drawers & Reusable Cards
  cartDrawer: ['cartDrawer', 'cart-drawer', 'CartDrawer'],
  'cart-drawer': ['cartDrawer', 'cart-drawer', 'CartDrawer'],
  CartDrawer: ['cartDrawer', 'cart-drawer', 'CartDrawer'],
  cookieBanner: ['cookieBanner', 'cookie-banner', 'CookieBanner'],
  'cookie-banner': ['cookieBanner', 'cookie-banner', 'CookieBanner'],
  CookieBanner: ['cookieBanner', 'cookie-banner', 'CookieBanner'],
  productCard: ['productCard', 'product-card', 'ProductCard'],
  'product-card': ['productCard', 'product-card', 'ProductCard'],
  ProductCard: ['productCard', 'product-card', 'ProductCard'],
  serviceCard: ['serviceCard', 'service-card', 'ServiceCard'],
  'service-card': ['serviceCard', 'service-card', 'ServiceCard'],
  ServiceCard: ['serviceCard', 'service-card', 'ServiceCard'],
}

/**
 * Normalizes a slug to check for alternate forms (kebab-case vs camelCase).
 */
function toCamelCase(str: string): string {
  return str.replace(/-([a-z])/g, (_, g) => g.toUpperCase())
}

function toKebabCase(str: string): string {
  return str.replace(/([A-Z])/g, '-$1').toLowerCase()
}

/**
 * Returns all possible alias keys and casing variants for a given slug.
 */
export function getSlugCandidates(slug: string): string[] {
  const camel = toCamelCase(slug)
  const kebab = toKebabCase(slug)
  const aliases =
    BLOCK_SLUG_ALIASES[slug] || BLOCK_SLUG_ALIASES[camel] || BLOCK_SLUG_ALIASES[kebab] || []
  return Array.from(new Set([slug, camel, kebab, ...aliases]))
}

/**
 * Resolves the final blocks list for the `pages` layout, combining defaults,
 * custom blocks, overrides, disabled module filtering, and group configurations.
 */
export function resolvePageBlocks(
  defaultBlocks: Block[],
  options?: ResolvePageBlocksOptions,
): Block[] {
  const shouldHide = options?.shouldHideBlock || (() => false)

  // 1. Automatically register frontend components if provided
  const componentsToRegister =
    options?.components ||
    (typeof options?.blocks === 'object' && !Array.isArray(options.blocks)
      ? (options.blocks as BlockConfigOptions).components
      : undefined) ||
    (typeof options?.pageBlocks === 'object' && !Array.isArray(options.pageBlocks)
      ? (options.pageBlocks as BlockConfigOptions).components
      : undefined)

  if (componentsToRegister) {
    registerBlockComponents(componentsToRegister)
  }

  // 2. Start with non-hidden default blocks
  let resolved: Block[] = (defaultBlocks || []).filter(
    (b) => !shouldHide(b.slug) && !isBlockHidden(b.slug),
  )

  // 3. Resolve blocks / pageBlocks configuration
  const blocksOption = options?.blocks ?? options?.pageBlocks

  if (blocksOption) {
    if (typeof blocksOption === 'function') {
      resolved = blocksOption(resolved)
    } else if (Array.isArray(blocksOption)) {
      resolved = [...blocksOption]
    } else if (typeof blocksOption === 'object') {
      const cfg = blocksOption as BlockConfigOptions
      if (typeof cfg.items === 'function') {
        resolved = cfg.items(resolved)
      } else if (Array.isArray(cfg.items)) {
        resolved = [...cfg.items]
      }
      if (Array.isArray(cfg.extra) && cfg.extra.length > 0) {
        const existingSlugs = new Set(resolved.map((b) => b.slug))
        for (const extra of cfg.extra) {
          if (!shouldHide(extra.slug) && !existingSlugs.has(extra.slug)) {
            resolved.push(extra)
            existingSlugs.add(extra.slug)
          }
        }
      }
    }
  }

  // 4. Append extraBlocks and runtime-registered blocks (`registerBlock` / `extendAsaasPlugin`)
  const registryExtraBlocks = getVisibleBlocks().map((entry) => entry.config)
  const combinedExtras = [...(options?.extraBlocks || []), ...registryExtraBlocks]
  if (combinedExtras.length > 0) {
    const existingSlugs = new Set(resolved.map((b) => b.slug))
    for (const extra of combinedExtras) {
      if (!shouldHide(extra.slug) && !isBlockHidden(extra.slug) && !existingSlugs.has(extra.slug)) {
        resolved.push(extra)
        existingSlugs.add(extra.slug)
      }
    }
  }

  // 5. Apply per-block overrides / replacements
  const cfgOverrides =
    typeof blocksOption === 'object' && !Array.isArray(blocksOption)
      ? (blocksOption as BlockConfigOptions).overrides
      : undefined

  const allOverrides: Record<string, BlockOverride> = {
    ...(cfgOverrides || {}),
    ...(options?.overrides || {}),
    ...(options?.blockOverrides || {}),
  }

  if (Object.keys(allOverrides).length > 0) {
    resolved = resolved.map((block) => {
      const candidates = getSlugCandidates(block.slug)
      let matchedOverride: BlockOverride | undefined

      for (const candidate of candidates) {
        if (allOverrides[candidate]) {
          matchedOverride = allOverrides[candidate]
          break
        }
      }

      if (!matchedOverride) return block

      if (typeof matchedOverride === 'function') {
        return matchedOverride(block)
      }

      if (
        'slug' in matchedOverride &&
        'fields' in matchedOverride &&
        Array.isArray((matchedOverride as any).fields)
      ) {
        return matchedOverride as Block
      }

      return {
        ...block,
        ...matchedOverride,
        admin: {
          ...block.admin,
          ...(matchedOverride.admin || {}),
        },
      } as Block
    })
  }

  // 6. Ensure final list respects shouldHideBlock and runtime hideBlock()
  resolved = resolved.filter((b) => !shouldHide(b.slug) && !isBlockHidden(b.slug))

  // 7. Gather group assignments
  const cfgGroups =
    typeof blocksOption === 'object' && !Array.isArray(blocksOption)
      ? (blocksOption as BlockConfigOptions).groups
      : {}

  const groups = {
    ...(cfgGroups || {}),
    ...(options?.blockGroups || {}),
  }

  const defaultGroup =
    options?.defaultGroup ||
    options?.defaultBlockGroup ||
    (typeof blocksOption === 'object' && !Array.isArray(blocksOption)
      ? (blocksOption as BlockConfigOptions).defaultGroup
      : undefined)

  return groupBlocks(resolved, groups, defaultGroup)
}

// ── Global Frontend Block Component Registry ─────────────────────────────────

/**
 * Global map of custom block rendering components registered by host applications.
 */
export const customBlockRegistry: Record<string, React.ComponentType<any>> = {}

/**
 * Register a frontend React component for a given block slug.
 * Once registered, `<RenderBlocks>` will automatically render this component for that blockType.
 *
 * @param slug The block slug (e.g. 'login', 'signup', 'faq', 'cart')
 * @param component The React component to render
 */
export function registerBlockComponent(slug: string, component: React.ComponentType<any>): void {
  customBlockRegistry[slug] = component
}

/**
 * Register multiple frontend React block components at once.
 *
 * @param components An object mapping block slugs to React components
 */
export function registerBlockComponents(
  components: Record<string, React.ComponentType<any> | undefined>,
): void {
  for (const [key, comp] of Object.entries(components)) {
    if (comp) {
      registerBlockComponent(key, comp)
    }
  }
}

/**
 * Look up a block component by slug from a local instance map, the global registry,
 * or default components, with support for all canonical aliases and casing conventions.
 */
export function findBlockComponent(
  slug: string,
  instanceComponents?: Record<string, React.ComponentType<any>>,
  defaultComponents?: Record<string, React.ComponentType<any>>,
): React.ComponentType<any> | undefined {
  const candidates = getSlugCandidates(slug)

  // 1. Instance-level components take highest priority
  if (instanceComponents) {
    for (const key of candidates) {
      if (instanceComponents[key]) return instanceComponents[key]
    }
  }

  // 2. Global registry takes second priority
  for (const key of candidates) {
    if (customBlockRegistry[key]) return customBlockRegistry[key]
  }

  // 3. Default built-in components take fallback priority
  if (defaultComponents) {
    for (const key of candidates) {
      if (defaultComponents[key]) return defaultComponents[key]
    }
  }

  return undefined
}
