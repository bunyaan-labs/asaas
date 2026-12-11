import { describe, it, expect } from 'vitest'
import {
  // Official Plugin Builders & Defaults
  getPayloadOfficialPlugins,
  redirectsPluginOptions,
  nestedDocsPluginOptions,
  seoPluginOptions,
  searchPluginOptions,
  s3StoragePluginOptions,
  getS3FileURL,
  createS3CollectionConfig,

  // 3rd-Party & Other Plugin Builders
  getOtherPlugins,
  payloadRelatedItemsOptions,

  // Reservations
  createReservePlugin,
  defaultReservePluginOptions,
  reservePlugin,

  // Collection Activity
  createCollectionActivityPlugin,
  collectionActivityPlugin,
  trackDeletionHook,

  // Field Generators
  seoField,
  seoTab,
  seoFields,
  parentField,
  breadcrumbsField,
  telephoneField,

  // Plugin Integration Helpers
  defineSocialCollection,
  defineRelatedItemsCollection,
  createSearchBeforeSync,
} from '@/export/plugins'

describe('Asaas Plugin Ecosystem & Developer Controls', () => {
  describe('Official Payload Plugins Controls', () => {
    it('supports extraCollections on redirects plugin without losing built-in collections', () => {
      const plugins = getPayloadOfficialPlugins({
        redirects: {
          extraCollections: ['custom-articles', 'events'],
        },
      })
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('supports transform callback on redirects plugin', () => {
      let callbackReceivedDefaults = false
      getPayloadOfficialPlugins({
        redirects: (defaults) => {
          if (defaults && Array.isArray(defaults.collections)) {
            callbackReceivedDefaults = true
          }
          return {
            ...defaults,
            collections: [...(defaults.collections || []), 'transformed-collection'],
          }
        },
      })
      expect(callbackReceivedDefaults).toBe(true)
    })

    it('supports extraCollections and extraGlobals on SEO plugin', () => {
      const plugins = getPayloadOfficialPlugins({
        seo: {
          extraCollections: ['events', 'products'],
          extraGlobals: ['company-settings'],
        },
      })
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('supports transform callback on SEO plugin', () => {
      let callbackReceivedDefaults = false
      getPayloadOfficialPlugins({
        seo: (defaults) => {
          if (defaults && typeof defaults.generateTitle === 'function') {
            callbackReceivedDefaults = true
          }
          return defaults
        },
      })
      expect(callbackReceivedDefaults).toBe(true)
    })

    it('supports extraCollections on search plugin', () => {
      const plugins = getPayloadOfficialPlugins({
        search: {
          extraCollections: ['events', 'properties'],
        },
      })
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('automatically wires custom uploadCollections into S3 storage', () => {
      const plugins = getPayloadOfficialPlugins(
        {
          s3Storage: {
            extraCollections: ['custom-assets'],
          },
        },
        {
          uploadCollections: ['client-docs', { slug: 'invoices' }],
        },
      )
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('exports working S3 helpers createS3CollectionConfig and getS3FileURL', () => {
      const config = createS3CollectionConfig('custom-gallery')
      expect(config.disableLocalStorage).toBe(true)
      expect(typeof config.generateFileURL).toBe('function')

      const url = getS3FileURL('custom-gallery', { filename: 'photo.jpg' })
      expect(url).toContain('photo.jpg')
    })
  })

  describe('3rd-Party & Ecosystem Plugin Controls', () => {
    it('supports extraCollections in relatedItems', () => {
      const plugins = getOtherPlugins({
        relatedItems: {
          extraCollections: {
            articles: {
              fields: [{ name: 'title', weight: 2 }],
            },
          },
        },
      })
      expect(plugins.length).toBeGreaterThan(0)
    })

    it('supports transform callbacks in otherPlugins', () => {
      let relatedItemsTransformed = false
      getOtherPlugins({
        relatedItems: (defaults) => {
          relatedItemsTransformed = true
          return defaults
        },
      })
      expect(relatedItemsTransformed).toBe(true)
    })
  })

  describe('Reservations Plugin Controls', () => {
    it('exports defaultReservePluginOptions with core configuration', () => {
      expect(defaultReservePluginOptions.userCollection).toBe('users')
      expect(defaultReservePluginOptions.allowGuestBooking).toBe(true)
      expect(defaultReservePluginOptions.defaultBufferTime).toBe(15)
      expect(defaultReservePluginOptions.resourceTypes).toContain('doctor')
    })

    it('creates reserve plugin with customized options', () => {
      const plugin = createReservePlugin({
        defaultBufferTime: 30,
        cancellationNoticePeriod: 24,
      })
      expect(typeof plugin).toBe('function')
    })

    it('supports transform callback for reserve plugin', () => {
      let receivedDefaults = false
      const plugin = createReservePlugin((defaults) => {
        if (defaults && defaults.defaultBufferTime === 15) {
          receivedDefaults = true
        }
        return {
          ...defaults,
          defaultBufferTime: 45,
        }
      })
      expect(receivedDefaults).toBe(true)
      expect(typeof plugin).toBe('function')
    })

    it('supports polymorphic reservePlugin invocation as factory or direct plugin', () => {
      const curried = reservePlugin({ defaultBufferTime: 20 })
      expect(typeof curried).toBe('function')
    })
  })

  describe('Collection Activity & Deletion Audit Controls', () => {
    it('creates collection activity plugin with custom options', () => {
      const plugin = createCollectionActivityPlugin({
        excludeCollections: ['temp-cache'],
      })
      expect(typeof plugin).toBe('function')
    })

    it('supports polymorphic collectionActivityPlugin invocation', () => {
      const curried = collectionActivityPlugin({ excludeCollections: ['logs'] })
      expect(typeof curried).toBe('function')
    })

    it('exports trackDeletionHook', () => {
      expect(typeof trackDeletionHook).toBe('function')
    })
  })

  describe('Schema Field Generators for Collections & Globals', () => {
    it('generates complete SEO field group with seoField()', () => {
      const field = seoField({ uploadsCollection: 'custom-media' }) as any
      expect(field.name).toBe('meta')
      expect(field.type).toBe('group')
      expect(Array.isArray(field.fields)).toBe(true)
      expect(field.fields.length).toBe(5)
    })

    it('generates complete SEO tab with seoTab()', () => {
      const tab = seoTab({ uploadsCollection: 'post-media' }) as any
      expect(tab.name).toBe('meta')
      expect(Array.isArray(tab.fields)).toBe(true)
      expect(tab.fields.length).toBe(5)
    })

    it('generates individual SEO fields array with seoFields()', () => {
      const fields = seoFields({ titlePath: 'custom.title' })
      expect(fields.length).toBe(5)
    })

    it('generates parentField for nestedDocs with self-reference prevention', () => {
      const field = parentField({ relationTo: 'categories' }) as any
      expect(field.name).toBe('parent')
      expect(field.type).toBe('relationship')
      expect(field.relationTo).toBe('categories')
      expect(field.maxDepth).toBe(1)
      expect(typeof field.filterOptions).toBe('function')
      expect(field.filterOptions({ id: '123' })).toEqual({ id: { not_equals: '123' } })
    })

    it('generates breadcrumbsField for nestedDocs', () => {
      const field = breadcrumbsField() as any
      expect(field.name).toBe('breadcrumbs')
      expect(field.type).toBe('array')
      expect(field.admin?.readOnly).toBe(true)
    })

    it('exports telephoneField for phone number management', () => {
      expect(telephoneField).toBeDefined()
      expect(typeof telephoneField).toBe('function')
    })
  })

  describe('Plugin Integration Helpers', () => {
    it('defines social collection configuration with defineSocialCollection()', () => {
      const config = defineSocialCollection({
        ratings: true,
        reviews: true,
        shares: 'public',
      })
      expect(config.ratings).toBe(true)
      expect(config.reviews).toBe(true)
      expect(config.likes).toBe(true) // default merged
      expect(config.shares).toBe('public')
    })

    it('defines related items configuration with defineRelatedItemsCollection()', () => {
      const config = defineRelatedItemsCollection({
        fields: [{ name: 'title', weight: 2 }],
        recency: { field: 'createdAt', halfLifeDays: 30 },
      })
      expect(config.fields[0].name).toBe('title')
      expect(config.fields[0].weight).toBe(2)
      expect(config.recency?.halfLifeDays).toBe(30)
    })

    it('creates search beforeSync hook with createSearchBeforeSync()', () => {
      const beforeSync = createSearchBeforeSync({
        extraFields: ['summary', 'location'],
      })
      expect(typeof beforeSync).toBe('function')
    })
  })
})
