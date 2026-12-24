import { describe, it, expect } from 'vitest'
import {
  createBlock,
  groupBlocks,
  resolvePageBlocks,
  registerBlockComponent,
  registerBlockComponents,
  findBlockComponent,
  DEFAULT_BLOCK_GROUPS,
  BLOCK_SLUG_ALIASES,
  type BlockConfigOptions,
} from '@/export/blocksRegistry'
import React from 'react'

describe('Asaas Page Builder Blocks Subsystem', () => {
  describe('createBlock helper', () => {
    it('creates a block with admin group, label, and fields', () => {
      const block = createBlock({
        slug: 'promoBanner',
        label: 'Promo Banner',
        group: 'Marketing',
        imageURL: '/blocks/promo.png',
        imageAltText: 'Promo Banner Preview',
        fields: [
          {
            name: 'title',
            type: 'text',
            required: true,
          },
        ],
      })

      expect(block.slug).toBe('promoBanner')
      expect(block.admin?.group).toBe('Marketing')
      expect(block.labels).toEqual({ singular: 'Promo Banner', plural: 'Promo Banner' })
      expect(block.imageURL).toBe('/blocks/promo.png')
      expect(block.imageAltText).toBe('Promo Banner Preview')
      expect(block.fields).toHaveLength(1)
    })

    it('supports localized labels and groups', () => {
      const block = createBlock({
        slug: 'testimonialSlider',
        labels: {
          singular: { en: 'Testimonial', ar: 'توصية' },
          plural: { en: 'Testimonials', ar: 'توصيات' },
        },
        group: { en: 'Social Proof', ar: 'إثبات اجتماعي' },
        fields: [],
      })

      expect(block.labels?.singular).toEqual({ en: 'Testimonial', ar: 'توصية' })
      expect(block.admin?.group).toEqual({ en: 'Social Proof', ar: 'إثبات اجتماعي' })
    })
  })

  describe('groupBlocks helper', () => {
    it('applies DEFAULT_BLOCK_GROUPS to built-in blocks', () => {
      const blocks = [
        { slug: 'heroCarousel', fields: [] },
        { slug: 'faq', fields: [] },
        { slug: 'cart', fields: [] },
      ]

      const grouped = groupBlocks(blocks as any)
      expect(grouped[0].admin?.group).toBe(DEFAULT_BLOCK_GROUPS.heroCarousel)
      expect(grouped[1].admin?.group).toBe(DEFAULT_BLOCK_GROUPS.faq)
      expect(grouped[2].admin?.group).toBe(DEFAULT_BLOCK_GROUPS.cart)
    })

    it('allows customGroups mapping to override built-in groups', () => {
      const blocks = [
        { slug: 'faq', fields: [] },
        { slug: 'contactBlock', fields: [] },
      ]

      const grouped = groupBlocks(blocks as any, {
        faq: 'Support & Help',
        contactBlock: 'Lead Generation',
      })

      expect(grouped[0].admin?.group).toBe('Support & Help')
      expect(grouped[1].admin?.group).toBe('Lead Generation')
    })

    it('falls back to defaultGroup or Custom for un-grouped blocks', () => {
      const customBlocks = [{ slug: 'myBrandBlock', fields: [] }]

      const groupedDefault = groupBlocks(customBlocks as any)
      expect(groupedDefault[0].admin?.group).toBe('Custom')

      const groupedExplicit = groupBlocks(customBlocks as any, {}, 'Custom Blocks')
      expect(groupedExplicit[0].admin?.group).toBe('Custom Blocks')
    })

    it('allows explicit un-grouping by passing false or empty string', () => {
      const blocks = [{ slug: 'faq', admin: { group: 'Original' }, fields: [] }]

      const ungrouped = groupBlocks(blocks as any, { faq: false })
      expect(ungrouped[0].admin?.group).toBeUndefined()

      const ungroupedEmpty = groupBlocks(blocks as any, { faq: '' })
      expect(ungroupedEmpty[0].admin?.group).toBeUndefined()
    })
  })

  describe('resolvePageBlocks helper', () => {
    const defaultBlocks: any[] = [
      { slug: 'heroCarousel', fields: [] },
      { slug: 'faq', fields: [] },
      { slug: 'cart', fields: [] },
    ]

    it('filters out blocks hidden by shouldHideBlock', () => {
      const resolved = resolvePageBlocks(defaultBlocks, {
        shouldHideBlock: (slug) => slug === 'cart',
      })

      expect(resolved.map((b) => b.slug)).toEqual(['heroCarousel', 'faq'])
    })

    it('appends extraBlocks and assigns groups', () => {
      const myBlock = createBlock({
        slug: 'myPromo',
        label: 'My Promo',
        fields: [],
      })

      const resolved = resolvePageBlocks(defaultBlocks, {
        extraBlocks: [myBlock],
        blockGroups: {
          myPromo: 'Seasonal Campaigns',
          faq: 'Support Desk',
        },
      })

      expect(resolved.map((b) => b.slug)).toContain('myPromo')
      const promo = resolved.find((b) => b.slug === 'myPromo')
      const faq = resolved.find((b) => b.slug === 'faq')

      expect(promo?.admin?.group).toBe('Seasonal Campaigns')
      expect(faq?.admin?.group).toBe('Support Desk')
    })

    it('supports BlockConfigOptions object on blocks / pageBlocks', () => {
      const extra1 = createBlock({ slug: 'extra1', fields: [] })
      const extra2 = createBlock({ slug: 'extra2', fields: [] })

      const resolved = resolvePageBlocks(defaultBlocks, {
        blocks: {
          extra: [extra1, extra2],
          groups: {
            extra1: 'Highlights',
            extra2: 'Footer Section',
          },
          defaultGroup: 'User Additions',
        },
      })

      expect(resolved.find((b) => b.slug === 'extra1')?.admin?.group).toBe('Highlights')
      expect(resolved.find((b) => b.slug === 'extra2')?.admin?.group).toBe('Footer Section')
    })

    it('supports callback function to transform block list', () => {
      const myBlock = createBlock({ slug: 'onlyBlock', fields: [] })

      const resolved = resolvePageBlocks(defaultBlocks, {
        blocks: (defaults) => [...defaults.filter((b) => b.slug === 'faq'), myBlock],
      })

      expect(resolved.map((b) => b.slug)).toEqual(['faq', 'onlyBlock'])
      expect(resolved.find((b) => b.slug === 'onlyBlock')?.admin?.group).toBe('Custom')
    })
  })

  describe('frontend component registry', () => {
    const DummyComponent: React.FC = () => null
    const AnotherComponent: React.FC = () => null

    it('registers and finds single component by slug, camelCase, and kebab-case', () => {
      registerBlockComponent('dummy-widget', DummyComponent)

      expect(findBlockComponent('dummy-widget')).toBe(DummyComponent)
      expect(findBlockComponent('dummyWidget')).toBe(DummyComponent)
    })

    it('registers multiple components at once', () => {
      registerBlockComponents({
        'test-block-one': DummyComponent,
        testBlockTwo: AnotherComponent,
      })

      expect(findBlockComponent('test-block-one')).toBe(DummyComponent)
      expect(findBlockComponent('testBlockTwo')).toBe(AnotherComponent)
    })

    it('instance components override global registry', () => {
      const OverrideComponent: React.FC = () => null

      const found = findBlockComponent('dummy-widget', { 'dummy-widget': OverrideComponent })

      expect(found).toBe(OverrideComponent)
    })

    it('resolves canonical aliases and synonyms across all 16 user-specified blocks', () => {
      const CustomLogin: React.FC = () => null
      const CustomSignup: React.FC = () => null
      const CustomForgotPass: React.FC = () => null
      const CustomResetPass: React.FC = () => null
      const CustomProfile: React.FC = () => null
      const CustomAccount: React.FC = () => null
      const CustomFAQ: React.FC = () => null
      const CustomFeaturedProducts: React.FC = () => null
      const CustomProductCategories: React.FC = () => null
      const CustomSingleProductHero: React.FC = () => null
      const CustomCart: React.FC = () => null
      const CustomServicesGrid: React.FC = () => null
      const CustomBookingWizard: React.FC = () => null
      const CustomFeaturedServices: React.FC = () => null
      const CustomMaintenance: React.FC = () => null
      const CustomAnnouncement: React.FC = () => null
      const CustomCounter: React.FC = () => null

      registerBlockComponents({
        login: CustomLogin,
        signup: CustomSignup,
        'forget-password': CustomForgotPass,
        'reset-password': CustomResetPass,
        profile: CustomProfile,
        account: CustomAccount,
        faq: CustomFAQ,
        featuredProducts: CustomFeaturedProducts,
        productCategories: CustomProductCategories,
        singleProductHero: CustomSingleProductHero,
        cart: CustomCart,
        serviceGrid: CustomServicesGrid,
        bookingWizard: CustomBookingWizard,
        featuredServices: CustomFeaturedServices,
        maintenance: CustomMaintenance,
        announcement: CustomAnnouncement,
        counter: CustomCounter,
      })

      // Check that registered 'signup' resolves for Payload's 'register' block slug
      expect(findBlockComponent('register')).toBe(CustomSignup)
      expect(findBlockComponent('signup')).toBe(CustomSignup)

      // Check 'forget-password' vs 'forgot-password'
      expect(findBlockComponent('forgot-password')).toBe(CustomForgotPass)
      expect(findBlockComponent('forgotPassword')).toBe(CustomForgotPass)
      expect(findBlockComponent('forget-password')).toBe(CustomForgotPass)

      // Check 'reset-password'
      expect(findBlockComponent('reset-password')).toBe(CustomResetPass)
      expect(findBlockComponent('resetPassword')).toBe(CustomResetPass)

      // Check 'login', 'profile', 'account', 'faq'
      expect(findBlockComponent('login')).toBe(CustomLogin)
      expect(findBlockComponent('profile')).toBe(CustomProfile)
      expect(findBlockComponent('account')).toBe(CustomAccount)
      expect(findBlockComponent('faq')).toBe(CustomFAQ)
      expect(findBlockComponent('FAQ')).toBe(CustomFAQ)

      // Check eCommerce blocks
      expect(findBlockComponent('featuredProducts')).toBe(CustomFeaturedProducts)
      expect(findBlockComponent('featured-products')).toBe(CustomFeaturedProducts)
      expect(findBlockComponent('productCategories')).toBe(CustomProductCategories)
      expect(findBlockComponent('product-categories')).toBe(CustomProductCategories)
      expect(findBlockComponent('singleProductHero')).toBe(CustomSingleProductHero)
      expect(findBlockComponent('single-product-hero')).toBe(CustomSingleProductHero)
      expect(findBlockComponent('cart')).toBe(CustomCart)

      // Check Reservations & Booking blocks
      expect(findBlockComponent('services-grid')).toBe(CustomServicesGrid)
      expect(findBlockComponent('servicesGrid')).toBe(CustomServicesGrid)
      expect(findBlockComponent('serviceGrid')).toBe(CustomServicesGrid)
      expect(findBlockComponent('booking-wizard')).toBe(CustomBookingWizard)
      expect(findBlockComponent('bookingWizard')).toBe(CustomBookingWizard)
      expect(findBlockComponent('featured-service')).toBe(CustomFeaturedServices)
      expect(findBlockComponent('featuredService')).toBe(CustomFeaturedServices)
      expect(findBlockComponent('featuredServices')).toBe(CustomFeaturedServices)

      // Check Maintenance
      expect(findBlockComponent('maintenance')).toBe(CustomMaintenance)

      // Check Announcement & Counter
      expect(findBlockComponent('announcement')).toBe(CustomAnnouncement)
      expect(findBlockComponent('announcementBar')).toBe(CustomAnnouncement)
      expect(findBlockComponent('counter')).toBe(CustomCounter)
      expect(findBlockComponent('countdown')).toBe(CustomCounter)
      expect(findBlockComponent('countdownTimer')).toBe(CustomCounter)
    })
  })

  describe('block schema overrides in resolvePageBlocks', () => {
    const defaultBlocks: any[] = [
      { slug: 'login', labels: { singular: 'Login', plural: 'Logins' }, fields: [] },
      { slug: 'faq', labels: { singular: 'FAQ', plural: 'FAQs' }, fields: [] },
      { slug: 'cart', labels: { singular: 'Cart', plural: 'Carts' }, fields: [] },
    ]

    it('merges partial properties into existing blocks', () => {
      const resolved = resolvePageBlocks(defaultBlocks, {
        overrides: {
          login: {
            labels: { singular: 'Sign In Screen', plural: 'Sign In Screens' },
          },
        },
      })

      const login = resolved.find((b) => b.slug === 'login')
      expect(login?.labels?.singular).toBe('Sign In Screen')
      // Original fields preserved
      expect(login?.fields).toEqual([])
    })

    it('transforms blocks via callback function', () => {
      const resolved = resolvePageBlocks(defaultBlocks, {
        overrides: {
          faq: (defaultBlock) => ({
            ...defaultBlock,
            admin: {
              ...defaultBlock.admin,
              group: 'Help & Knowledge',
            },
          }),
        },
      })

      const faq = resolved.find((b) => b.slug === 'faq')
      expect(faq?.admin?.group).toBe('Help & Knowledge')
    })

    it('registers components passed via BlockConfigOptions.components', () => {
      const MyBrandedCart: React.FC = () => null

      resolvePageBlocks(defaultBlocks, {
        blocks: {
          components: {
            cart: MyBrandedCart,
          },
        },
      })

      expect(findBlockComponent('cart')).toBe(MyBrandedCart)
    })
  })

  describe('Rich Text Editor (Lexical) extension & customization', () => {
    it('removes built-in blocks via removeBlocks', async () => {
      const { resolveLexicalBlocks, DEFAULT_LEXICAL_BLOCKS } =
        await import('@/payload-config/plugins/defaultLexical')

      const resolved = resolveLexicalBlocks(DEFAULT_LEXICAL_BLOCKS, {
        removeBlocks: ['code', 'youtubeVideo'],
      })

      const slugs = resolved.map((b: any) => b.slug)
      expect(slugs).not.toContain('code')
      expect(slugs).not.toContain('youtubeVideo')
      expect(slugs).toContain('callout')
      expect(slugs).toContain('banner')
    })

    it('appends extra blocks via extraBlocks', async () => {
      const { resolveLexicalBlocks, DEFAULT_LEXICAL_BLOCKS } =
        await import('@/payload-config/plugins/defaultLexical')

      const myCustomRichBlock = { slug: 'authorBio', fields: [] }
      const resolved = resolveLexicalBlocks(DEFAULT_LEXICAL_BLOCKS, {
        extraBlocks: [myCustomRichBlock as any],
      })

      const slugs = resolved.map((b: any) => b.slug)
      expect(slugs).toContain('authorBio')
      expect(slugs).toContain('callout')
    })

    it('transforms blocks via callback function', async () => {
      const { resolveLexicalBlocks, DEFAULT_LEXICAL_BLOCKS } =
        await import('@/payload-config/plugins/defaultLexical')

      const resolved = resolveLexicalBlocks(DEFAULT_LEXICAL_BLOCKS, {
        blocks: (defaults) => defaults.filter((b: any) => b.slug === 'callout'),
      })

      expect(resolved).toHaveLength(1)
      expect((resolved[0] as any).slug).toBe('callout')
    })

    it('removes and appends inline blocks', async () => {
      const { resolveLexicalInlineBlocks, DEFAULT_LEXICAL_INLINE_BLOCKS } =
        await import('@/payload-config/plugins/defaultLexical')

      const myCustomInline = { slug: 'tooltip', fields: [] }
      const resolved = resolveLexicalInlineBlocks(DEFAULT_LEXICAL_INLINE_BLOCKS, {
        removeInlineBlocks: ['extraDetails'],
        extraInlineBlocks: [myCustomInline as any],
      })

      const slugs = resolved.map((b: any) => b.slug)
      expect(slugs).not.toContain('extraDetails')
      expect(slugs).toContain('tooltip')
    })

    it('registers custom rich text JSX converters', async () => {
      const { registerRichTextBlockConverter, customRichTextConverters } =
        await import('@/content/blocks/richtext/converters/registry')

      const MyConverter: React.FC = () => null
      registerRichTextBlockConverter('customAuthorBio', MyConverter)

      expect(customRichTextConverters.blocks.customAuthorBio).toBe(MyConverter)
    }, 15000)

    it('includes UploadFeature and extended article features in defaultLexical and honors uploads/extendedFeatures toggles', async () => {
      const { buildLexicalEditor, defaultLexical, DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS } =
        await import('@/payload-config/plugins/defaultLexical')

      expect(DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS).toContain('profile-media')
      expect(typeof defaultLexical).toBe('function')

      const minimalEditor = buildLexicalEditor({ uploads: false, extendedFeatures: false })
      const fullEditor = buildLexicalEditor()

      expect(typeof minimalEditor).toBe('function')
      expect(typeof fullEditor).toBe('function')

      // Resolve adapter against a minimal fake Payload config to inspect enabled features
      const fakeConfig: any = {
        collections: [
          { slug: 'pages', fields: [], admin: { enableRichTextLink: true, enableRichTextRelationship: true } },
          {
            slug: 'page-media',
            fields: [],
            upload: { staticDir: 'media/pages' },
            admin: { enableRichTextRelationship: true },
          },
          {
            slug: 'richtext-media',
            fields: [],
            upload: { staticDir: 'media/richtext' },
            admin: { enableRichTextRelationship: true },
          },
          {
            slug: 'profile-media',
            fields: [],
            upload: { staticDir: 'media/profiles' },
            admin: { enableRichTextRelationship: true },
          },
        ],
        i18n: { translations: {} },
      }

      const fullAdapter = await fullEditor({ config: fakeConfig, isRoot: true, parentIsLocalized: false })
      const fullFeatureKeys = fullAdapter.features.map((f: any) => f.key)
      expect(fullFeatureKeys).toContain('upload')
      expect(fullFeatureKeys).toContain('unorderedList')
      expect(fullFeatureKeys).toContain('orderedList')
      expect(fullFeatureKeys).toContain('checklist')
      expect(fullFeatureKeys).toContain('blockquote')
      expect(fullFeatureKeys).toContain('horizontalRule')
      expect(fullFeatureKeys).toContain('align')
      expect(fullFeatureKeys).toContain('indent')
      expect(fullFeatureKeys).toContain('strikethrough')
      expect(fullFeatureKeys).toContain('inlineCode')
      expect(fullFeatureKeys).toContain('toolbarInline')

      const uploadFeatureMap = fullAdapter.editorConfig.resolvedFeatureMap.get('upload')
      expect(uploadFeatureMap?.sanitizedServerFeatureProps?.enabledCollectionSlugs).toContain(
        'richtext-media',
      )
      expect(uploadFeatureMap?.sanitizedServerFeatureProps?.enabledCollectionSlugs).not.toContain(
        'profile-media',
      )

      const minimalAdapter = await minimalEditor({ config: fakeConfig, isRoot: true, parentIsLocalized: false })
      const minimalFeatureKeys = minimalAdapter.features.map((f: any) => f.key)
      expect(minimalFeatureKeys).not.toContain('upload')
      expect(minimalFeatureKeys).not.toContain('unorderedList')
    }, 15000)
  })

  describe('Marketing Plugin Announcement Customization & Communication', () => {
    it('stores and retrieves announcement and component customizations on config.custom', async () => {
      const { getMarketingPluginOptions } = await import('@bunyaan/payload-marketing/options')

      const CustomAnnouncementBar: React.FC = () => null
      const CustomCountdownTimer: React.FC = () => null

      const config: any = {
        custom: {
          marketingOptions: {
            announcement: {
              enabled: true,
              interval: 5000,
              component: CustomAnnouncementBar,
              counterComponent: CustomCountdownTimer,
            },
            components: {
              announcement: CustomAnnouncementBar,
              counter: CustomCountdownTimer,
            },
          },
        },
      }

      const retrievedOptions = getMarketingPluginOptions(config)
      expect(retrievedOptions.announcement?.component).toBe(CustomAnnouncementBar)
      expect(retrievedOptions.announcement?.counterComponent).toBe(CustomCountdownTimer)
      expect(retrievedOptions.components?.announcement).toBe(CustomAnnouncementBar)
      expect(retrievedOptions.components?.counter).toBe(CustomCountdownTimer)
    })

    it('getActiveAnnouncements safely queries payload', async () => {
      const { getActiveAnnouncements } = await import('@bunyaan/payload-marketing/options')

      const mockPayload = {
        find: async ({ collection }: any) => {
          if (collection === 'announcements') {
            return {
              docs: [
                { id: '1', title: 'Sale 50%', enabled: true },
                { id: '2', title: 'New Arrival', enabled: true },
              ],
            }
          }
          return { docs: [] }
        },
      }

      const announcements = await getActiveAnnouncements(mockPayload)
      expect(announcements).toHaveLength(2)
      expect(announcements[0].title).toBe('Sale 50%')
    })
  })

  describe('LogoCards Block Image Fit & Frontend Editor Integration', () => {
    it('uses editableImageField for card image with both image upload and fit select', async () => {
      const { LogoCards } = await import('@/content/blocks/logo-cards/config')
      expect(LogoCards.slug).toBe('logoCards')

      const cardsArray: any = LogoCards.fields.find((f: any) => f.name === 'cards')
      expect(cardsArray).toBeDefined()
      expect(cardsArray.type).toBe('array')

      const cardGroup: any = cardsArray.fields.find((f: any) => f.name === 'card')
      expect(cardGroup).toBeDefined()
      expect(cardGroup.type).toBe('group')

      // Now single editableImageField replaces separate image upload and fit fields
      const imageField = cardGroup.fields.find((f: any) => f.name === 'image')
      expect(imageField).toBeDefined()
      expect(imageField.type).toBe('group')

      const innerUpload = imageField.fields.find((f: any) => f.name === 'image')
      expect(innerUpload).toBeDefined()
      expect(innerUpload.type).toBe('upload')
      expect(innerUpload.relationTo).toBe('page-media')

      const innerFit = imageField.fields.find((f: any) => f.name === 'fit')
      expect(innerFit).toBeDefined()
      expect(innerFit.type).toBe('select')
      const fitValues = innerFit.options.map((opt: any) =>
        typeof opt === 'object' ? opt.value : opt,
      )
      expect(fitValues).toContain('contain')
      expect(fitValues).toContain('cover')
      expect(fitValues).toContain('fill')
    }, 15000)
  })

  describe('New account block slug registrations (FEAT-002/003)', () => {
    const newSlugs = [
      { camel: 'userDashboard', kebab: 'user-dashboard' },
      { camel: 'orderList', kebab: 'order-list' },
      { camel: 'addressList', kebab: 'address-list' },
      { camel: 'notificationsList', kebab: 'notifications-list' },
      { camel: 'bookingsList', kebab: 'bookings-list' },
      { camel: 'favouritesList', kebab: 'favourites-list' },
    ]

    it('maps every new block slug (camelCase and kebab-case) to Auth & Accounts in DEFAULT_BLOCK_GROUPS', () => {
      for (const { camel, kebab } of newSlugs) {
        expect(DEFAULT_BLOCK_GROUPS[camel]).toBe('Auth & Accounts')
        expect(DEFAULT_BLOCK_GROUPS[kebab]).toBe('Auth & Accounts')
      }
    })

    it('registers camelCase and kebab-case aliases in BLOCK_SLUG_ALIASES', () => {
      for (const { camel, kebab } of newSlugs) {
        // camelCase entry contains both forms
        expect(BLOCK_SLUG_ALIASES[camel]).toContain(camel)
        expect(BLOCK_SLUG_ALIASES[camel]).toContain(kebab)
        // kebab-case entry contains both forms
        expect(BLOCK_SLUG_ALIASES[kebab]).toContain(camel)
        expect(BLOCK_SLUG_ALIASES[kebab]).toContain(kebab)
      }
    })
  })

  describe('Essentials and public profile block registry entries', () => {
    it('registers groups and aliases for notFound, offline, and publicProfile', () => {
      expect(DEFAULT_BLOCK_GROUPS.notFound).toBe('Essentials')
      expect(DEFAULT_BLOCK_GROUPS['not-found']).toBe('Essentials')
      expect(DEFAULT_BLOCK_GROUPS.offline).toBe('Essentials')
      expect(DEFAULT_BLOCK_GROUPS.publicProfile).toBe('Auth & Accounts')
      expect(DEFAULT_BLOCK_GROUPS['public-profile']).toBe('Auth & Accounts')

      expect(BLOCK_SLUG_ALIASES.notFound).toContain('not-found')
      expect(BLOCK_SLUG_ALIASES['not-found']).toContain('notFound')
      expect(BLOCK_SLUG_ALIASES.offline).toContain('offline')
      expect(BLOCK_SLUG_ALIASES.publicProfile).toContain('public-profile')
      expect(BLOCK_SLUG_ALIASES['public-profile']).toContain('publicProfile')
    })
  })
})
