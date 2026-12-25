'use client'

import React from 'react'
import { customBlockRegistry, getSlugCandidates } from '../export/blocksRegistry'

type PreviewComponent = React.ComponentType<any>
type LazyPreviewComponent = React.LazyExoticComponent<PreviewComponent>

function lazyNamed(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): LazyPreviewComponent {
  return React.lazy(() =>
    loader().then((mod) => {
      const comp = mod[exportName]
      if (typeof comp !== 'function' && (typeof comp !== 'object' || comp === null)) {
        throw new Error(`[clientBlockPreviewRegistry] Missing export "${exportName}"`)
      }
      return { default: comp as PreviewComponent }
    }),
  )
}

// One lazy wrapper per unique client block component so normal page loads pay zero extra JS cost.
// Server-only blocks are intentionally omitted — BlockSettingsPopup indicates "Preview after save".
const AccountBlock = lazyNamed(() => import('../accounts/blocks/account/Component'), 'AccountBlock')
const AccountSecurityBlock = lazyNamed(
  () => import('../accounts/blocks/account-security/AccountSecurityBlock'),
  'AccountSecurityBlock',
)
const AdsenseBlock = lazyNamed(() => import('@bunyaan/payload-marketing/client'), 'AdsenseBlock')
const BookingDetailBlock = lazyNamed(
  () => import('../reservations/blocks/booking-detail/Component'),
  'BookingDetailBlock',
)
const BookingHistoryBlock = lazyNamed(
  () => import('../reservations/blocks/booking-history/Component'),
  'BookingHistoryBlock',
)
const BookingWizardBlockComponent = lazyNamed(
  () => import('../reservations/blocks/booking-wizard/component'),
  'BookingWizardBlockComponent',
)
const CartBlock = lazyNamed(() => import('../ecommerce/blocks/cart/Component'), 'CartBlock')
const CheckoutBlock = lazyNamed(
  () => import('../ecommerce/blocks/checkout/Component'),
  'CheckoutBlock',
)
const ComparisonTableBlock = lazyNamed(
  () => import('../content/blocks/comparison-table/ComparisonTableBlock'),
  'ComparisonTableBlock',
)
const ContactBlock = lazyNamed(
  () => import('../content/blocks/contact-block/ContactBlock'),
  'ContactBlock',
)
const CTABannerBlock = lazyNamed(
  () => import('../content/blocks/page/cta-banner/CTABannerBlock'),
  'CTABannerBlock',
)
const FavouriteProductsBlock = lazyNamed(
  () => import('../ecommerce/blocks/favourite-products/Component'),
  'FavouriteProductsBlock',
)
const FeatureCardsGridBlock = lazyNamed(
  () => import('../content/blocks/page/feature-cards-grid/FeatureCardsGridBlock'),
  'FeatureCardsGridBlock',
)
const FeaturedProductsBlock = lazyNamed(
  () => import('../ecommerce/blocks/featured-products/FeaturedProductsBlock'),
  'FeaturedProductsBlock',
)
const FeaturedServiceBlockComponent = lazyNamed(
  () => import('../reservations/blocks/featured-service/component'),
  'FeaturedServiceBlockComponent',
)
const FeatureSpotlightBlock = lazyNamed(
  () => import('../content/blocks/feature-spotlight/FeatureSpotlightBlock'),
  'FeatureSpotlightBlock',
)
const ForgotPasswordBlock = lazyNamed(
  () => import('../accounts/blocks/forgot-password/Component'),
  'ForgotPasswordBlock',
)
const FormBlock = lazyNamed(() => import('../form-builder/blocks/Component'), 'FormBlock')
const HeroCarouselBlock = lazyNamed(
  () => import('../content/blocks/hero-carousel/HeroCarouselBlock'),
  'HeroCarouselBlock',
)
const HeroLeadCaptureBlock = lazyNamed(
  () => import('../content/blocks/hero-lead-capture/HeroLeadCaptureBlock'),
  'HeroLeadCaptureBlock',
)
const HeroSplitBlock = lazyNamed(
  () => import('../content/blocks/hero-split/HeroSplitBlock'),
  'HeroSplitBlock',
)
const HeroVideoBlock = lazyNamed(
  () => import('../content/blocks/hero-video/HeroVideoBlock'),
  'HeroVideoBlock',
)
const ImageTextBlock = lazyNamed(
  () => import('../content/blocks/image-text/ImageTextBlock'),
  'ImageTextBlock',
)
const LoginBlock = lazyNamed(() => import('../accounts/blocks/login/LoginBlock'), 'LoginBlock')
const LogoCardsBlock = lazyNamed(
  () => import('../content/blocks/logo-cards/LogoCardsBlock'),
  'LogoCardsBlock',
)
const OfflineBlock = lazyNamed(() => import('./blocks/offline/Component'), 'OfflineBlock')
const OrderConfirmationBlock = lazyNamed(
  () => import('../ecommerce/blocks/order-confirmation/Component'),
  'OrderConfirmationBlock',
)
const OrderDetailBlock = lazyNamed(
  () => import('../ecommerce/blocks/order-detail/Component'),
  'OrderDetailBlock',
)
const OrderHistoryBlock = lazyNamed(
  () => import('../ecommerce/blocks/order-history/Component'),
  'OrderHistoryBlock',
)
const PageHeaderBlock = lazyNamed(
  () => import('../content/blocks/page-header/PageHeaderBlock'),
  'PageHeaderBlock',
)
const PostsListBlock = lazyNamed(
  () => import('../content/blocks/posts-list/Component'),
  'PostsListBlock',
)
const PricingTableBlock = lazyNamed(
  () => import('../content/blocks/pricing-table/PricingTableBlock'),
  'PricingTableBlock',
)
const ProcessStepsBlock = lazyNamed(
  () => import('../content/blocks/process-steps/ProcessStepsBlock'),
  'ProcessStepsBlock',
)
const ProductCategoriesBlock = lazyNamed(
  () => import('../ecommerce/blocks/product-categories/ProductCategoriesBlock'),
  'ProductCategoriesBlock',
)
const ProductPromoBannerBlock = lazyNamed(
  () => import('../ecommerce/blocks/product-promo-banner/ProductPromoBannerBlock'),
  'ProductPromoBannerBlock',
)
const ProductsListBlock = lazyNamed(
  () => import('../ecommerce/blocks/products-list/Component'),
  'ProductsListBlock',
)
const ProfileBlock = lazyNamed(() => import('../accounts/blocks/profile/Component'), 'ProfileBlock')
const RegisterBlock = lazyNamed(
  () => import('../accounts/blocks/register/RegisterBlock'),
  'RegisterBlock',
)
const ResetPasswordBlock = lazyNamed(
  () => import('../accounts/blocks/reset-password/Component'),
  'ResetPasswordBlock',
)
const RichTextEditorBlock = lazyNamed(
  () => import('../content/blocks/richtext-block/component'),
  'RichTextEditorBlock',
)
const SearchResultsBlock = lazyNamed(
  () => import('../search/blocks/search-results/Component'),
  'SearchResultsBlock',
)
const SectionNavBlock = lazyNamed(
  () => import('../content/blocks/section-nav/SectionNavBlock'),
  'SectionNavBlock',
)
const ServicesGridBlockComponent = lazyNamed(
  () => import('../reservations/blocks/services-grid/component'),
  'ServicesGridBlockComponent',
)
const ServicesListBlock = lazyNamed(
  () => import('../reservations/blocks/services-list/Component'),
  'ServicesListBlock',
)
const ShowcaseBentoBlock = lazyNamed(
  () => import('../content/blocks/showcase-bento/ShowcaseBentoBlock'),
  'ShowcaseBentoBlock',
)
const SingleProductHeroBlock = lazyNamed(
  () => import('../ecommerce/blocks/single-product-hero/SingleProductHeroBlock'),
  'SingleProductHeroBlock',
)
const StatsBlock = lazyNamed(
  () => import('../content/blocks/stats-block/StatsBlock'),
  'StatsBlock',
)
const SubmitTestimonialBlock = lazyNamed(
  () => import('../testimonials/blocks/submit-testimonial/Component'),
  'SubmitTestimonialBlock',
)
const SubscriptionBlock = lazyNamed(
  () => import('../content/blocks/subscription/SubscriptionBlock'),
  'SubscriptionBlock',
)
const TeamBlock = lazyNamed(() => import('../content/blocks/team-block/TeamBlock'), 'TeamBlock')
const TestimonialsBlock = lazyNamed(
  () => import('../content/blocks/testimonials-block/TestimonialsBlock'),
  'TestimonialsBlock',
)
const TwoFactorChallengeBlock = lazyNamed(
  () => import('../accounts/blocks/two-factor/TwoFactorChallengeBlock'),
  'TwoFactorChallengeBlock',
)
const TwoFactorSetupBlock = lazyNamed(
  () => import('../accounts/blocks/two-factor-setup/TwoFactorSetupBlock'),
  'TwoFactorSetupBlock',
)

const builtInClientPreviewMap: Record<string, LazyPreviewComponent> = {
  heroCarousel: HeroCarouselBlock,
  heroVideo: HeroVideoBlock,
  heroSplit: HeroSplitBlock,
  'hero-split': HeroSplitBlock,
  heroLeadCapture: HeroLeadCaptureBlock,
  'hero-lead-capture': HeroLeadCaptureBlock,
  pageHeader: PageHeaderBlock,
  'page-header': PageHeaderBlock,
  sectionNav: SectionNavBlock,
  'section-nav': SectionNavBlock,
  comparisonTable: ComparisonTableBlock,
  'comparison-table': ComparisonTableBlock,
  comparison: ComparisonTableBlock,
  featureSpotlight: FeatureSpotlightBlock,
  'feature-spotlight': FeatureSpotlightBlock,
  showcaseBento: ShowcaseBentoBlock,
  'showcase-bento': ShowcaseBentoBlock,
  imageText: ImageTextBlock,
  ctaBanner: CTABannerBlock,
  featureCardsGrid: FeatureCardsGridBlock,
  statsBlock: StatsBlock,
  'stats-block': StatsBlock,
  stats: StatsBlock,
  testimonialsBlock: TestimonialsBlock,
  'testimonials-block': TestimonialsBlock,
  testimonials: TestimonialsBlock,
  pricingTable: PricingTableBlock,
  'pricing-table': PricingTableBlock,
  pricing: PricingTableBlock,
  processSteps: ProcessStepsBlock,
  'process-steps': ProcessStepsBlock,
  steps: ProcessStepsBlock,
  teamBlock: TeamBlock,
  'team-block': TeamBlock,
  team: TeamBlock,
  contactBlock: ContactBlock,
  login: LoginBlock,
  register: RegisterBlock,
  account: AccountBlock,
  profile: ProfileBlock,
  'forgot-password': ForgotPasswordBlock,
  forgotPassword: ForgotPasswordBlock,
  'reset-password': ResetPasswordBlock,
  resetPassword: ResetPasswordBlock,
  'two-factor': TwoFactorChallengeBlock,
  twoFactor: TwoFactorChallengeBlock,
  twoFactorChallenge: TwoFactorChallengeBlock,
  'two-factor-challenge': TwoFactorChallengeBlock,
  'two-factor-setup': TwoFactorSetupBlock,
  twoFactorSetup: TwoFactorSetupBlock,
  'account-security': AccountSecurityBlock,
  accountSecurity: AccountSecurityBlock,
  checkout: CheckoutBlock,
  cart: CartBlock,
  postsList: PostsListBlock,
  productsList: ProductsListBlock,
  orderHistory: OrderHistoryBlock,
  'order-history': OrderHistoryBlock,
  orderDetail: OrderDetailBlock,
  'order-detail': OrderDetailBlock,
  favouriteProducts: FavouriteProductsBlock,
  'favourite-products': FavouriteProductsBlock,
  wishlist: FavouriteProductsBlock,
  servicesList: ServicesListBlock,
  searchResults: SearchResultsBlock,
  submitTestimonial: SubmitTestimonialBlock,
  'submit-testimonial': SubmitTestimonialBlock,
  orderConfirmation: OrderConfirmationBlock,
  'order-confirmation': OrderConfirmationBlock,
  bookingHistory: BookingHistoryBlock,
  'booking-history': BookingHistoryBlock,
  appointments: BookingHistoryBlock,
  bookingDetail: BookingDetailBlock,
  'booking-detail': BookingDetailBlock,
  adsenseBlock: AdsenseBlock,
  subscriptionBlock: SubscriptionBlock,
  formBlock: FormBlock,
  logoCards: LogoCardsBlock,
  richTextEditor: RichTextEditorBlock,
  'services-grid': ServicesGridBlockComponent,
  servicesGrid: ServicesGridBlockComponent,
  'booking-wizard': BookingWizardBlockComponent,
  bookingWizard: BookingWizardBlockComponent,
  'featured-service': FeaturedServiceBlockComponent,
  featuredService: FeaturedServiceBlockComponent,
  featuredProducts: FeaturedProductsBlock,
  productCategories: ProductCategoriesBlock,
  productPromoBanner: ProductPromoBannerBlock,
  singleProductHero: SingleProductHeroBlock,
  offline: OfflineBlock,
}

/**
 * Resolves a client-renderable component for live previewing a block slug.
 * Prefers host-app custom client components registered in `customBlockRegistry`,
 * falling back to lazy-loaded built-in client block components.
 */
export function resolveClientPreviewComponent(slug: string): PreviewComponent | undefined {
  if (!slug) return undefined
  const candidates = getSlugCandidates(slug)

  if (typeof window !== 'undefined') {
    for (const key of candidates) {
      if (customBlockRegistry[key]) return customBlockRegistry[key]
    }
  }

  for (const key of candidates) {
    if (builtInClientPreviewMap[key]) return builtInClientPreviewMap[key]
  }

  return undefined
}

/**
 * Returns true when `slug` has a client-side live preview renderer available.
 */
export function isClientPreviewableBlockType(slug: string): boolean {
  return Boolean(resolveClientPreviewComponent(slug))
}
