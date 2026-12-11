import { describe, it, expect } from 'vitest'

// 1. Direct Imports from root @bunyaan/asaas
import {
  // Custom Schema Fields
  buttonField,
  categoryField,
  colourPickerField,
  iconField,
  editableImageField,
  countryField,
  currencyField,
  seoField,
  seoTab,
  seoFields,
  parentField,
  breadcrumbsField,
  telephoneField,
  link,
  linkGroup,

  // UI Components
  AsaasButton,
  buttonVariants,
  ImageMedia,
  AsaasIcon,
  SearchBar,
  Pagination,
  PaginationControls,
  PaginationSkeleton,
  PaginationPageRange,
  CategoryFilter,
  SelectFilter,
  MyFavouritesFilter,
  useSearch,
  useDebounce,

  // Pagination Subsystem
  PaginatedCollection,
  usePagination,
  fetchPaginated,
  buildCollectionWhereQuery,

  // Categorization Subsystem
  categorizationPlugin,
  CategoriesCollection,
  CategoriesHierarchyView,
  CategorySelectField,

  // Ecosystem Plugins
  socialPlugin,
  gamificationPlugin,
  frontendEditorPlugin,
  marketingPlugin,
  realtimePlugin,
} from '@bunyaan/asaas'

// 2. Subpath Imports
import * as FieldsSubpath from '@bunyaan/asaas/fields'
import * as UISubpath from '@bunyaan/asaas/ui'
import * as PaginationSubpath from '@bunyaan/asaas/pagination'
import * as CategorizationSubpath from '@bunyaan/asaas/categorization'
import * as SocialSubpath from '@bunyaan/asaas/social'
import * as GamificationSubpath from '@bunyaan/asaas/gamification'
import * as FrontendEditorSubpath from '@bunyaan/asaas/frontend-editor'
import * as MarketingSubpath from '@bunyaan/asaas/marketing'
import * as NotificationsSubpath from '@bunyaan/asaas/notifications'

describe('Asaas Developer Features & Subsystems Integration', () => {
  describe('1. Custom Payload Schema Fields', () => {
    it('generates valid buttonField definition as standalone and group', () => {
      const fieldGroup = buttonField({ asGroup: true })
      expect(fieldGroup).toBeDefined()
      expect(fieldGroup.type).toBe('group')

      const fieldsArray = buttonField({ asGroup: false })
      expect(Array.isArray(fieldsArray)).toBe(true)
      expect(fieldsArray.length).toBeGreaterThan(0)
    })

    it('generates valid categoryField definition without importing external packages', () => {
      const field = categoryField({ rootSlug: 'products' })
      expect(field).toBeDefined()
      expect(field.type).toBe('relationship')
      expect((field as any).relationTo).toBe('categories')
    })

    it('generates valid currencyField definition', () => {
      const field = currencyField({ name: 'storeCurrency', label: 'Store Currency' })
      expect(field).toBeDefined()
      expect(field.type).toBe('select')
      expect(field.name).toBe('storeCurrency')
    })

    it('generates valid countryField definition with ISO countries', () => {
      const field = countryField({ name: 'billingCountry' })
      expect(field).toBeDefined()
      expect(field.type).toBe('select')
      expect((field as any).name).toBe('billingCountry')
      expect((field as any).options.length).toBeGreaterThan(50)
    })

    it('generates valid iconField and colourPickerField definitions', () => {
      const icon = iconField({ name: 'menuIcon' })
      expect(icon).toBeDefined()
      expect(icon.type).toBe('group')

      const colour = colourPickerField({ name: 'primaryColor' })
      expect(colour).toBeDefined()
      expect(colour.type).toBe('text')
    })

    it('generates valid editableImageField definition', () => {
      const imgField = editableImageField({ overrides: { name: 'bannerImage' }, asGroup: true })
      expect(imgField).toBeDefined()
      expect((imgField as any).type).toBe('group')
    })

    it('generates valid link and linkGroup field definitions', () => {
      const singleLink = link()
      expect(singleLink).toBeDefined()
      expect(singleLink.type).toBe('group')

      const groupOfLinks = linkGroup({ overrides: { maxRows: 5 } })
      expect(groupOfLinks).toBeDefined()
      expect(groupOfLinks.type).toBe('array')
    })

    it('generates valid seoField, parentField, breadcrumbsField, and telephoneField', () => {
      const seo = seoField()
      expect(seo).toBeDefined()
      expect(seo.type).toBe('group')

      const parent = parentField({ slug: 'pages' } as any)
      expect(parent).toBeDefined()
      expect(parent.type).toBe('relationship')

      const breadcrumbs = breadcrumbsField({ slug: 'pages' } as any)
      expect(breadcrumbs).toBeDefined()
      expect(breadcrumbs.type).toBe('array')

      const phone = telephoneField({ name: 'phone' })
      expect(phone).toBeDefined()
    })

    it('ensures @bunyaan/asaas/fields subpath exports match root exports', () => {
      expect(FieldsSubpath.buttonField).toBe(buttonField)
      expect(FieldsSubpath.categoryField).toBe(categoryField)
      expect(FieldsSubpath.currencyField).toBe(currencyField)
      expect(FieldsSubpath.countryField).toBe(countryField)
      expect(FieldsSubpath.colourPickerField).toBe(colourPickerField)
      expect(FieldsSubpath.iconField).toBe(iconField)
      expect(FieldsSubpath.link).toBe(link)
      expect(FieldsSubpath.linkGroup).toBe(linkGroup)
    })
  })

  describe('2. Asaas UI Components & Theme Controls', () => {
    it('exports all fundamental UI components from root and @bunyaan/asaas/ui', () => {
      expect(AsaasButton).toBeDefined()
      expect(buttonVariants).toBeDefined()
      expect(ImageMedia).toBeDefined()
      expect(AsaasIcon).toBeDefined()
      expect(SearchBar).toBeDefined()
      expect(Pagination).toBeDefined()
      expect(PaginationControls).toBeDefined()
      expect(PaginationSkeleton).toBeDefined()
      expect(PaginationPageRange).toBeDefined()
      expect(CategoryFilter).toBeDefined()
      expect(SelectFilter).toBeDefined()
      expect(MyFavouritesFilter).toBeDefined()
      expect(useSearch).toBeDefined()
      expect(useDebounce).toBeDefined()

      // Subpath identity check
      expect(UISubpath.AsaasButton).toBe(AsaasButton)
      expect(UISubpath.ImageMedia).toBe(ImageMedia)
      expect(UISubpath.Pagination).toBe(Pagination)
    })
  })

  describe('3. Generic Pagination, Search & Filter Subsystem for Developer Collections', () => {
    it('exports PaginatedCollection and hooks from root and @bunyaan/asaas/pagination', () => {
      expect(PaginatedCollection).toBeDefined()
      expect(usePagination).toBeDefined()
      expect(fetchPaginated).toBeDefined()
      expect(buildCollectionWhereQuery).toBeDefined()

      expect(PaginationSubpath.PaginatedCollection).toBe(PaginatedCollection)
      expect(PaginationSubpath.usePagination).toBe(usePagination)
      expect(PaginationSubpath.fetchPaginated).toBe(fetchPaginated)
      expect(PaginationSubpath.buildCollectionWhereQuery).toBe(buildCollectionWhereQuery)
    })

    it('buildCollectionWhereQuery builds correct where clauses for arbitrary collections', () => {
      // 1. Search Query only
      const searchWhere = buildCollectionWhereQuery({
        search: 'developer tools',
        searchFields: ['title', 'description', 'tags'],
      })
      expect(searchWhere).toEqual({
        or: [
          { title: { like: 'developer tools' } },
          { description: { like: 'developer tools' } },
          { tags: { like: 'developer tools' } },
        ],
      })

      // 2. Category filtering
      const categoryWhere = buildCollectionWhereQuery({
        category: 'electronics',
        categoryField: 'category',
      })
      expect(categoryWhere).toEqual({
        category: { equals: 'electronics' },
      })

      // 3. Array of categories (in operator)
      const multiCategoryWhere = buildCollectionWhereQuery({
        category: ['tech', 'gadgets'],
      })
      expect(multiCategoryWhere).toEqual({
        category: { in: ['tech', 'gadgets'] },
      })

      // 4. Custom key-value filters
      const customFilterWhere = buildCollectionWhereQuery({
        filters: {
          status: 'published',
          featured: true,
          price: { greater_than: 100 },
        },
      })
      expect(customFilterWhere).toEqual({
        and: [
          { status: { equals: 'published' } },
          { featured: { equals: true } },
          { price: { greater_than: 100 } },
        ],
      })

      // 5. Combined search + category + filters + base where
      const combinedWhere = buildCollectionWhereQuery({
        search: 'nextjs',
        searchFields: ['title'],
        category: 'frameworks',
        filters: { isArchived: false },
        baseWhere: { tenantId: { equals: 'tenant_123' } },
      })
      expect(combinedWhere).toEqual({
        and: [
          { tenantId: { equals: 'tenant_123' } },
          { title: { like: 'nextjs' } },
          { category: { equals: 'frameworks' } },
          { isArchived: { equals: false } },
        ],
      })
    })

    it('buildCollectionWhereQuery returns undefined or baseWhere when no filters are present', () => {
      expect(buildCollectionWhereQuery({})).toBeUndefined()
      expect(buildCollectionWhereQuery({ search: '   ' })).toBeUndefined()

      const base = { isPublished: { equals: true } }
      expect(buildCollectionWhereQuery({ baseWhere: base })).toEqual(base)
    })
  })

  describe('4. Categorization Subsystem Without External Bunyaan Imports', () => {
    it('exports categorization plugin and admin visual hierarchy components from @bunyaan/asaas', () => {
      expect(categorizationPlugin).toBeDefined()
      expect(typeof categorizationPlugin).toBe('function')

      expect(CategoriesCollection).toBeDefined()
      expect(CategoriesCollection.slug).toBe('categories')

      expect(CategoriesHierarchyView).toBeDefined()
      expect(CategorySelectField).toBeDefined()

      // Subpath check
      expect(CategorizationSubpath.categorizationPlugin).toBe(categorizationPlugin)
      expect(CategorizationSubpath.Categories).toBe(CategoriesCollection)
      expect(CategorizationSubpath.CategoriesHierarchyView).toBe(CategoriesHierarchyView)
      expect(CategorizationSubpath.CategorySelectField).toBe(CategorySelectField)
      expect(CategorizationSubpath.categoryField).toBe(categoryField)
    })

    it('exports category tree & management services from @bunyaan/asaas/categorization', () => {
      expect(CategorizationSubpath.getRootCategory).toBeDefined()
      expect(CategorizationSubpath.ensureRootCategory).toBeDefined()
      expect(CategorizationSubpath.getCategoriesByRootSlug).toBeDefined()
      expect(CategorizationSubpath.getCategoryTree).toBeDefined()
      expect(CategorizationSubpath.createCategory).toBeDefined()
      expect(CategorizationSubpath.updateCategory).toBeDefined()
      expect(CategorizationSubpath.deleteCategory).toBeDefined()
    })
  })

  describe('5. Companion Plugins Subsystem Re-exports', () => {
    it('exports social plugin & client review/rating components from @bunyaan/asaas/social', () => {
      expect(socialPlugin).toBeDefined()
      expect(SocialSubpath.socialPlugin).toBe(socialPlugin)
      expect(SocialSubpath.RatingSummary).toBeDefined()
      expect(SocialSubpath.ReviewsSection).toBeDefined()
      expect(SocialSubpath.ReviewCard).toBeDefined()
      expect(SocialSubpath.Favourite).toBeDefined()
      expect(SocialSubpath.LikeDislike).toBeDefined()
    })

    it('exports gamification plugin & UI components from @bunyaan/asaas/gamification', () => {
      expect(gamificationPlugin).toBeDefined()
      expect(GamificationSubpath.gamificationPlugin).toBe(gamificationPlugin)
      expect(GamificationSubpath.GamificationProgress).toBeDefined()
      expect(GamificationSubpath.dispatch).toBeDefined()
      expect(GamificationSubpath.BadgeIcon).toBeDefined()
    })

    it('exports frontend editor plugin & inline editing tools from @bunyaan/asaas/frontend-editor', () => {
      expect(frontendEditorPlugin).toBeDefined()
      expect(FrontendEditorSubpath.frontendEditorPlugin).toBe(frontendEditorPlugin)
      expect(FrontendEditorSubpath.FrontendEditProvider).toBeDefined()
      expect(FrontendEditorSubpath.useFrontendEdit).toBeDefined()
      expect(FrontendEditorSubpath.FrontendEditToolbar).toBeDefined()
      expect(FrontendEditorSubpath.EditableText).toBeDefined()
      expect(FrontendEditorSubpath.EditableImage).toBeDefined()
      expect(FrontendEditorSubpath.EditableBackground).toBeDefined()
    })

    it('exports marketing plugin & announcement/countdown components from @bunyaan/asaas/marketing', () => {
      expect(marketingPlugin).toBeDefined()
      expect(MarketingSubpath.marketingPlugin).toBe(marketingPlugin)
      expect(MarketingSubpath.AnnouncementBar).toBeDefined()
      expect(MarketingSubpath.CountdownTimer).toBeDefined()
      expect(MarketingSubpath.SubscriptionBlock).toBeDefined()
      expect(MarketingSubpath.SubscriptionForm).toBeDefined()
      expect(MarketingSubpath.NewsletterSender).toBeDefined()
    })

    it('exports realtime plugin & dispatcher/email services from @bunyaan/asaas/notifications', () => {
      expect(realtimePlugin).toBeDefined()
      expect(NotificationsSubpath.realtimePlugin).toBe(realtimePlugin)
      expect(NotificationsSubpath.sendEmailNotification).toBeDefined()
      expect(NotificationsSubpath.sendEmailForAdmins).toBeDefined()
      expect(NotificationsSubpath.sendSMSNotification).toBeDefined()
      expect(NotificationsSubpath.readEmailTemplate).toBeDefined()
      expect(NotificationsSubpath.dispatchEvent).toBeDefined()
      expect(NotificationsSubpath.notify).toBeDefined()
    })
  })
})
