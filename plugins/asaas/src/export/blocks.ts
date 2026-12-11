/**
 * Asaas Page Builder Blocks Subsystem
 *
 * Exported via @bunyaan/asaas/blocks
 */

// ── Block Schemas (Configs) ─────────────────────────────────────────────────
export { HeroCarousel } from '@/content/blocks/hero-carousel/config'
export { HeroVideo } from '@/content/blocks/hero-video/config'
export { ImageText } from '@/content/blocks/image-text/config'
export { CTABanner } from '@/content/blocks/page/cta-banner/config'
export { FAQ } from '@/content/blocks/page/faq/config'
export { FeatureCardsGrid } from '@/content/blocks/page/feature-cards-grid/config'
export { ContactBlock as ContactBlockConfig } from '@/content/blocks/contact-block/config'
export { Login as LoginBlockConfig } from '@/accounts/blocks/login/config'
export { Register as RegisterBlockConfig } from '@/accounts/blocks/register/config'
export { Account as AccountBlockConfig } from '@/accounts/blocks/account/config'
export { UserDashboard as UserDashboardBlockConfig } from '@/accounts/blocks/user-dashboard/config'
export { OrderList as OrderListBlockConfig } from '@/accounts/blocks/order-list/config'
export { AddressList as AddressListBlockConfig } from '@/accounts/blocks/address-list/config'
export { NotificationsList as NotificationsListBlockConfig } from '@/accounts/blocks/notifications-list/config'
export { BookingsList as BookingsListBlockConfig } from '@/accounts/blocks/bookings-list/config'
export { FavouritesList as FavouritesListBlockConfig } from '@/accounts/blocks/favourites-list/config'
export { ReviewsList as ReviewsListBlockConfig } from '@/accounts/blocks/reviews-list/config'
export { NewsletterUnsubscribe as NewsletterUnsubscribeBlockConfig } from '@/content/blocks/newsletter-unsubscribe/config'
export { Profile as ProfileBlockConfig } from '@/accounts/blocks/profile/config'
export { ForgotPassword as ForgotPasswordBlockConfig } from '@/accounts/blocks/forgot-password/config'
export { ResetPassword as ResetPasswordBlockConfig } from '@/accounts/blocks/reset-password/config'
export { TwoFactor as TwoFactorBlockConfig } from '@/accounts/blocks/two-factor/config'
export { TwoFactorSetup as TwoFactorSetupBlockConfig } from '@/accounts/blocks/two-factor-setup/config'
export { AccountSecurity as AccountSecurityBlockConfig } from '@/accounts/blocks/account-security/config'
export { Checkout as CheckoutBlockConfig } from '@/ecommerce/blocks/checkout/config'
export { Cart as CartBlockConfig } from '@/ecommerce/blocks/cart/config'
export { LogoCards } from '@/content/blocks/logo-cards/config'
export { RichTextEditor } from '@/content/blocks/richtext-block/config'
export { Maintenance } from '@/content/blocks/maintenance/config'
export { ServicesGridBlock } from '@/reservations/blocks/services-grid/config'
export { BookingWizardBlock } from '@/reservations/blocks/booking-wizard/config'
export { FeaturedServiceBlock } from '@/reservations/blocks/featured-service/config'
export { FeaturedProductsBlock } from '@/ecommerce/blocks/featured-products/config'
export { ProductCategoriesBlock } from '@/ecommerce/blocks/product-categories/config'
export { ProductPromoBannerBlock } from '@/ecommerce/blocks/product-promo-banner/config'
export { SingleProductHeroBlock } from '@/ecommerce/blocks/single-product-hero/config'
export { SingleProduct, SingleProductBlockConfig } from '@/ecommerce/blocks/single-product/config'
export {
  SingleService,
  SingleServiceBlockConfig,
} from '@/reservations/blocks/single-service/config'
export { SinglePost, SinglePostBlockConfig } from '@/content/blocks/single-post/config'
export { PostsList as PostsListBlockConfig } from '@/content/blocks/posts-list/config'
export { ProductsList as ProductsListBlockConfig } from '@/ecommerce/blocks/products-list/config'
export { OrderHistory as OrderHistoryBlockConfig } from '@/ecommerce/blocks/order-history/config'
export { OrderDetail as OrderDetailBlockConfig } from '@/ecommerce/blocks/order-detail/config'
export { FavouriteProducts as FavouriteProductsBlockConfig } from '@/ecommerce/blocks/favourite-products/config'
export { BookingHistoryBlockConfig } from '@/reservations/blocks/booking-history/config'
export { BookingDetailBlockConfig } from '@/reservations/blocks/booking-detail/config'
export { ServicesList as ServicesListBlockConfig } from '@/reservations/blocks/services-list/config'
export { SearchResults as SearchResultsBlockConfig } from '@/search/blocks/search-results/config'
export { SubmitTestimonialBlock as SubmitTestimonialBlockConfig } from '@/testimonials/blocks/submit-testimonial/config'
export { BookingWizardPage as BookingWizardPageBlockConfig } from '@/reservations/blocks/booking-wizard-page/config'
export { OrderConfirmation as OrderConfirmationBlockConfig } from '@/ecommerce/blocks/order-confirmation/config'
export { HeroSplit } from '@/content/blocks/hero-split/config'
export { StatsBlock as StatsBlockConfig } from '@/content/blocks/stats-block/config'
export { TestimonialsBlock as TestimonialsBlockConfig } from '@/content/blocks/testimonials-block/config'
export { PricingTable as PricingTableBlockConfig } from '@/content/blocks/pricing-table/config'
export { ProcessSteps as ProcessStepsBlockConfig } from '@/content/blocks/process-steps/config'
export { TeamBlock as TeamBlockConfig } from '@/content/blocks/team-block/config'
export { HeroLeadCapture as HeroLeadCaptureBlockConfig } from '@/content/blocks/hero-lead-capture/config'
export { PageHeader as PageHeaderBlockConfig } from '@/content/blocks/page-header/config'
export { SectionNav as SectionNavBlockConfig } from '@/content/blocks/section-nav/config'
export { ComparisonTable as ComparisonTableBlockConfig } from '@/content/blocks/comparison-table/config'
export { NotFound as NotFoundBlockConfig } from '@/essentials/blocks/not-found/config'
export { Offline as OfflineBlockConfig } from '@/essentials/blocks/offline/config'
export { PublicProfile as PublicProfileBlockConfig } from '@/accounts/blocks/public-profile/config'

// Tax & VAT Blocks
export { TaxBreakdownBlock as TaxBreakdownBlockConfig } from '@/tax/blocks/tax-breakdown/config'

// Default aggregated page blocks array
export { pageBlocks } from '@/payload-config/pageBlocks'

// ── Block Rendering Components ──────────────────────────────────────────────
export { HeroCarouselBlock } from '@/content/blocks/hero-carousel/HeroCarouselBlock'
export { HeroVideoBlock } from '@/content/blocks/hero-video/HeroVideoBlock'
export { HeroSplitBlock } from '@/content/blocks/hero-split/HeroSplitBlock'
export { HeroLeadCaptureBlock } from '@/content/blocks/hero-lead-capture/HeroLeadCaptureBlock'
export { ImageTextBlock } from '@/content/blocks/image-text/ImageTextBlock'
export { CTABannerBlock } from '@/content/blocks/page/cta-banner/CTABannerBlock'
export { FAQBlock } from '@/content/blocks/page/faq/FAQBlock'
export { FeatureCardsGridBlock } from '@/content/blocks/page/feature-cards-grid/FeatureCardsGridBlock'
export { StatsBlock } from '@/content/blocks/stats-block/StatsBlock'
export { TestimonialsBlock } from '@/content/blocks/testimonials-block/TestimonialsBlock'
export { PricingTableBlock } from '@/content/blocks/pricing-table/PricingTableBlock'
export { ProcessStepsBlock } from '@/content/blocks/process-steps/ProcessStepsBlock'
export { TeamBlock } from '@/content/blocks/team-block/TeamBlock'
export { PageHeaderBlock } from '@/content/blocks/page-header/PageHeaderBlock'
export { SectionNavBlock } from '@/content/blocks/section-nav/SectionNavBlock'
export { ComparisonTableBlock } from '@/content/blocks/comparison-table/ComparisonTableBlock'
export { FeatureSpotlightBlock } from '@/content/blocks/feature-spotlight/FeatureSpotlightBlock'
export { ShowcaseBentoBlock } from '@/content/blocks/showcase-bento/ShowcaseBentoBlock'
export { FeaturedPostBlock } from '@/content/blocks/featured-post/FeaturedPostBlock'
export { FeaturedPostBlockClient } from '@/content/blocks/featured-post/FeaturedPostBlockClient'
export { FeatureSpotlight } from '@/content/blocks/feature-spotlight/config'
export { ShowcaseBento } from '@/content/blocks/showcase-bento/config'
export { FeaturedPost } from '@/content/blocks/featured-post/config'
export { ContactBlock } from '@/content/blocks/contact-block/ContactBlock'
export { LoginBlock } from '@/accounts/blocks/login/LoginBlock'
export { RegisterBlock } from '@/accounts/blocks/register/RegisterBlock'
export { AccountBlock } from '@/accounts/blocks/account/Component'
export {
  UserDashboardBlock,
  type UserDashboardBlockProps,
} from '@/accounts/blocks/user-dashboard/Component'
export { OrderListBlock, type OrderListBlockProps } from '@/accounts/blocks/order-list/Component'
export {
  AddressListBlock,
  type AddressListBlockProps,
} from '@/accounts/blocks/address-list/Component'
export {
  NotificationsListBlock,
  type NotificationsListBlockProps,
} from '@/accounts/blocks/notifications-list/Component'
export {
  BookingsListBlock,
  type BookingsListBlockProps,
} from '@/accounts/blocks/bookings-list/Component'
export {
  FavouritesListBlock,
  type FavouritesListBlockProps,
} from '@/accounts/blocks/favourites-list/Component'
export {
  ReviewsListBlock,
  type ReviewsListBlockProps,
} from '@/accounts/blocks/reviews-list/Component'
export {
  NewsletterUnsubscribeBlock,
  type NewsletterUnsubscribeBlockProps,
} from '@/content/blocks/newsletter-unsubscribe/Component'
export { ProfileBlock } from '@/accounts/blocks/profile/Component'
export { ForgotPasswordBlock } from '@/accounts/blocks/forgot-password/Component'
export { ResetPasswordBlock } from '@/accounts/blocks/reset-password/Component'
export {
  TwoFactorChallengeBlock,
  type TwoFactorChallengeBlockProps,
} from '@/accounts/blocks/two-factor/TwoFactorChallengeBlock'
export {
  TwoFactorSetupBlock,
  type TwoFactorSetupBlockProps,
} from '@/accounts/blocks/two-factor-setup/TwoFactorSetupBlock'
export {
  AccountSecurityBlock,
  type AccountSecurityBlockProps,
} from '@/accounts/blocks/account-security/AccountSecurityBlock'
export { CheckoutBlock } from '@/ecommerce/blocks/checkout/Component'
export { CartBlock } from '@/ecommerce/blocks/cart/Component'
export { PostsListBlock } from '@/content/blocks/posts-list/Component'
export { ProductsListBlock } from '@/ecommerce/blocks/products-list/Component'
export { OrderHistoryBlock } from '@/ecommerce/blocks/order-history/Component'
export { OrderDetailBlock } from '@/ecommerce/blocks/order-detail/Component'
export { FavouriteProductsBlock } from '@/ecommerce/blocks/favourite-products/Component'
export { BookingHistoryBlock } from '@/reservations/blocks/booking-history/Component'
export { BookingDetailBlock } from '@/reservations/blocks/booking-detail/Component'
export { ServicesListBlock } from '@/reservations/blocks/services-list/Component'
export {
  SearchResultsBlock,
  SearchResultsView,
  SearchResultCard,
  type SearchResultsViewProps,
  type SearchResultCardProps,
} from '@/search/blocks/search-results/Component'
export { BookingWizardPageBlock } from '@/reservations/blocks/booking-wizard-page/Component'
export { OrderConfirmationBlock } from '@/ecommerce/blocks/order-confirmation/Component'
export { SubmitTestimonialBlock } from '@/testimonials/blocks/submit-testimonial/Component'
export {
  SubmitTestimonialView,
  type SubmitTestimonialViewProps,
} from '@/testimonials/components/SubmitTestimonialView'
export {
  TestimonialForm,
  type TestimonialFormProps,
} from '@/testimonials/components/TestimonialForm'
export { LogoCardsBlock } from '@/content/blocks/logo-cards/LogoCardsBlock'
export { RichTextEditorBlock } from '@/content/blocks/richtext-block/component'
export { RichTextRenderer } from '@/content/blocks/richtext/RichTextRenderer'
export { MaintenanceBlock } from '@/content/blocks/maintenance/MaintenanceBlock'
export {
  SingleProductBlock,
  type SingleProductBlockProps,
} from '@/ecommerce/blocks/single-product/Component'
export {
  SingleServiceBlock,
  type SingleServiceBlockProps,
} from '@/reservations/blocks/single-service/Component'
export { SinglePostBlock, type SinglePostBlockProps } from '@/content/blocks/single-post/Component'
export {
  NotFoundBlock,
  type NotFoundBlockComponentProps,
} from '@/essentials/blocks/not-found/Component'
export {
  OfflineBlock,
  type OfflineBlockComponentProps,
} from '@/essentials/blocks/offline/Component'
export {
  PublicProfileBlock,
  type PublicProfileBlockComponentProps,
} from '@/accounts/blocks/public-profile/Component'

// ── Block Rendering Engine & Registry ───────────────────────────────────────
export {
  RenderBlocks,
  defaultBlockComponents,
  type RenderBlocksProps,
} from '@/essentials/RenderBlocks'

export {
  DEFAULT_BLOCK_GROUPS,
  BLOCK_SLUG_ALIASES,
  getSlugCandidates,
  createBlock,
  groupBlocks,
  resolvePageBlocks,
  registerBlockComponent,
  registerBlockComponents,
  findBlockComponent,
  customBlockRegistry,
  type BlockConfigOptions,
  type CreateBlockOptions,
  type ResolvePageBlocksOptions,
  type BlockGroup,
  type BlockOverride,
  type AsaasComponentOverrides,
} from './blocksRegistry'

// ── Currency & Pricing for Custom Blocks ────────────────────────────────────
export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from '@/essentials/providers/Currency.provider'
export { Price, type PriceProps } from '../ui/components/Price/Price'
