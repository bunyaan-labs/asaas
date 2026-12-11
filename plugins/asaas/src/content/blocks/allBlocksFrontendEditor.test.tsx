import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockFrontendEditState = {
  canEdit: true,
  editModeActive: true,
  get isEditModeActive() {
    return this.editModeActive
  },
  locale: 'en',
}

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className, style }: any) => (
    <img src={src || ''} alt={alt || ''} className={className} style={style} />
  ),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => mockFrontendEditState,
  EditableText: ({ value, placeholder, pageId, blockId, field, locale, as }: any) => {
    const Tag = as || 'span'
    return (
      <Tag
        data-editable-text-field={field}
        data-page-id={pageId || ''}
        data-block-id={blockId || ''}
        data-locale={locale || ''}
        data-placeholder={placeholder || ''}
      >
        {value || placeholder || ''}
        {mockFrontendEditState.canEdit && mockFrontendEditState.editModeActive && (
          <button type="button" data-edit-trigger={field} aria-label={`Edit ${field}`} />
        )}
      </Tag>
    )
  },
  EditableImage: ({ pageId, blockId, field, fitField, locale, collection, alt }: any) => (
    <div
      data-editable-image-field={field}
      data-editable-fit-field={fitField || ''}
      data-page-id={pageId || ''}
      data-block-id={blockId || ''}
      data-locale={locale || ''}
      data-collection={collection || ''}
      data-alt={alt || ''}
    />
  ),
  EditableBackground: ({ children, editable, className, dir }: any) => (
    <section
      className={className}
      dir={dir}
      data-editable-bg-field={editable?.field || ''}
      data-editable-bg-variant-field={editable?.variantField || ''}
      data-locale={editable?.locale || ''}
    >
      {children}
    </section>
  ),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'ar',
    dir: 'rtl',
    t: (key: string) => key,
  }),
}))

vi.mock('@/theme/providers/Theme.provider', () => ({
  useTheme: () => ({
    isDark: false,
    themeMode: 'light',
    buttons: {
      primary: { backgroundColor: '#111111', color: '#ffffff' },
      secondary: { backgroundColor: '#eeeeee', color: '#111111' },
    },
    palette: { accent: '#0066cc' },
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: {
      postsSlug: 'posts',
      productsSlug: 'products',
      servicesSlug: 'services',
    },
  }),
  useOptionalAppSettings: () => ({
    postsSlug: 'posts',
    productsSlug: 'products',
    servicesSlug: 'services',
  }),
}))

vi.mock('@/essentials/providers/Currency.provider', () => ({
  useCurrency: () => ({
    currency: 'USD',
    resolvePrice: (doc: any) => ({ amount: doc?.priceInUSD ?? 1000, currency: 'USD' }),
  }),
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({
    startCheckout: vi.fn(),
    addToCart: vi.fn(),
  }),
}))

vi.mock('@/reservations/actions/getPublicSlots.action', () => ({
  getPublicSlotsAction: vi.fn(async () => ({ success: true, slots: [] })),
}))

vi.mock('@/reservations/actions/finalizeBooking.action', () => ({
  finalizeBookingAction: vi.fn(async () => ({ success: true, reservationId: 'res_1' })),
}))

vi.mock('@/reservations/actions/getServicesList.action', () => ({
  getServicesListAction: vi.fn(async () => ({ docs: [], totalDocs: 0, totalPages: 1 })),
}))

vi.mock('@/ecommerce/components/products/ProductsCollection.client', () => ({
  default: () => <div data-products-collection="true" />,
}))

vi.mock('@/reservations/components/ServicesCollection.client', () => ({
  ServicesCollectionClient: () => <div data-services-collection="true" />,
}))

vi.mock('@/ecommerce/blocks/order-confirmation/OrderConfirmationClient', () => ({
  OrderConfirmationClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-confirmation-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/ecommerce/blocks/order-detail/OrderDetail.client', () => ({
  OrderDetailClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-order-detail-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/ecommerce/blocks/order-history/OrderHistory.client', () => ({
  OrderHistoryClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-order-history-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/ecommerce/blocks/favourite-products/FavouriteProducts.client', () => ({
  FavouriteProductsClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-favourite-products-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/reservations/blocks/booking-detail/BookingDetail.client', () => ({
  BookingDetailClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-booking-detail-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/reservations/blocks/booking-history/BookingHistory.client', () => ({
  BookingHistoryClient: ({ bannerNode, titleNode, subtitleNode }: any) => (
    <div data-booking-history-client="true" data-has-banner={bannerNode ? 'true' : 'false'}>
      {bannerNode}
      {titleNode}
      {subtitleNode}
    </div>
  ),
}))

vi.mock('@/core', async () => {
  const { resolveButtonFieldProps } = await import('../../core/utils/resolveButtonProps')
  return {
    cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' '),
    resolveButtonFieldProps,
    resolveLink: (link: any) =>
      link
        ? {
            href: link.url || (link.reference ? '/linked-page' : ''),
            label: link.label || '',
            newTab: Boolean(link.newTab),
          }
        : null,
    formatDateTime: (iso: string) => iso,
    toSmallestUnit: (n: number) => Math.round(n * 100),
    fromSmallestUnit: (n: number) => n / 100,
  }
})

vi.mock('@/ui', () => ({
  AsaasButton: ({ href, label, onClick, type, className }: any) =>
    href ? (
      <a href={href} className={className} data-asaas-link-button="true">
        {label}
      </a>
    ) : (
      <button
        type={type || 'button'}
        onClick={onClick}
        className={className}
        data-asaas-action-button="true"
      >
        {label}
      </button>
    ),
  AsaasInput: (props: any) => <input {...props} />,
  Price: ({ amount }: any) => <span>{amount}</span>,
  MultilineText: ({ text }: any) => <span>{text}</span>,
  MediaRenderer: ({ src, editable, fit, alt, className }: any) => {
    const resolved = src && typeof src === 'object' && 'image' in src ? src.image : src
    const url = typeof resolved === 'string' ? resolved : resolved?.url || ''
    return (
      <div
        className={className}
        data-media-renderer="true"
        data-media-src={url}
        data-media-fit={fit || ''}
        data-editable-image-field={editable?.field || ''}
        data-editable-fit-field={editable?.fitField || ''}
        data-editable-page-id={editable?.pageId || ''}
        data-editable-block-id={editable?.blockId || ''}
        data-editable-locale={editable?.locale || ''}
        data-editable-collection={editable?.collection || ''}
        data-alt={alt || ''}
      />
    )
  },
}))

import { PricingTableBlock } from './pricing-table/PricingTableBlock'
import { HeroSplitBlock } from './hero-split/HeroSplitBlock'
import { HeroCarouselBlock } from './hero-carousel/HeroCarouselBlock'
import { HeroVideoBlock } from './hero-video/HeroVideoBlock'
import { ImageTextBlock } from './image-text/ImageTextBlock'
import { CTABannerBlock } from './page/cta-banner/CTABannerBlock'
import { FeatureSpotlightBlock } from './feature-spotlight/FeatureSpotlightBlock'
import { LogoCardsBlock } from './logo-cards/LogoCardsBlock'
import { PageHeaderBlock } from './page-header/PageHeaderBlock'
import { ShowcaseBentoBlock } from './showcase-bento/ShowcaseBentoBlock'
import { FeatureCardsGridBlock } from './page/feature-cards-grid/FeatureCardsGridBlock'
import { SectionNavBlock } from './section-nav/SectionNavBlock'
import { FeaturedPostBlockClient } from './featured-post/FeaturedPostBlockClient'
import { TestimonialsBlock } from './testimonials-block/TestimonialsBlock'
import { ProcessStepsBlock } from './process-steps/ProcessStepsBlock'
import { ComparisonTableBlock } from './comparison-table/ComparisonTableBlock'
import { HeroLeadCaptureBlock } from './hero-lead-capture/HeroLeadCaptureBlock'
import { NotFoundEmptyImageSlot } from '../../essentials/blocks/not-found/NotFoundEmptyImageSlot'
import { OfflineBlock } from '../../essentials/blocks/offline/Component'
import { SearchResultsView } from '../../search/components/SearchResultsView'
import { BookingWizard } from '../../reservations/components/BookingWizard.client'
import { ProductsListBlock } from '../../ecommerce/blocks/products-list/Component'
import { ServicesListBlock } from '../../reservations/blocks/services-list/Component'
import { OrderConfirmationBlock } from '../../ecommerce/blocks/order-confirmation/Component'
import { OrderDetailBlock } from '../../ecommerce/blocks/order-detail/Component'
import { OrderHistoryBlock } from '../../ecommerce/blocks/order-history/Component'
import { FavouriteProductsBlock } from '../../ecommerce/blocks/favourite-products/Component'
import { BookingDetailBlock } from '../../reservations/blocks/booking-detail/Component'
import { BookingHistoryBlock } from '../../reservations/blocks/booking-history/Component'
import { BookingWizardPageBlock } from '../../reservations/blocks/booking-wizard-page/Component'
import { FeaturedPost as FeaturedPostConfig } from './featured-post/config'
import { SearchResults as SearchResultsConfig } from '../../search/blocks/search-results/config'
import { ProductsList as ProductsListConfig } from '../../ecommerce/blocks/products-list/config'
import { ServicesList as ServicesListConfig } from '../../reservations/blocks/services-list/config'
import { BookingWizardPage as BookingWizardPageConfig } from '../../reservations/blocks/booking-wizard-page/config'

const NESTED_ACTION_BUTTON_REGEX = /<button[^>]*data-asaas-action-button[^>]*>(?:(?!<\/button>)[\s\S])*?<button/

describe('Asaas Blocks — Frontend Editor Coverage Audit', () => {
  beforeEach(() => {
    mockFrontendEditState.canEdit = true
    mockFrontendEditState.editModeActive = true
    mockFrontendEditState.locale = 'ar'
  })

  it('PricingTableBlock makes tier badge and CTA label editable without nesting buttons inside native buttons', () => {
    const html = renderToStaticMarkup(
      <PricingTableBlock
        id="blk_pricing"
        pageId="page_1"
        tiers={[
          {
            id: 't1',
            name: 'Pro',
            isPopular: true,
            badge: 'Popular Choice',
            button: { link: { url: '/checkout', label: 'Start Pro' } },
            features: [{ id: 'f1', text: 'Unlimited users', included: true }],
          },
          {
            id: 't2',
            name: 'Custom',
            isPopular: false,
            button: { link: { url: '', label: 'Contact Us' } },
            features: [{ id: 'f2', text: 'Dedicated SLA', included: true }],
          },
        ]}
      />,
    )

    expect(html).toContain('data-editable-text-field="tiers.0.badge"')
    expect(html).toContain('data-editable-text-field="tiers.0.button.link.label"')
    expect(html).toContain('data-editable-text-field="tiers.1.button.link.label"')
    expect(html).not.toMatch(NESTED_ACTION_BUTTON_REGEX)
  })

  it('Hero and CTA blocks expose EditableText on primary/secondary CTA labels (link and edit-mode fallback)', () => {
    const splitHtml = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_split"
        pageId="page_1"
        title="Hero Title"
        primaryButton={{ link: { url: '/start', label: 'Get Started' } }}
        secondaryButton={{ link: { url: '', label: 'Book Demo' } }}
      />,
    )
    expect(splitHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(splitHtml).toContain('data-editable-text-field="secondaryButton.link.label"')
    expect(splitHtml).not.toMatch(NESTED_ACTION_BUTTON_REGEX)

    const carouselHtml = renderToStaticMarkup(
      <HeroCarouselBlock
        {...({
          id: 'blk_carousel',
          pageId: 'page_1',
          blockType: 'heroCarousel',
          slides: [
            {
              id: 's1',
              title: 'Slide 1',
              image: 'media_1',
              primaryButton: { link: { type: 'custom', url: '/go', label: 'Slide CTA' } },
              secondaryButton: { link: { type: 'custom', url: '/more', label: 'Slide More' } },
            },
          ],
        } as any)}
      />,
    )
    expect(carouselHtml).toContain('data-editable-text-field="slides.0.primaryButton.link.label"')
    expect(carouselHtml).toContain('data-editable-text-field="slides.0.secondaryButton.link.label"')

    const videoHtml = renderToStaticMarkup(
      <HeroVideoBlock
        {...({
          id: 'blk_video',
          pageId: 'page_1',
          blockType: 'heroVideo',
          video: 'video_1',
          primaryButton: { link: { type: 'custom', url: '/v1', label: 'Watch' } },
          secondaryButton: { link: { type: 'custom', url: '/v2', label: 'Explore' } },
        } as any)}
      />,
    )
    expect(videoHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(videoHtml).toContain('data-editable-text-field="secondaryButton.link.label"')

    const imageTextHtml = renderToStaticMarkup(
      <ImageTextBlock
        {...({
          id: 'blk_imgtxt',
          pageId: 'page_1',
          blockType: 'imageText',
          title: 'Story',
          primaryButton: { link: { type: 'custom', url: '/a', label: 'Primary IT' } },
          secondaryButton: { link: { type: 'custom', url: '/b', label: 'Secondary IT' } },
        } as any)}
      />,
    )
    expect(imageTextHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(imageTextHtml).toContain('data-editable-text-field="secondaryButton.link.label"')

    const ctaHtml = renderToStaticMarkup(
      <CTABannerBlock
        {...({
          id: 'blk_cta',
          pageId: 'page_1',
          blockType: 'ctaBanner',
          title: 'Join Today',
          primaryButton: { link: { type: 'custom', url: '/join', label: 'Join' } },
          secondaryButton: { link: { type: 'custom', url: '/docs', label: 'Docs' } },
        } as any)}
      />,
    )
    expect(ctaHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(ctaHtml).toContain('data-editable-text-field="secondaryButton.link.label"')
  })

  it('Spotlight, LogoCards, PageHeader, ShowcaseBento, FeatureCardsGrid, SectionNav, and FeaturedPost expose CTA EditableText', () => {
    const spotlightHtml = renderToStaticMarkup(
      <FeatureSpotlightBlock
        id="blk_spot"
        pageId="page_1"
        title="Spotlight"
        primaryButton={{ link: { url: '/spot', label: 'Spot Primary' } }}
        secondaryButton={{ link: { url: '', label: 'Spot Secondary' } }}
      />,
    )
    expect(spotlightHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(spotlightHtml).toContain('data-editable-text-field="secondaryButton.link.label"')
    expect(spotlightHtml).not.toMatch(NESTED_ACTION_BUTTON_REGEX)

    const logosHtml = renderToStaticMarkup(
      <LogoCardsBlock
        {...({
          id: 'blk_logos',
          pageId: 'page_1',
          blockType: 'logoCards',
          title: 'Partners',
          primaryButton: { link: { type: 'custom', url: '/partners', label: 'All Partners' } },
          cards: [],
        } as any)}
      />,
    )
    expect(logosHtml).toContain('data-editable-text-field="primaryButton.link.label"')

    const headerHtml = renderToStaticMarkup(
      <PageHeaderBlock
        id="blk_header"
        pageId="page_1"
        title="Header"
        primaryButton={{ link: { url: '/h1', label: 'Header Primary' } }}
        secondaryButton={{ link: { url: '/h2', label: 'Header Secondary' } }}
      />,
    )
    expect(headerHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(headerHtml).toContain('data-editable-text-field="secondaryButton.link.label"')

    const bentoHtml = renderToStaticMarkup(
      <ShowcaseBentoBlock
        id="blk_bento"
        pageId="page_1"
        title="Bento"
        items={[
          {
            id: 'i1',
            title: 'Card 1',
            link: { url: '/card1', label: 'Explore Card' },
          },
        ]}
        primaryButton={{ link: { url: '/all', label: 'Explore All' } }}
        secondaryButton={{ link: { url: '/docs', label: 'View Docs' } }}
      />,
    )
    expect(bentoHtml).toContain('data-editable-text-field="items.0.link.label"')
    expect(bentoHtml).toContain('data-editable-text-field="primaryButton.link.label"')
    expect(bentoHtml).toContain('data-editable-text-field="secondaryButton.link.label"')

    const cardsHtml = renderToStaticMarkup(
      <FeatureCardsGridBlock
        {...({
          id: 'blk_fcg',
          pageId: 'page_1',
          blockType: 'featureCardsGrid',
          items: [
            {
              id: 'c1',
              title: 'Feature 1',
              link: { type: 'custom', url: '/f1', label: 'Read Feature' },
            },
          ],
        } as any)}
      />,
    )
    expect(cardsHtml).toContain('data-editable-text-field="items.0.link.label"')

    const navHtml = renderToStaticMarkup(
      <SectionNavBlock
        id="blk_nav"
        pageId="page_1"
        items={[]}
        ctaButton={{ link: { url: '', label: 'Quick Action' } }}
      />,
    )
    expect(navHtml).toContain('data-editable-text-field="ctaButton.link.label"')
    expect(navHtml).not.toMatch(NESTED_ACTION_BUTTON_REGEX)

    const featuredPostHtml = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="blk_fp"
        pageId="page_1"
        ctaLabel="Read Full Story"
        post={{ id: 'p1', slug: 'hello', title: 'Post Title' }}
      />,
    )
    expect(featuredPostHtml).toContain('data-editable-text-field="ctaLabel"')
  })

  it('Testimonials, ProcessSteps, ComparisonTable, HeroLeadCapture, Offline, NotFound, SearchResultsView & BookingWizard expose edit-mode controls', () => {
    const testimonialsHtml = renderToStaticMarkup(
      <TestimonialsBlock
        id="blk_test"
        pageId="page_1"
        items={[
          { id: 't1', quote: 'Great!', authorName: 'Alice' },
          { id: 't2', quote: 'Awesome!', authorName: 'Bob' },
        ]}
      />,
    )
    expect(testimonialsHtml).toContain('data-editable-image-field="items.0.avatar"')
    expect(testimonialsHtml).toContain('data-editable-image-field="items.0.companyLogo"')
    expect(testimonialsHtml).toContain('data-editable-image-field="items.1.avatar"')
    expect(testimonialsHtml).toContain('data-editable-image-field="items.1.companyLogo"')

    const cardsStepsHtml = renderToStaticMarkup(
      <ProcessStepsBlock
        id="blk_steps_cards"
        pageId="page_1"
        layout="cards"
        steps={[{ id: 's1', title: 'Step 1', image: null }]}
      />,
    )
    expect(cardsStepsHtml).toContain('data-editable-image-field="steps.0.image"')

    const verticalStepsHtml = renderToStaticMarkup(
      <ProcessStepsBlock
        id="blk_steps_vert"
        pageId="page_1"
        layout="vertical"
        steps={[{ id: 's1', title: 'Step 1', image: null }]}
      />,
    )
    expect(verticalStepsHtml).toContain('data-editable-image-field="steps.0.image"')

    const horizontalStepsHtml = renderToStaticMarkup(
      <ProcessStepsBlock
        id="blk_steps_horiz"
        pageId="page_1"
        layout="horizontal"
        steps={[{ id: 's1', title: 'Step 1', image: null }]}
      />,
    )
    expect(horizontalStepsHtml).toContain('data-editable-image-field="steps.0.image"')

    const compareHtml = renderToStaticMarkup(
      <ComparisonTableBlock
        {...({
          id: 'blk_cmp',
          pageId: 'page_1',
          columns: [{ id: 'c1', title: 'Basic' }],
          categories: [
            {
              id: 'cat1',
              categoryName: 'Core',
              features: [
                {
                  id: 'ft1',
                  name: 'SSL',
                  tooltip: 'Includes automated TLS',
                  col1Type: 'check',
                },
              ],
            },
          ],
        } as any)}
      />,
    )
    expect(compareHtml).toContain('data-editable-text-field="categories.0.features.0.tooltip"')

    const leadHtml = renderToStaticMarkup(
      <HeroLeadCaptureBlock
        id="blk_lead"
        pageId="page_1"
        title="Stay Updated"
        inputPlaceholder="Enter your email"
        buttonLabel="Subscribe Now"
      />,
    )
    expect(leadHtml).toContain('data-editable-text-field="inputPlaceholder"')
    expect(leadHtml).toContain('data-editable-text-field="buttonLabel"')
    expect(leadHtml).not.toMatch(NESTED_ACTION_BUTTON_REGEX)

    const notFoundSlotHtml = renderToStaticMarkup(
      <NotFoundEmptyImageSlot pageId="page_1" blockId="blk_nf" locale="ar" />,
    )
    expect(notFoundSlotHtml).toContain('data-editable-image-field="image"')
    expect(notFoundSlotHtml).toContain('data-editable-collection="page-media"')

    const offlineHtml = renderToStaticMarkup(
      <OfflineBlock id="blk_off" pageId="page_1" buttonLabel="Try Again" />,
    )
    expect(offlineHtml).toContain('data-editable-image-field="image"')
    expect(offlineHtml).toContain('data-editable-collection="page-media"')
    expect(offlineHtml).toContain('data-editable-text-field="buttonLabel"')
    expect(offlineHtml).not.toMatch(NESTED_ACTION_BUTTON_REGEX)

    const searchEmptyQueryHtml = renderToStaticMarkup(
      <SearchResultsView
        searchQuery=""
        hasSearched={false}
        results={[]}
        totalDocs={0}
        pageId="page_1"
        blockId="blk_search"
        title="Search Site"
        placeholder="Search anything..."
        emptyStateText="No matches found."
      />,
    )
    expect(searchEmptyQueryHtml).toContain('data-editable-image-field="heroImage"')
    expect(searchEmptyQueryHtml).toContain('data-editable-collection="page-media"')
    expect(searchEmptyQueryHtml).toContain('data-editable-text-field="title"')
    expect(searchEmptyQueryHtml).toContain('data-editable-text-field="placeholder"')

    const searchNoResultsHtml = renderToStaticMarkup(
      <SearchResultsView
        searchQuery="nonexistent"
        hasSearched={true}
        results={[]}
        totalDocs={0}
        pageId="page_1"
        blockId="blk_search"
        title="Search Site"
        placeholder="Search anything..."
        emptyStateText="No matches found."
      />,
    )
    expect(searchNoResultsHtml).toContain('data-editable-text-field="emptyStateText"')

    const wizardHtml = renderToStaticMarkup(
      <BookingWizard
        allServices={[]}
        locale="ar"
        pageId="page_1"
        blockId="blk_wizard"
        stepLabels={{
          service: 'Choose Service',
          dateTime: 'Pick Time',
          details: 'Guest Info',
          payment: 'Pay Deposit',
          summary: 'Review Booking',
        }}
      />,
    )
    expect(wizardHtml).toContain('data-editable-text-field="stepLabels.service"')
    expect(wizardHtml).toContain('data-editable-text-field="stepLabels.dateTime"')
    expect(wizardHtml).toContain('data-editable-text-field="stepLabels.details"')
    expect(wizardHtml).toContain('data-editable-text-field="stepLabels.summary"')
    expect(wizardHtml).toContain('data-editable-text-field="stepLabels.payment"')
  })

  it('ProductsList, ServicesList, Order & Booking banner blocks expose editable banners with locale and clean edit guards', () => {
    const productsHtml = renderToStaticMarkup(
      <ProductsListBlock
        id="blk_pl"
        pageId="page_1"
        title="Shop"
        promoBanner={{
          enabled: true,
          text: 'Flash Sale!',
          promoImage: {
            image: { id: 'pm_1', url: '/api/page-media/file/promo.png' },
            fit: 'cover',
          },
        }}
      />,
    )
    expect(productsHtml).toContain('data-editable-text-field="title"')
    expect(productsHtml).toContain('data-editable-text-field="promoBanner.text"')
    expect(productsHtml).toContain('data-editable-image-field="promoBanner.promoImage.image"')
    expect(productsHtml).toContain('data-editable-fit-field="promoBanner.promoImage.fit"')

    const servicesHtml = renderToStaticMarkup(
      <ServicesListBlock
        id="blk_sl"
        pageId="page_1"
        title="Book a Session"
        ctaBanner={{
          enabled: false,
          text: '',
          subtext: '',
          ctaImage: null,
        }}
      />,
    )
    expect(servicesHtml).toContain('data-editable-text-field="title"')
    expect(servicesHtml).toContain('data-editable-image-field="ctaBanner.ctaImage"')
    expect(servicesHtml).toContain('data-editable-text-field="ctaBanner.text"')
    expect(servicesHtml).toContain('data-editable-text-field="ctaBanner.subtext"')

    for (const BannerComponent of [
      OrderConfirmationBlock,
      OrderDetailBlock,
      OrderHistoryBlock,
      FavouriteProductsBlock,
      BookingDetailBlock,
      BookingHistoryBlock,
    ]) {
      const html = renderToStaticMarkup(
        <BannerComponent
          id="blk_banner"
          pageId="page_1"
          locale="ar"
          bannerImage={null}
          title="Heading"
          subtitle="Subheading"
        />,
      )
      expect(html).toContain('data-has-banner="true"')
      expect(html).toContain('data-editable-image-field="bannerImage"')
      expect(html).toContain('data-locale="ar"')
    }

    mockFrontendEditState.editModeActive = false
    const visitorConfirmationHtml = renderToStaticMarkup(
      <OrderConfirmationBlock
        id="blk_confirm_visitor"
        pageId="page_1"
        locale="ar"
        bannerImage={null}
        title="Thank You"
        subtitle="Order confirmed"
      />,
    )
    expect(visitorConfirmationHtml).toContain('data-has-banner="false"')
  })

  it('Block Admin configs retain expected upload, editableImage, and stepLabels fields', () => {
    const findField = (fields: any[], name: string): any =>
      fields.find((f) => f && typeof f === 'object' && f.name === name)

    const featuredPostImage = findField(FeaturedPostConfig.fields as any[], 'image')
    expect(featuredPostImage?.type).toBe('group')
    expect(findField(featuredPostImage.fields, 'image')?.relationTo).toBe('page-media')

    const heroImage = findField(SearchResultsConfig.fields as any[], 'heroImage')
    expect(heroImage?.type).toBe('group')
    expect(findField(heroImage.fields, 'image')?.relationTo).toBe('page-media')

    const promoBanner = findField(ProductsListConfig.fields as any[], 'promoBanner')
    expect(promoBanner?.type).toBe('group')
    const promoImage = findField(promoBanner.fields, 'promoImage')
    expect(promoImage?.type).toBe('group')
    expect(findField(promoImage.fields, 'image')?.relationTo).toBe('page-media')

    const ctaBanner = findField(ServicesListConfig.fields as any[], 'ctaBanner')
    const ctaImage = findField(ctaBanner.fields, 'ctaImage')
    expect(ctaImage?.type).toBe('group')
    expect(findField(ctaImage.fields, 'image')?.relationTo).toBe('page-media')

    const tabsField = (BookingWizardPageConfig.fields as any[]).find((f) => f?.type === 'tabs')
    const allWizardFields = tabsField
      ? tabsField.tabs.flatMap((tab: any) => tab.fields || [])
      : (BookingWizardPageConfig.fields as any[])
    expect(findField(allWizardFields, 'wizardHero')).toBeUndefined()
    const stepLabelsField = findField(allWizardFields, 'stepLabels')
    expect(stepLabelsField?.type).toBe('group')
    expect(stepLabelsField.fields.map((f: any) => f.name)).toEqual([
      'service',
      'dateTime',
      'details',
      'payment',
      'summary',
    ])
  })

  it('FeatureSpotlightBlock omits browser-style header bar, placeholder banner text, and mediaCaption chrome', () => {
    mockFrontendEditState.editModeActive = false
    const withMediaHtml = renderToStaticMarkup(
      <FeatureSpotlightBlock
        id="blk_spotlight_clean"
        pageId="page_1"
        media={{ url: '/media/feature.png', alt: 'Feature screenshot' }}
        mediaCaption="PLACEHOLDER IMAGE — Replace with bunyaan.io preview."
      />,
    )
    expect(withMediaHtml).toContain('data-media-renderer="true"')
    expect(withMediaHtml).toContain('data-editable-image-field="media"')
    expect(withMediaHtml).not.toContain('PLACEHOLDER IMAGE')
    expect(withMediaHtml).not.toContain('bunyaan.io')
    expect(withMediaHtml).not.toContain('Asaas Workspace Preview')
    expect(withMediaHtml).not.toContain('data-editable-text-field="mediaCaption"')
    expect(withMediaHtml).not.toContain('bg-rose-400')
    expect(withMediaHtml).not.toContain('bg-amber-400')
    expect(withMediaHtml).not.toContain('bg-emerald-400')

    const emptyVisitorHtml = renderToStaticMarkup(
      <FeatureSpotlightBlock
        id="blk_spotlight_empty"
        pageId="page_1"
        media={null}
        mediaCaption="https://example.com/preview"
      />,
    )
    expect(emptyVisitorHtml).not.toContain('Feature Preview Placeholder')
    expect(emptyVisitorHtml).not.toContain('Upload a visual preview')
    expect(emptyVisitorHtml).not.toContain('https://example.com/preview')
    expect(emptyVisitorHtml).not.toContain('bg-rose-400')

    mockFrontendEditState.editModeActive = true
    const emptyEditorHtml = renderToStaticMarkup(
      <FeatureSpotlightBlock id="blk_spotlight_edit_empty" pageId="page_1" media={null} />,
    )
    expect(emptyEditorHtml).toContain('data-editable-image-field="media"')
    expect(emptyEditorHtml).not.toContain('Feature Preview Placeholder')
    mockFrontendEditState.editModeActive = false
  })

  it('BookingWizardPageBlock omits the top hero image banner even in edit mode or with legacy wizardHero data', () => {
    mockFrontendEditState.editModeActive = true
    const editHtml = renderToStaticMarkup(
      <BookingWizardPageBlock
        id="blk_wizard_page_edit"
        pageId="page_1"
        title="Schedule Your Visit"
        subtitle="Pick a time that works for you"
      />,
    )
    expect(editHtml).toContain('data-editable-text-field="title"')
    expect(editHtml).toContain('data-editable-text-field="subtitle"')
    expect(editHtml).not.toContain('data-media-renderer="true"')
    expect(editHtml).not.toContain('data-editable-image-field="wizardHero"')

    mockFrontendEditState.editModeActive = false
    const visitorWithLegacyHeroHtml = renderToStaticMarkup(
      <BookingWizardPageBlock
        id="blk_wizard_page_visitor"
        pageId="page_1"
        title="Schedule Your Visit"
        subtitle="Pick a time that works for you"
        {...({ wizardHero: { image: { url: '/media/legacy-hero.png' } } } as any)}
      />,
    )
    expect(visitorWithLegacyHeroHtml).toContain('Schedule Your Visit')
    expect(visitorWithLegacyHeroHtml).toContain('Pick a time that works for you')
    expect(visitorWithLegacyHeroHtml).not.toContain('data-media-renderer="true"')
    expect(visitorWithLegacyHeroHtml).not.toContain('/media/legacy-hero.png')
    expect(visitorWithLegacyHeroHtml).not.toContain('aspect-[21/9]')
  })
})
