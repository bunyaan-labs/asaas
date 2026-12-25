import React, { Fragment } from 'react'
import {
  PageDocumentProvider,
  PageDocumentContext,
  usePageDocument,
} from './providers/PageDocument.client'

export { PageDocumentContext, usePageDocument, PageDocumentProvider }
import type { Page } from '@/payload-types'
import { BlockControls } from '@bunyaan/payload-frontend-editor/client'
import { BlockPreviewSlot } from './BlockPreviewSlot'
import { HeroCarouselBlock } from '@/content/blocks/hero-carousel/HeroCarouselBlock'
import { HeroVideoBlock } from '@/content/blocks/hero-video/HeroVideoBlock'
import { ImageTextBlock } from '@/content/blocks/image-text/ImageTextBlock'
import { CTABannerBlock } from '@/content/blocks/page/cta-banner/CTABannerBlock'
import { FAQBlock } from '@/content/blocks/page/faq/FAQBlock'
import { FeatureCardsGridBlock } from '@/content/blocks/page/feature-cards-grid/FeatureCardsGridBlock'
import { ContactBlock } from '@/content/blocks/contact-block/ContactBlock'
import { LoginBlock } from '../accounts/blocks/login/LoginBlock'
import { RegisterBlock } from '../accounts/blocks/register/RegisterBlock'
import { AdsenseBlock } from '@bunyaan/payload-marketing/client'
import { SubscriptionBlock } from '@/content/blocks/subscription/SubscriptionBlock'
import { FormBlock } from '@/form-builder/blocks/Component'
import { LogoCardsBlock } from '../content/blocks/logo-cards/LogoCardsBlock'
import { RichTextEditorBlock } from '../content/blocks/richtext-block/component'
import { MaintenanceBlock } from '@/content/blocks/maintenance/MaintenanceBlock'
import { ServicesGridBlockComponent } from '@/reservations/blocks/services-grid/component'
import { BookingWizardBlockComponent } from '@/reservations/blocks/booking-wizard/component'
import { FeaturedServiceBlockComponent } from '@/reservations/blocks/featured-service/component'
import { FeaturedProductsBlock } from '@/ecommerce/blocks/featured-products/FeaturedProductsBlock'
import { ProductCategoriesBlock } from '@/ecommerce/blocks/product-categories/ProductCategoriesBlock'
import { ProductPromoBannerBlock } from '@/ecommerce/blocks/product-promo-banner/ProductPromoBannerBlock'
import { SingleProductHeroBlock } from '@/ecommerce/blocks/single-product-hero/SingleProductHeroBlock'
import { AccountBlock } from '@/accounts/blocks/account/Component'
import { ProfileBlock } from '@/accounts/blocks/profile/Component'
import { ForgotPasswordBlock } from '@/accounts/blocks/forgot-password/Component'
import { ResetPasswordBlock } from '@/accounts/blocks/reset-password/Component'
import { TwoFactorChallengeBlock } from '@/accounts/blocks/two-factor/TwoFactorChallengeBlock'
import { TwoFactorSetupBlock } from '@/accounts/blocks/two-factor-setup/TwoFactorSetupBlock'
import { AccountSecurityBlock } from '@/accounts/blocks/account-security/AccountSecurityBlock'
import { CheckoutBlock } from '@/ecommerce/blocks/checkout/Component'
import { CartBlock } from '@/ecommerce/blocks/cart/Component'
import { PostsListBlock } from '@/content/blocks/posts-list/Component'
import { ProductsListBlock } from '@/ecommerce/blocks/products-list/Component'
import { OrderHistoryBlock } from '@/ecommerce/blocks/order-history/Component'
import { OrderDetailBlock } from '@/ecommerce/blocks/order-detail/Component'
import { FavouriteProductsBlock } from '@/ecommerce/blocks/favourite-products/Component'
import { BookingHistoryBlock } from '@/reservations/blocks/booking-history/Component'
import { BookingDetailBlock } from '@/reservations/blocks/booking-detail/Component'
import { ServicesListBlock } from '@/reservations/blocks/services-list/Component'
import { SearchResultsBlock } from '@/search/blocks/search-results/Component'
import { SubmitTestimonialBlock } from '@/testimonials/blocks/submit-testimonial/Component'
import { OrderConfirmationBlock } from '@/ecommerce/blocks/order-confirmation/Component'
import { HeroSplitBlock } from '@/content/blocks/hero-split/HeroSplitBlock'
import { StatsBlock } from '@/content/blocks/stats-block/StatsBlock'
import { TestimonialsBlock } from '@/content/blocks/testimonials-block/TestimonialsBlock'
import { PricingTableBlock } from '@/content/blocks/pricing-table/PricingTableBlock'
import { ProcessStepsBlock } from '@/content/blocks/process-steps/ProcessStepsBlock'
import { TeamBlock } from '@/content/blocks/team-block/TeamBlock'
import { HeroLeadCaptureBlock } from '@/content/blocks/hero-lead-capture/HeroLeadCaptureBlock'
import { PageHeaderBlock } from '@/content/blocks/page-header/PageHeaderBlock'
import { SectionNavBlock } from '@/content/blocks/section-nav/SectionNavBlock'
import { ComparisonTableBlock } from '@/content/blocks/comparison-table/ComparisonTableBlock'
import { FeatureSpotlightBlock } from '@/content/blocks/feature-spotlight/FeatureSpotlightBlock'
import { ShowcaseBentoBlock } from '@/content/blocks/showcase-bento/ShowcaseBentoBlock'
import { FeaturedPostBlock } from '@/content/blocks/featured-post/FeaturedPostBlock'
import { SinglePostBlock } from '@/content/blocks/single-post/Component'
import { SingleProductBlock } from '@/ecommerce/blocks/single-product/Component'
import { SingleServiceBlock } from '@/reservations/blocks/single-service/Component'
import { NotFoundBlock } from '@/essentials/blocks/not-found/Component'
import { OfflineBlock } from '@/essentials/blocks/offline/Component'
import { PublicProfileBlock } from '@/accounts/blocks/public-profile/Component'
import { UserDashboardBlock } from '@/accounts/blocks/user-dashboard/Component'
import { OrderListBlock } from '@/accounts/blocks/order-list/Component'
import { AddressListBlock } from '@/accounts/blocks/address-list/Component'
import { NotificationsListBlock } from '@/accounts/blocks/notifications-list/Component'
import { BookingsListBlock } from '@/accounts/blocks/bookings-list/Component'
import { FavouritesListBlock } from '@/accounts/blocks/favourites-list/Component'
import { ReviewsListBlock } from '@/accounts/blocks/reviews-list/Component'
import { GiftCardsListBlock } from '@/accounts/blocks/gift-cards-list/Component'
import { NewsletterUnsubscribeBlock } from '@/content/blocks/newsletter-unsubscribe/Component'
import { TaxBreakdownBlock } from '@/tax/blocks/tax-breakdown/Component'

import {
  findBlockComponent,
  registerBlockComponent,
  registerBlockComponents,
} from '@/export/blocksRegistry'
import { getComponentOverride } from '../core/extensibility'

export { registerBlockComponent, registerBlockComponents }

export const defaultBlockComponents: Record<string, React.ComponentType<any>> = {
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
  featuredPost: FeaturedPostBlock,
  'featured-post': FeaturedPostBlock,
  imageText: ImageTextBlock,
  ctaBanner: CTABannerBlock,
  faq: FAQBlock,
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
  maintenance: MaintenanceBlock,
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
  singleProduct: SingleProductBlock,
  'single-product': SingleProductBlock,
  product: SingleProductBlock,
  singleService: SingleServiceBlock,
  'single-service': SingleServiceBlock,
  service: SingleServiceBlock,
  singlePost: SinglePostBlock,
  'single-post': SinglePostBlock,
  post: SinglePostBlock,
  notFound: NotFoundBlock,
  'not-found': NotFoundBlock,
  offline: OfflineBlock,
  publicProfile: PublicProfileBlock,
  'public-profile': PublicProfileBlock,
  userDashboard: UserDashboardBlock,
  'user-dashboard': UserDashboardBlock,
  orderList: OrderListBlock,
  'order-list': OrderListBlock,
  addressList: AddressListBlock,
  'address-list': AddressListBlock,
  notificationsList: NotificationsListBlock,
  'notifications-list': NotificationsListBlock,
  bookingsList: BookingsListBlock,
  'bookings-list': BookingsListBlock,
  favouritesList: FavouritesListBlock,
  'favourites-list': FavouritesListBlock,
  reviewsList: ReviewsListBlock,
  'reviews-list': ReviewsListBlock,
  giftCardsList: GiftCardsListBlock,
  'gift-cards-list': GiftCardsListBlock,
  newsletterUnsubscribe: NewsletterUnsubscribeBlock,
  'newsletter-unsubscribe': NewsletterUnsubscribeBlock,
  taxBreakdown: TaxBreakdownBlock,
  'tax-breakdown': TaxBreakdownBlock,
}

const blockComponents = defaultBlockComponents

function sanitizeObjectId(obj: any): string {
  try {
    if (typeof obj.toHexString === 'function') {
      const hex = obj.toHexString()
      if (typeof hex === 'string') return hex
    }
  } catch {}

  try {
    if (typeof obj.toString === 'function') {
      const str = obj.toString()
      if (typeof str === 'string' && str !== '[object Object]') return str
    }
  } catch {}

  try {
    if (typeof obj.id === 'string') return obj.id
    if (typeof obj._id === 'string') return obj._id

    if (obj.id && typeof obj.id.toString === 'function') {
      const idStr = obj.id.toString('hex')
      if (typeof idStr === 'string') return idStr
    }

    if (obj.id != null && typeof obj.id !== 'object') {
      return '' + obj.id
    }
    if (obj._id != null && typeof obj._id !== 'object') {
      return '' + obj._id
    }
  } catch {}

  return ''
}

function sanitizeObject(obj: any): any {
  if (obj === null || obj === undefined) return obj
  if (typeof obj !== 'object') return obj

  const isObjectId =
    obj._bsontype === 'ObjectID' ||
    (obj.constructor && obj.constructor.name === 'ObjectId') ||
    typeof obj.toHexString === 'function'

  if (isObjectId) {
    return sanitizeObjectId(obj)
  }

  if (typeof obj.toJSON === 'function') {
    try {
      return sanitizeObject(obj.toJSON())
    } catch {
      // Fall through to key-by-key traversal if toJSON() throws (e.g. BSONError)
    }
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject)
  }

  const result: any = {}
  for (const key of Object.keys(obj)) {
    result[key] = sanitizeObject(obj[key])
  }
  return result
}

export interface RenderBlocksProps {
  blocks: NonNullable<Page['layout']>
  pageId: string
  /**
   * Current active locale (e.g. 'en', 'ar')
   */
  locale?: string
  /**
   * Document from the source collection passed to all blocks on dynamic pages.
   */
  document?: any
  /**
   * Whether the current render is running in Next.js Draft / Live Preview mode.
   */
  draft?: boolean
  /**
   * Additional or overriding React components for rendering custom blocks.
   * Maps block slug (e.g. `'myTestimonial'`) to its React component.
   */
  components?: Record<string, React.ComponentType<any>>
  /**
   * Custom fallback component when an unregistered block is encountered.
   */
  fallback?: React.ComponentType<{ block: any; index: number; pageId: string }>
  /**
   * Resolved URL search parameters forwarded to server blocks (e.g. newsletterUnsubscribe).
   */
  searchParams?: Record<string, string | string[] | undefined>
  /**
   * Enable block reordering controls in frontend edit mode.
   * @default true
   */
  enableBlockControls?: boolean
}

export const RenderBlocks: React.FC<RenderBlocksProps> = (props) => {
  const {
    blocks,
    pageId,
    locale,
    document,
    draft,
    components,
    fallback: Fallback,
    searchParams,
    enableBlockControls = true,
  } = props

  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    return (
      <PageDocumentProvider document={document}>
        {blocks.map((block, index) => {
          const { blockType } = block

          if (!blockType) return null

          const Override = getComponentOverride(blockType)
          const Block =
            Override ?? findBlockComponent(blockType, components, defaultBlockComponents)

          if (Block) {
            const sanitizedBlock = sanitizeObject(block)
            const blockIdRaw = (block as { id?: string }).id
            // Generate a stable ID if missing (for blocks that don't have IDs)
            const blockId = blockIdRaw || `generated-${index}-${blockType}-${Date.now()}`

            // Debug logging to understand why BlockControls might not be wrapping
            if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
              console.log('[RenderBlocks] Block processing:', {
                blockType,
                blockId,
                blockIdRaw,
                pageId,
                enableBlockControls,
                willWrap: enableBlockControls && pageId && blockId,
              })
            }

            const canUseBlockControls = Boolean(enableBlockControls && pageId && blockId)
            const blockProps = {
              ...(sanitizedBlock as any),
              ...(sanitizedBlock?.draft === undefined && draft !== undefined ? { draft } : {}),
              pageId,
              locale,
              ...(searchParams !== undefined ? { searchParams } : {}),
              disableInnerContainer: true,
            }

            const renderedBlock = <Block {...blockProps} document={document} />

            const blockSection = (
              <section
                key={index}
                id={`block-${index}`}
                aria-label={blockType}
                className="w-full"
                data-debug-block="true"
                data-block-index={index}
                data-block-id={blockId}
              >
                {canUseBlockControls ? (
                  <BlockPreviewSlot blockId={blockId} blockType={blockType} baseProps={blockProps}>
                    {renderedBlock}
                  </BlockPreviewSlot>
                ) : (
                  renderedBlock
                )}
              </section>
            )

            // Wrap with BlockControls when enabled and block.id is available
            if (canUseBlockControls) {
              return (
                <BlockControls
                  key={index}
                  pageId={pageId}
                  blockId={blockId}
                  blockIndex={index}
                  totalBlocks={blocks.length}
                  locale={locale}
                >
                  {blockSection}
                </BlockControls>
              )
            }

            return blockSection
          }

          if (Fallback) {
            return <Fallback key={index} block={block} index={index} pageId={pageId} />
          }

          if (process.env.NODE_ENV === 'development') {
            return (
              <section
                key={index}
                id={`block-${index}`}
                aria-label={blockType}
                className="container my-4"
              >
                <div className="rounded-md border border-dashed border-amber-500/60 bg-amber-50 dark:bg-amber-950/20 p-4 text-xs font-mono text-amber-800 dark:text-amber-200">
                  <p className="font-semibold mb-1">
                    Unregistered Block Component: &ldquo;{blockType}&rdquo;
                  </p>
                  <p>
                    Register it globally with{' '}
                    <code>registerBlockComponent(&apos;{blockType}&apos;, Component)</code> or pass
                    it to{' '}
                    <code>
                      &lt;RenderBlocks components=&#123;&#123; {blockType}: Component &#125;&#125;
                      /&gt;
                    </code>
                    .
                  </p>
                </div>
              </section>
            )
          }

          return null
        })}
      </PageDocumentProvider>
    )
  }

  return null
}
