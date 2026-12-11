import type { Block } from 'payload'
import { HeroCarousel } from '@/content/blocks/hero-carousel/config'
import { HeroVideo } from '@/content/blocks/hero-video/config'
import { ImageText } from '@/content/blocks/image-text/config'
import { CTABanner } from '@/content/blocks/page/cta-banner/config'
import { FAQ } from '@/content/blocks/page/faq/config'
import { FeatureCardsGrid } from '@/content/blocks/page/feature-cards-grid/config'
import { ContactBlock } from '@/content/blocks/contact-block/config'
import {
  SubscriptionBlockConfig as SubscriptionBlock,
  AdsenseBlockConfig as AdsenseBlock,
} from '@bunyaan/payload-marketing'
import { LogoCards } from '@/content/blocks/logo-cards/config'
import { RichTextEditor } from '@/content/blocks/richtext-block/config'
import { Login } from '@/accounts/blocks/login/config'
import { Register } from '@/accounts/blocks/register/config'
import { FormBlock } from '@/form-builder/blocks/config'
import { Maintenance } from '@/content/blocks/maintenance/config'
import { ServicesGridBlock } from '@/reservations/blocks/services-grid/config'
import { BookingWizardBlock } from '@/reservations/blocks/booking-wizard/config'
import { FeaturedServiceBlock } from '@/reservations/blocks/featured-service/config'
import { FeaturedProductsBlock } from '@/ecommerce/blocks/featured-products/config'
import { ProductCategoriesBlock } from '@/ecommerce/blocks/product-categories/config'
import { ProductPromoBannerBlock } from '@/ecommerce/blocks/product-promo-banner/config'
import { SingleProductHeroBlock } from '@/ecommerce/blocks/single-product-hero/config'
import { Account } from '@/accounts/blocks/account/config'
import { UserDashboard as UserDashboardBlockConf } from '@/accounts/blocks/user-dashboard/config'
import { OrderList as OrderListBlockConf } from '@/accounts/blocks/order-list/config'
import { AddressList as AddressListBlockConf } from '@/accounts/blocks/address-list/config'
import { NotificationsList as NotificationsListBlockConf } from '@/accounts/blocks/notifications-list/config'
import { BookingsList as BookingsListBlockConf } from '@/accounts/blocks/bookings-list/config'
import { FavouritesList as FavouritesListBlockConf } from '@/accounts/blocks/favourites-list/config'
import { ReviewsList as ReviewsListBlockConf } from '@/accounts/blocks/reviews-list/config'
import { Profile } from '@/accounts/blocks/profile/config'
import { ForgotPassword } from '@/accounts/blocks/forgot-password/config'
import { ResetPassword } from '@/accounts/blocks/reset-password/config'
import { TwoFactor } from '@/accounts/blocks/two-factor/config'
import { TwoFactorSetup } from '@/accounts/blocks/two-factor-setup/config'
import { AccountSecurity } from '@/accounts/blocks/account-security/config'
import { Checkout } from '@/ecommerce/blocks/checkout/config'
import { Cart } from '@/ecommerce/blocks/cart/config'
import { PostsList } from '@/content/blocks/posts-list/config'
import { ProductsList } from '@/ecommerce/blocks/products-list/config'
import { OrderHistory } from '@/ecommerce/blocks/order-history/config'
import { OrderDetail } from '@/ecommerce/blocks/order-detail/config'
import { FavouriteProducts } from '@/ecommerce/blocks/favourite-products/config'
import { BookingHistoryBlockConfig as BookingHistory } from '@/reservations/blocks/booking-history/config'
import { BookingDetailBlockConfig as BookingDetail } from '@/reservations/blocks/booking-detail/config'
import { ServicesList } from '@/reservations/blocks/services-list/config'
import { SearchResults } from '@/search/blocks/search-results/config'
import { SubmitTestimonialBlock } from '@/testimonials/blocks/submit-testimonial/config'
import { BookingWizardPage } from '@/reservations/blocks/booking-wizard-page/config'
import { OrderConfirmation } from '@/ecommerce/blocks/order-confirmation/config'

import { HeroSplit } from '@/content/blocks/hero-split/config'
import { StatsBlock } from '@/content/blocks/stats-block/config'
import { TestimonialsBlock } from '@/content/blocks/testimonials-block/config'
import { PricingTable } from '@/content/blocks/pricing-table/config'
import { ProcessSteps } from '@/content/blocks/process-steps/config'
import { TeamBlock } from '@/content/blocks/team-block/config'
import { HeroLeadCapture } from '@/content/blocks/hero-lead-capture/config'
import { PageHeader } from '@/content/blocks/page-header/config'
import { SectionNav } from '@/content/blocks/section-nav/config'
import { ComparisonTable } from '@/content/blocks/comparison-table/config'
import { FeatureSpotlight } from '@/content/blocks/feature-spotlight/config'
import { ShowcaseBento } from '@/content/blocks/showcase-bento/config'
import { FeaturedPost } from '@/content/blocks/featured-post/config'
import { SinglePost } from '@/content/blocks/single-post/config'
import { SingleProduct } from '@/ecommerce/blocks/single-product/config'
import { SingleService } from '@/reservations/blocks/single-service/config'
import { NotFound } from '@/essentials/blocks/not-found/config'
import { Offline } from '@/essentials/blocks/offline/config'
import { PublicProfile } from '@/accounts/blocks/public-profile/config'
import { TaxBreakdownBlock } from '@/tax/blocks/tax-breakdown/config'
import { NewsletterUnsubscribe } from '@/content/blocks/newsletter-unsubscribe/config'

import { groupBlocks } from '@/export/blocksRegistry'

const rawPageBlocks: Block[] = [
  SinglePost,
  SingleProduct,
  SingleService,
  FeatureSpotlight,
  ShowcaseBento,
  FeaturedPost,
  HeroCarousel,
  HeroVideo,
  HeroSplit,
  HeroLeadCapture,
  PageHeader,
  SectionNav,
  ImageText,
  CTABanner,
  FAQ,
  FeatureCardsGrid,
  StatsBlock,
  TestimonialsBlock,
  PricingTable,
  ComparisonTable,
  ProcessSteps,
  TeamBlock,
  ContactBlock,
  Login,
  Register,
  Account,
  UserDashboardBlockConf,
  OrderListBlockConf,
  AddressListBlockConf,
  NotificationsListBlockConf,
  BookingsListBlockConf,
  FavouritesListBlockConf,
  ReviewsListBlockConf,
  Profile,
  ForgotPassword,
  ResetPassword,
  TwoFactor,
  TwoFactorSetup,
  AccountSecurity,
  Checkout,
  Cart,
  PostsList,
  ProductsList,
  OrderHistory,
  OrderDetail,
  FavouriteProducts,
  BookingHistory,
  BookingDetail,
  ServicesList,
  SearchResults,
  SubmitTestimonialBlock,
  BookingWizardPage,
  OrderConfirmation,
  AdsenseBlock,
  SubscriptionBlock,
  FormBlock,
  LogoCards,
  RichTextEditor,
  Maintenance,
  ServicesGridBlock,
  BookingWizardBlock,
  FeaturedServiceBlock,
  FeaturedProductsBlock,
  ProductCategoriesBlock,
  ProductPromoBannerBlock,
  SingleProductHeroBlock,
  NotFound,
  Offline,
  PublicProfile,
  TaxBreakdownBlock,
  NewsletterUnsubscribe,
]

export const pageBlocks: Block[] = groupBlocks(rawPageBlocks)
