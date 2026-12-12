import { Plugin } from 'payload'
import { textToLexicalDescription } from '@/seed/migrateDescriptions'
import { payloadOfficialLocales } from './payloadOfficial.locales'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { s3Storage } from '@payloadcms/storage-s3'
import { stripePlugin } from '@payloadcms/plugin-stripe'
import { searchPlugin } from '@payloadcms/plugin-search'
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { sentryPlugin } from '@payloadcms/plugin-sentry'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import * as Sentry from '@sentry/nextjs'
import { asaasEcommerceCurrencies } from '@/ecommerce/ecommerceCurrencies'
import { revalidateRedirects, fromSmallestUnit } from '@/core'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { searchFields } from '@/search/fieldOverrides'
import { beforeSyncWithSearch } from '@/search/beforeSync'
import { Page, Post } from '@/payload-types'
import { getServerSideURL } from '@/core'
import { getRoleChecks, canAccessAdmin } from '@/core'
import { generatePreviewPath } from '@/core'
import { categoryField, tagField } from '@bunyaan/payload-categorization'
import { countryField } from '@/core'
import { validateNonNegativeNumber } from '@/core'
import { deepMerge } from '@/core/utils/deepMerge'
import { moneyFieldAccess } from '../../payments/fields/payableFields'
import { populatePricing } from '@/ecommerce/hooks/populatePricing'
import { isProductSellable } from '@/ecommerce/utils/sellable'
import {
  computeParentInventoryFromVariants,
  INFINITE_INVENTORY,
} from '../../ecommerce/utils/inventory'
import {
  filterActiveVariantsForProduct,
  formatVariantTypeAdminTitle,
  haveSameVariantTypeSet,
  rewriteVariantTypeAdminTitleWhere,
} from '../../ecommerce/utils/variantVisibility'
import {
  buildActiveVariantsWhere,
  buildVariantDuplicateBeforeValidateHook,
  buildVariantTitleBeforeChange,
  computeVariantHiddenFlag,
  syncProductVariantsVisibilityAndInventory,
  wrapVariantOptionsValidator,
} from '../../ecommerce/utils/syncVariantVisibility'
import { withPopulateProductVariantsEndpoint } from '../../ecommerce/services/populateProductVariants.service'

async function syncParentInventoryFromVariantDoc(doc: any, req: any): Promise<void> {
  try {
    const productId =
      typeof doc?.product === 'object' && doc?.product !== null ? doc.product.id : doc?.product
    if (
      !productId ||
      req?.context?.skipParentInventorySync ||
      !req?.payload
    ) {
      return
    }

    await syncProductVariantsVisibilityAndInventory({
      payload: req.payload,
      productId,
      updateParentInventory: true,
      syncVisibilityFlags: false,
    })
  } catch {
    // Non-blocking sync
  }
}

function applyMoneyFieldWriteGuard(fields: any[]): any[] {
  return fields.map((field: any) => {
    if (!field || typeof field !== 'object') return field
    const isMoneyField =
      typeof field.name === 'string' &&
      /^(priceIn|compareAtPriceIn)[A-Za-z]{3}(Enabled)?$/.test(field.name)
    const isNumericPrice =
      typeof field.name === 'string' &&
      (/^(priceIn|compareAtPriceIn)[A-Za-z]{3}$/.test(field.name) ||
        field.name === 'price' ||
        field.name === 'compareAtPrice' ||
        field.name === 'storePrice')

    let nextField = isMoneyField ? { ...field, access: moneyFieldAccess } : { ...field }
    if (isNumericPrice) {
      const isCompareAt = typeof field.name === 'string' && field.name.startsWith('compareAt')
      const code =
        typeof field.name === 'string' && /^(priceIn|compareAtPriceIn)/.test(field.name)
          ? field.name.replace(/^(priceIn|compareAtPriceIn)/, '')
          : ''
      const label = isCompareAt
        ? code
          ? `Compare-at Price in ${code}`
          : 'Compare-at Price'
        : code
          ? `Selling Price in ${code}`
          : 'Price'
      nextField = {
        ...nextField,
        min: 0,
        validate: validateNonNegativeNumber(label),
      }
    }

    if (Array.isArray(nextField.fields) && (!nextField.name || nextField.type !== 'group')) {
      nextField.fields = applyMoneyFieldWriteGuard(nextField.fields)
    } else if (nextField.type === 'group' && !nextField.name && Array.isArray(nextField.fields)) {
      nextField.fields = applyMoneyFieldWriteGuard(nextField.fields)
    }
    if (nextField.type === 'tabs' && Array.isArray(nextField.tabs)) {
      nextField.tabs = nextField.tabs.map((tab: any) =>
        Array.isArray(tab?.fields)
          ? { ...tab, fields: applyMoneyFieldWriteGuard(tab.fields) }
          : tab,
      )
    }
    return nextField
  })
}

const generateTitle: GenerateTitle<Post | Page> = ({ doc }) => {
  return doc?.title ? `${doc.title} | Payload Website Template` : 'Payload Website Template'
}

const generateURL: GenerateURL<Post | Page> = ({ doc }) => {
  const url: string = getServerSideURL()

  return doc?.slug ? `${url}/${doc.slug}` : url
}

export type RedirectsPluginOptions = Parameters<typeof redirectsPlugin>[0]
export type NestedDocsPluginOptions = Parameters<typeof nestedDocsPlugin>[0]
export type SeoPluginOptions = Parameters<typeof seoPlugin>[0]
export type FormBuilderPluginOptions = Parameters<typeof formBuilderPlugin>[0]
export type S3StoragePluginOptions = Parameters<typeof s3Storage>[0]
export type S3StorageOptions = S3StoragePluginOptions
export type SearchPluginOptions = Parameters<typeof searchPlugin>[0]
export type StripePluginOptions = Parameters<typeof stripePlugin>[0]
export type EcommercePluginOptions = Parameters<typeof ecommercePlugin>[0]
export type ImportExportPluginOptions = Parameters<typeof importExportPlugin>[0]
export type SentryPluginOptions = Parameters<typeof sentryPlugin>[0]
export type McpPluginOptions = Parameters<typeof mcpPlugin>[0]

export const redirectsPluginOptions: Parameters<typeof redirectsPlugin>[0] = {
  collections: ['pages', 'posts'],
  overrides: {
    labels: {
      singular: payloadOfficialLocales.singularRedirect,
      plural: payloadOfficialLocales.pluralRedirects,
    },
    admin: {
      group: payloadOfficialLocales.groupContent,
    },
    access: {
      admin: ({ req }) => canAccessAdmin(req.user),
      create: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      delete: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
    },
    // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
    fields: ({ defaultFields }) => {
      return defaultFields.map((field) => {
        if ('name' in field && field.name === 'from') {
          return {
            ...field,
            admin: {
              description: 'You will need to rebuild the website when changing this field.',
            },
          }
        }
        return field
      })
    },
    hooks: {
      afterChange: [revalidateRedirects],
    },
  },
}

export const nestedDocsPluginOptions: Parameters<typeof nestedDocsPlugin>[0] = {
  collections: ['categories'],
  generateURL: (docs) => docs.reduce((url, doc) => `${url}/${doc.slug}`, ''),
}

export const seoPluginOptions: Parameters<typeof seoPlugin>[0] = {
  generateTitle,
  generateURL,
}

export const formBuilderPluginOptions: Parameters<typeof formBuilderPlugin>[0] = {
  fields: {
    payment: false,
    radio: {
      fields: [
        {
          name: 'name',
          type: 'text',
          label: payloadOfficialLocales.labelName,
          required: true,
        },
        {
          name: 'label',
          type: 'text',
          label: payloadOfficialLocales.labelLabel,
          required: true,
        },
        {
          name: 'width',
          type: 'number',
          label: payloadOfficialLocales.labelWidth,
        },
        {
          name: 'defaultValue',
          type: 'text',
          label: payloadOfficialLocales.labelDefaultValue,
        },
        {
          name: 'options',
          type: 'array',
          label: payloadOfficialLocales.labelOptions,
          labels: {
            singular: payloadOfficialLocales.singularOption,
            plural: payloadOfficialLocales.pluralOptions,
          },
          fields: [
            {
              name: 'label',
              type: 'text',
              label: payloadOfficialLocales.labelLabel,
              required: true,
            },
            {
              name: 'value',
              type: 'text',
              label: payloadOfficialLocales.labelValue,
              required: true,
            },
          ],
        },
        {
          name: 'required',
          type: 'checkbox',
          label: payloadOfficialLocales.labelRequired,
        },
      ],
    },
    date: {
      fields: [
        {
          name: 'name',
          type: 'text',
          label: payloadOfficialLocales.labelName,
          required: true,
        },
        {
          name: 'label',
          type: 'text',
          label: payloadOfficialLocales.labelLabel,
          required: true,
        },
        {
          name: 'width',
          type: 'number',
          label: payloadOfficialLocales.labelWidth,
        },
        {
          name: 'defaultValue',
          type: 'text',
          label: payloadOfficialLocales.labelDefaultValue1,
        },
        {
          name: 'required',
          type: 'checkbox',
          label: payloadOfficialLocales.labelRequired,
        },
      ],
    },
  },
  formOverrides: {
    labels: {
      singular: payloadOfficialLocales.singularForm,
      plural: payloadOfficialLocales.pluralForms,
    },
    admin: {
      group: payloadOfficialLocales.groupForms,
    },
    access: {
      admin: ({ req }) => canAccessAdmin(req.user),
      create: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      delete: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
    },
    fields: ({ defaultFields }) => {
      const mapped = defaultFields.map((field) => {
        if ('name' in field && field.name === 'title') {
          return {
            ...field,
            localized: true,
          }
        }
        if ('name' in field && field.name === 'confirmationMessage') {
          return {
            ...field,
            editor: lexicalEditor({
              features: ({ rootFeatures }) => {
                return [
                  ...rootFeatures,
                  FixedToolbarFeature(),
                  HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
                ]
              },
            }),
          }
        }
        return field
      })

      return [
        ...mapped,
        categoryField({
          rootSlug: 'forms',
          name: 'categories',
          hasMany: true,
          label: { en: 'Form Categories', ar: 'تصنيفات النماذج' },
          admin: {
            position: 'sidebar',
          },
        }),
      ]
    },
  },
  formSubmissionOverrides: {
    labels: {
      singular: payloadOfficialLocales.singularFormSubmission,
      plural: payloadOfficialLocales.pluralFormSubmissions,
    },
    admin: {
      group: payloadOfficialLocales.groupForms,
    },
    access: {
      admin: ({ req }) => canAccessAdmin(req.user),
      create: () => true,
      read: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      delete: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
}

const hasS3Keys = !!(
  process.env.S3_BUCKET_NAME &&
  process.env.S3_ENDPOINT &&
  (process.env.S3_ACCESS_KEY || process.env.S3_KEY) &&
  (process.env.S3_SECRET_KEY || process.env.S3_SECRET_ACCESS_KEY || process.env.S3_SECRET)
)

const s3PublicUrl = (process.env.NEXT_PUBLIC_S3_URL || process.env.S3_PUBLIC_URL || '')
  .trim()
  .replace(/\/$/, '')

export const getS3FileURL = (
  collectionSlug: string,
  args: { filename: string; prefix?: string },
): string => {
  if (s3PublicUrl) {
    const cleanPrefix = args.prefix ? args.prefix.replace(/^\//, '').replace(/\/$/, '') + '/' : ''
    return `${s3PublicUrl}/${cleanPrefix}${args.filename}`
  }
  return `/api/${collectionSlug}/file/${args.filename}`
}

export interface S3CollectionOptions {
  prefix?: string
  disableLocalStorage?: boolean
  generateFileURL?: (args: { filename: string; prefix?: string }) => string
}

export const createS3CollectionConfig = (
  collectionSlug: string,
  options: S3CollectionOptions = {},
) => ({
  prefix:
    options.prefix ??
    (process.env.NODE_ENV === 'development' ? `dev/${collectionSlug}/` : `${collectionSlug}/`),
  disableLocalStorage: options.disableLocalStorage ?? true,
  generateFileURL: options.generateFileURL ?? ((args: any) => getS3FileURL(collectionSlug, args)),
})

export const s3StoragePluginOptions: Parameters<typeof s3Storage>[0] = {
  enabled: hasS3Keys,
  collections: {
    'page-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/page-media/' : 'page-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('page-media', args),
    },
    'post-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/post-media/' : 'post-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('post-media', args),
    },
    'contact-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/contact-media/' : 'contact-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('contact-media', args),
    },
    'profile-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/profile-media/' : 'profile-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('profile-media', args),
    },
    'richtext-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/richtext-media/' : 'richtext-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('richtext-media', args),
    },
    'icon-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/icon-media/' : 'icon-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('icon-media', args),
    },
    'badge-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/badge-media/' : 'badge-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('badge-media', args),
    },
    'review-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/review-media/' : 'review-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('review-media', args),
    },
    'service-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/service-media/' : 'service-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('service-media', args),
    },
    'product-media': {
      prefix: process.env.NODE_ENV === 'development' ? 'dev/product-media/' : 'product-media/',
      disableLocalStorage: true,
      generateFileURL: (args) => getS3FileURL('product-media', args),
    },
  },
  bucket: process.env.S3_BUCKET_NAME || '',
  config: {
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY || process.env.S3_KEY || '',
      secretAccessKey:
        process.env.S3_SECRET_KEY ||
        process.env.S3_SECRET_ACCESS_KEY ||
        process.env.S3_SECRET ||
        '',
    },
    region: process.env.S3_REGION || 'auto',
    endpoint: process.env.S3_ENDPOINT || '',
  },
}

export const searchPluginOptions: Parameters<typeof searchPlugin>[0] = {
  collections: ['pages', 'posts', 'products', 'services'],
  beforeSync: beforeSyncWithSearch,
  skipSync: ({ collectionSlug, doc }) => collectionSlug === 'products' && !isProductSellable(doc),
  searchOverrides: {
    labels: {
      singular: payloadOfficialLocales.singularSearchResult,
      plural: payloadOfficialLocales.pluralSearchResults,
    },
    admin: {
      group: payloadOfficialLocales.groupForms,
    },
    fields: ({ defaultFields }) => {
      return [...defaultFields, ...searchFields]
    },
  },
}

export const stripePluginOptions: Parameters<typeof stripePlugin>[0] = {
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  isTestKey: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ?? true,
  logs: false,
}

function stripBrokenPriceInput(fields: any[]): any[] {
  return fields.map((field) => {
    const f = { ...field }
    if (f.admin?.components?.Field) {
      const fieldPath = String(f.admin.components.Field.path || f.admin.components.Field)
      if (fieldPath.includes('PriceInput')) {
        const { Field: _f, ...restComponents } = f.admin.components
        f.admin = {
          ...f.admin,
          components: Object.keys(restComponents).length > 0 ? restComponents : undefined,
        }
      }
    }
    if (Array.isArray(f.fields)) {
      f.fields = stripBrokenPriceInput(f.fields)
    }
    if (Array.isArray(f.tabs)) {
      f.tabs = f.tabs.map((tab: any) => ({
        ...tab,
        fields: Array.isArray(tab.fields) ? stripBrokenPriceInput(tab.fields) : tab.fields,
      }))
    }
    return f
  })
}

export const createEcommercePluginOptions = (
  configuredCurrency?: string,
): Parameters<typeof ecommercePlugin>[0] => {
  const defaultCurrency = (
    configuredCurrency ||
    process.env['ASAAS_DEFAULT_CURRENCY'] ||
    process.env['DEFAULT_CURRENCY'] ||
    'GBP'
  ).toUpperCase()

  const sortedEcommerceCurrencies = [
    ...asaasEcommerceCurrencies.filter((c) => c.code.toUpperCase() === defaultCurrency),
    ...asaasEcommerceCurrencies.filter((c) => c.code.toUpperCase() !== defaultCurrency),
  ]

  return {
    access: {
      adminOnlyFieldAccess: ({ req: { user } }: any) =>
        Boolean(user && getRoleChecks().isAdmin(user)),
      adminOrPublishedStatus: ({ req: { user } }) => {
        if (user && (getRoleChecks().isAdmin(user) || getRoleChecks().isEditor(user))) return true
        return { _status: { equals: 'published' } }
      },
      isAdmin: ({ req: { user } }) =>
        Boolean(user && (getRoleChecks().isAdmin(user) || getRoleChecks().isEditor(user))),
      isAuthenticated: ({ req: { user } }) => Boolean(user),
      isCustomer: ({ req: { user } }) =>
        Boolean(
          user &&
          (getRoleChecks().isMember(user) ||
            (!getRoleChecks().isAdmin(user) && !getRoleChecks().isEditor(user))),
        ),
      isDocumentOwner: ({ req: { user } }) => {
        if (!user) return false
        if (getRoleChecks().isAdmin(user) || getRoleChecks().isEditor(user)) return true
        return { customer: { equals: user.id } }
      },
    },
    customers: {
      slug: 'users',
    },
    currencies: {
      /**
       * Static build-time default used by the Payload eCommerce plugin for schema
       * generation and admin UI field labels.
       *
       * ⚠️  THIS IS NOT THE RUNTIME ACTIVE CURRENCY.
       *
       * The platform's active default currency is dynamically resolved from the
       * `settings` global at runtime via:
       *   - `getActiveCurrency()`              — in Next.js Server Components / Actions
       *   - `getActiveCurrencyFromPayload(p)`  — in Payload hooks / services
       *
       * To align this schema default with your primary currency without a database
       * call at startup, set the `ASAAS_DEFAULT_CURRENCY` environment variable in
       * your hosting environment (e.g. Dokploy → Environment Variables):
       *
       *   ASAAS_DEFAULT_CURRENCY=SAR
       *
       * This variable must be an uppercase ISO 4217 code that exists in
       * `asaasEcommerceCurrencies`. It defaults to 'USD' if unset.
       */
      defaultCurrency,
      supportedCurrencies: sortedEcommerceCurrencies,
    },
    inventory: true,
    products: {
      variants: {
        variantsCollectionOverride: ({ defaultCollection }) => {
          const { versions: _removedVersions, trash: _removedTrash, ...restDefault } =
            defaultCollection as any
          return {
            ...restDefault,
            trash: false,
            access: {
              ...(defaultCollection.access || {}),
              // Variations do not publish independently; their live visibility is governed by the parent product.
              read: () => true,
            },
            hooks: {
            ...(defaultCollection.hooks || {}),
            beforeOperation: [
              ...((defaultCollection.hooks as any)?.beforeOperation || []),
              ({ args }: any) => {
                if (args?.req?.context && args?.autosave) {
                  args.req.context.isVariantAutosave = true
                }
                return args
              },
            ],
            beforeValidate: [
              ...((defaultCollection.hooks as any)?.beforeValidate || []),
              buildVariantDuplicateBeforeValidateHook({
                productsSlug: 'products',
                variantsSlug: 'variants',
                variantOptionsSlug: 'variantOptions',
              }),
            ],
            beforeChange: [
              buildVariantTitleBeforeChange({
                productsSlug: 'products',
                variantOptionsSlug: 'variantOptions',
              }),
              async ({ data, originalDoc, req, context }: any) => {
                if (!data || typeof data !== 'object') return data
                if (
                  context?.syncingVariantVisibility ||
                  req?.context?.syncingVariantVisibility
                ) {
                  return data
                }
                const productId =
                  typeof (data.product ?? originalDoc?.product) === 'object' &&
                  (data.product ?? originalDoc?.product) !== null
                    ? (data.product ?? originalDoc?.product).id
                    : (data.product ?? originalDoc?.product)
                const options = data.options ?? originalDoc?.options
                if (productId && Array.isArray(options) && req?.payload) {
                  data.hiddenByVariantTypes = await computeVariantHiddenFlag({
                    payload: req.payload,
                    productId,
                    options,
                  })
                }
                return data
              },
            ],
            afterRead: [...((defaultCollection.hooks as any)?.afterRead || []), populatePricing],
            afterChange: [
              ...((defaultCollection.hooks as any)?.afterChange || []),
              async ({ doc, req }: any) => {
                await syncParentInventoryFromVariantDoc(doc, req)
              },
            ],
            afterDelete: [
              ...((defaultCollection.hooks as any)?.afterDelete || []),
              async ({ doc, req }: any) => {
                await syncParentInventoryFromVariantDoc(doc, req)
              },
            ],
          },
          admin: {
            ...defaultCollection.admin,
            hidden: true,
          },
          fields: [
            {
              name: 'hiddenByVariantTypes',
              type: 'checkbox',
              defaultValue: false,
              index: true,
              admin: {
                hidden: true,
                readOnly: true,
              },
            },
            {
              name: 'image',
              type: 'upload',
              relationTo: 'product-media',
              label: 'Variation Image',
              admin: {
                description: 'Image displayed when this variation is selected on the storefront.',
              },
            },
            {
              name: 'pricing',
              type: 'json',
              admin: {
                hidden: true,
                readOnly: true,
              },
            },
            ...applyMoneyFieldWriteGuard(
              defaultCollection.fields.map((field: any) => {
                if (field.name === 'inventory') {
                  return {
                    ...field,
                    defaultValue: INFINITE_INVENTORY,
                    min: INFINITE_INVENTORY,
                    admin: {
                      ...field.admin,
                      description:
                        'Use -1 for infinite stock, 0 for out of stock, or a positive number for available stock.',
                    },
                  }
                }
                if (field.name === 'product') {
                  return {
                    ...field,
                    admin: {
                      ...field.admin,
                      readOnly: false,
                    },
                  }
                }
                if (field.name === 'options') {
                  return {
                    ...field,
                    validate: wrapVariantOptionsValidator(),
                    admin: {
                      ...field.admin,
                      components: {
                        Field:
                          '@bunyaan/asaas/admin/VariantOptionsSelector#VariantOptionsSelector',
                      },
                    },
                  }
                }
                return field
              }),
            ),
          ],
        }
        },
        variantTypesCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          forceSelect: {
            ...((defaultCollection as any).forceSelect || {}),
            label: true,
            name: true,
          },
          hooks: {
            ...(defaultCollection.hooks || {}),
            beforeOperation: [
              ...((defaultCollection.hooks as any)?.beforeOperation || []),
              ({ args, operation }: any) => {
                if (operation === 'read' && args?.where) {
                  args.where = rewriteVariantTypeAdminTitleWhere(args.where)
                }
                return args
              },
            ],
            beforeChange: [
              ...((defaultCollection.hooks as any)?.beforeChange || []),
              ({ data, originalDoc }: any) => {
                if (!data || typeof data !== 'object') return data
                const label = data.label ?? originalDoc?.label
                const name = data.name ?? originalDoc?.name
                data.adminTitle = formatVariantTypeAdminTitle(label, name)
                return data
              },
            ],
            afterRead: [
              ...((defaultCollection.hooks as any)?.afterRead || []),
              ({ doc }: any) => {
                if (doc && typeof doc === 'object') {
                  const formatted = formatVariantTypeAdminTitle(doc.label, doc.name)
                  if (formatted && doc.adminTitle !== formatted) {
                    doc.adminTitle = formatted
                  }
                }
                return doc
              },
            ],
          },
          admin: {
            ...defaultCollection.admin,
            group: payloadOfficialLocales.groupEcommerce,
            useAsTitle: 'adminTitle',
            defaultColumns: ['label', 'name', 'displayType', 'updatedAt'],
            description:
              'Define product attributes (e.g., Size, Color, Material) and manage their available options (e.g., Small, Medium, Large) directly in one place.',
          },
          fields: [
            ...defaultCollection.fields.map((field: any) => {
              if (field.name === 'label') {
                return {
                  ...field,
                  label: 'Attribute Name (Label)',
                  admin: {
                    ...field.admin,
                    description:
                      'Customer-facing attribute name (e.g., "Size", "Color", "Material").',
                  },
                }
              }
              if (field.name === 'name') {
                return {
                  ...field,
                  label: 'Slug / Key',
                  admin: {
                    ...field.admin,
                    description:
                      'Machine identifier (e.g., "size", "color"). Auto-generated from attribute name if left blank.',
                  },
                  hooks: {
                    ...field.hooks,
                    beforeValidate: [
                      ({ value, data }: any) => {
                        if (!value && data?.label) {
                          return data.label
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, '')
                        }
                        return value
                      },
                      ...(field.hooks?.beforeValidate || []),
                    ],
                  },
                }
              }
              if (field.name === 'options') {
                return {
                  ...field,
                  label: 'Attribute Options',
                  orderable: true,
                  defaultSort: '_variantOptions_options_order',
                  defaultLimit: 500,
                  admin: {
                    ...field.admin,
                    components: {
                      ...field.admin?.components,
                      Field: '@bunyaan/asaas/admin/VariantTypeOptionsField#VariantTypeOptionsField',
                    },
                    description:
                      'Available values for this attribute (e.g., Small, Medium, Large). Drag and drop rows here to control their display order in product variations and on the storefront.',
                  },
                }
              }
              return field
            }),
            {
              name: 'displayType',
              type: 'select',
              defaultValue: 'text',
              label: { en: 'Swatch Display Type', ar: 'نوع عرض الخيارات' },
              options: [
                { label: { en: 'Text Buttons', ar: 'أزرار نصية' }, value: 'text' },
                { label: { en: 'Color Swatch', ar: 'عينة لون' }, value: 'color' },
                { label: { en: 'Image Swatch', ar: 'عينة صورة' }, value: 'image' },
                { label: { en: 'Size Pills', ar: 'أقراص المقاس' }, value: 'size' },
                { label: { en: 'Number', ar: 'رقمي' }, value: 'number' },
                { label: { en: 'Dropdown', ar: 'قائمة منسدلة' }, value: 'dropdown' },
              ],
              admin: {
                description:
                  "How this attribute's options are displayed to customers on the product page (e.g. colour circles, size pills, text buttons).",
              },
            },
            {
              name: 'adminTitle',
              type: 'text',
              index: true,
              admin: {
                hidden: true,
                readOnly: true,
                disableListColumn: true,
                disableListFilter: true,
              },
            },
          ],
        }),
        variantOptionsCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          defaultSort: '_variantOptions_options_order',
          admin: {
            ...defaultCollection.admin,
            hidden: true,
            useAsTitle: 'label',
            defaultColumns: ['label', 'value', 'variantType', 'colorValue', 'updatedAt'],
          },
          fields: [
            ...defaultCollection.fields.map((field: any) => {
              if (field.name === 'variantType') {
                return {
                  ...field,
                  label: 'Variant Type',
                  admin: {
                    ...field.admin,
                    readOnly: false,
                    description:
                      'Select the parent Variant Type (e.g., "Size", "Color") this option belongs to.',
                  },
                }
              }
              if (field.name === 'label') {
                return {
                  ...field,
                  label: 'Display Label',
                  admin: {
                    ...field.admin,
                    description:
                      'The customer-facing option name (e.g., "Small", "Large", "Red", "Navy Blue").',
                  },
                }
              }
              if (field.name === 'value') {
                return {
                  ...field,
                  label: 'Value / Slug',
                  admin: {
                    ...field.admin,
                    description:
                      'The machine-readable value (e.g., "s", "l", "red"). Auto-generated from label if left blank.',
                  },
                  hooks: {
                    ...field.hooks,
                    beforeValidate: [
                      ({ value, data }: any) => {
                        if (!value && data?.label) {
                          return data.label
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, '')
                        }
                        return value
                      },
                      ...(field.hooks?.beforeValidate || []),
                    ],
                  },
                }
              }
              return field
            }),
            {
              name: 'colorValue',
              type: 'text',
              label: { en: 'Color Hex Code', ar: 'رمز اللون' },
              admin: {
                description:
                  'Hex color code for color swatch display (e.g. #FF5733). Only used when the parent attribute display type is "Color Swatch".',
                components: {
                  Field: '@bunyaan/asaas/admin/ColorValueField',
                },
              },
            },
            {
              name: 'swatchImage',
              type: 'upload',
              relationTo: 'product-media' as any,
              label: { en: 'Swatch Image', ar: 'صورة العينة' },
              admin: {
                description:
                  'Small image used as a swatch (recommended: 48x48 px). Only used when the parent attribute display type is "Image Swatch".',
              },
            },
          ],
        }),
      },
      productsCollectionOverride: ({ defaultCollection }) => {
        const productCurrencyForceSelect: Record<string, true> = {
          sellThisProduct: true,
          enableVariants: true,
          shippable: true,
          shippingRule: true,
          pageTemplate: true,
          isSubscription: true,
          subscriptionInterval: true,
        }
        for (const cur of asaasEcommerceCurrencies) {
          const code = cur.code.toUpperCase()
          productCurrencyForceSelect[`priceIn${code}`] = true
          productCurrencyForceSelect[`compareAtPriceIn${code}`] = true
          productCurrencyForceSelect[`priceIn${code}Enabled`] = true
        }

        return {
          ...defaultCollection,
          endpoints: withPopulateProductVariantsEndpoint(defaultCollection).endpoints,
          hooks: {
            ...(defaultCollection.hooks || {}),
            afterRead: [...((defaultCollection.hooks as any)?.afterRead || []), populatePricing],
            beforeChange: [
              ...((defaultCollection.hooks as any)?.beforeChange || []),
              async ({ data, originalDoc, operation, req, context }: any) => {
                if (!data || typeof data !== 'object') return data
                if (
                  operation === 'create' &&
                  (data.inventory === undefined || data.inventory === null)
                ) {
                  data.inventory = INFINITE_INVENTORY
                }
                if (context?.syncingVariantInventory || req?.context?.syncingVariantInventory) {
                  return data
                }
                const enableVariants = Boolean(data?.enableVariants ?? originalDoc?.enableVariants)
                const productId = originalDoc?.id ?? data?.id
                if (enableVariants && productId && req?.payload) {
                  const variantsRes = await req.payload
                    .find({
                      collection: 'variants' as any,
                      where: buildActiveVariantsWhere(
                        req.payload,
                        [{ product: { equals: productId } }],
                        'variants',
                      ),
                      pagination: false,
                      limit: 0,
                      depth: 1,
                      draft: true,
                      overrideAccess: true,
                    })
                    .catch(() => null)
                  const rawDocs = variantsRes?.docs ?? []
                  const effectiveVariantTypes = data?.variantTypes ?? originalDoc?.variantTypes
                  const activeDocs = filterActiveVariantsForProduct(rawDocs, effectiveVariantTypes)
                  data.inventory = computeParentInventoryFromVariants(activeDocs)
                }
                return data
              },
            ],
            afterChange: [
              ...((defaultCollection.hooks as any)?.afterChange || []),
              async ({ doc, previousDoc, operation, req, context }: any) => {
                if (
                  !doc?.id ||
                  !req?.payload ||
                  context?.skipVariantVisibilitySync ||
                  req?.context?.skipVariantVisibilitySync
                ) {
                  return doc
                }
                const variantTypesChanged =
                  operation === 'update' &&
                  !haveSameVariantTypeSet(doc?.variantTypes, previousDoc?.variantTypes)
                const enableVariantsChanged =
                  operation === 'update' &&
                  Boolean(doc?.enableVariants) !== Boolean(previousDoc?.enableVariants)

                if (variantTypesChanged || enableVariantsChanged) {
                  await syncProductVariantsVisibilityAndInventory({
                    payload: req.payload,
                    productDoc: doc,
                    updateParentInventory: true,
                    syncVisibilityFlags: true,
                  }).catch(() => null)
                }

                // Remove stale search index entries immediately when selling is toggled off
                if (
                  doc?.id &&
                  !isProductSellable(doc) &&
                  req?.payload &&
                  (req.payload.collections as any)?.search
                ) {
                  await req.payload
                    .delete({
                      collection: 'search' as any,
                      where: {
                        and: [
                          { 'doc.relationTo': { equals: 'products' } },
                          { 'doc.value': { equals: doc.id } },
                        ],
                      },
                      depth: 0,
                      overrideAccess: true,
                      req,
                    })
                    .catch(() => null)
                }

                return doc
              },
            ],
          },
          forceSelect: {
            ...((defaultCollection as any).forceSelect || {}),
            ...productCurrencyForceSelect,
          },
          admin: {
            ...defaultCollection.admin,
            useAsTitle: 'title',
            defaultColumns: [
              'thumbnail',
              'title',
              'storePrice',
              'categories',
              'inventory',
              'sellThisProduct',
              '_status',
              'updatedAt',
            ],
            group: payloadOfficialLocales.groupEcommerce,
            preview: (data, { req }) =>
              generatePreviewPath({
                slug: (data?.slug || data?.id) as string,
                collection: 'products',
                req,
              }),
            components: {
              ...defaultCollection.admin?.components,
              beforeListTable: ['@bunyaan/asaas/admin/ProductsListActions#ProductsListActions'],
            },
          },
          fields: [
            {
              name: 'pricing',
              type: 'json',
              admin: {
                hidden: true,
                readOnly: true,
              },
            },
            {
              name: 'sellThisProduct',
              type: 'checkbox',
              defaultValue: true,
              index: true,
              label: {
                en: 'Sell This Product',
                ar: 'بيع هذا المنتج',
              },
              admin: {
                description: {
                  en: 'Turn off to hide this product from the store, show 404 on its product page, and disable selling it.',
                  ar: 'قم بإيقافه لإخفاء هذا المنتج من المتجر، وإظهار صفحة 404 لرابطه، وإيقاف بيعه.',
                },
                components: {
                  Field:
                    '@bunyaan/asaas/admin/SellThisProductToggleField#SellThisProductToggleField',
                  Cell: '@bunyaan/asaas/admin/SellThisProductToggleField#SellThisProductCell',
                },
              },
            },
            {
              name: 'storePrice',
              type: 'ui',
              label: { en: 'Price', ar: 'السعر' },
              admin: {
                disableListColumn: false,
                components: {
                  Field: '@bunyaan/asaas/admin/ProductPriceCell#ProductPriceSummaryField',
                  Cell: '@bunyaan/asaas/admin/ProductPriceCell#ProductPriceCell',
                },
              },
            },
            {
              name: 'title',
              type: 'text',
              required: true,
              label: 'Product Name',
              admin: {
                components: {
                  Cell: '@bunyaan/asaas/admin/ProductTitleCell#ProductTitleCell',
                },
              },
            },
            {
              name: 'slug',
              type: 'text',
              index: true,
              label: 'Slug',
              admin: {
                position: 'sidebar',
              },
              hooks: {
                beforeValidate: [
                  ({ value, data }: any) => {
                    if (!value && data?.title) {
                      return data.title
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-+|-+$/g, '')
                    }
                    return value
                  },
                ],
              },
            },
            {
              name: 'shortDescription',
              type: 'textarea',
              label: 'Short Description',
              admin: {
                description:
                  'A concise summary displayed below the product title on the product detail page and cards.',
              },
            },
            {
              name: 'pageTemplate',
              type: 'relationship',
              relationTo: 'page-templates' as any,
              label: {
                en: 'Page Template',
                ar: 'قالب الصفحة',
              },
              admin: {
                position: 'sidebar',
                description: {
                  en: 'Select a custom page template for this product. If left blank, the default product template will be used.',
                  ar: 'اختر قالباً مخصصاً لهذا المنتج. في حال تركه فارغاً، سيتم استخدام القالب الافتراضي للمنتجات تلقائياً.',
                },
              },
              filterOptions: {
                collectionSlug: {
                  in: ['products', 'Products'],
                },
              },
            },
            {
              name: 'description',
              type: 'richText',
              label: 'Description',
              hooks: {
                afterRead: [
                  ({ value }) => {
                    if (typeof value === 'string') {
                      return value.trim() ? textToLexicalDescription(value) : undefined
                    }
                    return value
                  },
                ],
              },
            },
            categoryField({
              rootSlug: 'products',
              name: 'categories',
              hasMany: true,
              label: 'Categories',
              admin: {
                position: 'sidebar',
              },
            }),
            tagField({
              name: 'tags',
              label: 'Tags',
              admin: {
                position: 'sidebar',
              },
            }),
            {
              name: 'thumbnail',
              type: 'upload',
              relationTo: 'product-media',
              label: 'Product Thumbnail',
              admin: {
                components: {
                  Cell: '@bunyaan/asaas/admin/ProductThumbnailCell#ProductThumbnailCell',
                },
              },
            },
            {
              name: 'gallery',
              type: 'upload',
              relationTo: 'product-media',
              hasMany: true,
              label: 'Product Gallery',
            },
            {
              type: 'collapsible',
              label: {
                en: 'Subscription & Recurring Billing',
                ar: 'الاشتراك والفوترة الدورية',
              },
              admin: {
                position: 'sidebar',
                initCollapsed: false,
              },
              fields: [
                {
                  name: 'isSubscription',
                  type: 'checkbox',
                  defaultValue: false,
                  label: {
                    en: 'Sell as Subscription',
                    ar: 'بيع كمنتج اشتراك دوري',
                  },
                  admin: {
                    description: {
                      en: 'Enable recurring billing for this product.',
                      ar: 'تفعيل الفوترة الدورية التلقائية لهذا المنتج.',
                    },
                  },
                },
                {
                  name: 'subscriptionInterval',
                  type: 'select',
                  defaultValue: 'month',
                  label: {
                    en: 'Billing Interval',
                    ar: 'دورة الفوترة',
                  },
                  admin: {
                    condition: (data: any) => Boolean(data?.isSubscription),
                    description: {
                      en: 'Cadence at which the customer will be automatically renewed.',
                      ar: 'الفترة الزمنية التي سيتم تجديد اشتراك العميل تلقائياً عندها.',
                    },
                  },
                  options: [
                    { label: { en: 'Weekly', ar: 'أسبوعي' }, value: 'week' },
                    { label: { en: 'Monthly', ar: 'شهري' }, value: 'month' },
                    { label: { en: 'Yearly', ar: 'سنوي' }, value: 'year' },
                  ],
                },
              ],
            },
            {
              type: 'collapsible',
              label: 'Shipping & Delivery Rules',
              admin: {
                position: 'sidebar',
                initCollapsed: false,
              },
              fields: [
                {
                  name: 'shippable',
                  type: 'checkbox',
                  defaultValue: true,
                  label: {
                    en: 'Shippable Product (Requires Physical Delivery)',
                    ar: 'منتج قابل للشحن (يتطلب توصيلاً فعلياً)',
                  },
                  admin: {
                    description: {
                      en: 'Uncheck if this is a digital or downloadable product that does not require shipping.',
                      ar: 'ألغِ التحديد إذا كان هذا المنتج رقمياً أو لا يتطلب توصيلاً فعلياً.',
                    },
                  },
                },
                {
                  name: 'shippingRule',
                  type: 'select',
                  defaultValue: 'all',
                  label: 'Shipping Requirement',
                  admin: {
                    condition: (data: any) => data?.shippable !== false,
                  },
                  options: [
                    { label: 'Standard (All Active Shipping Zones)', value: 'all' },
                    { label: 'Custom Specific Shipping Zones', value: 'custom' },
                    { label: 'Excluded from All Shipping', value: 'excluded' },
                    { label: 'Digital / No Delivery Required', value: 'digital' },
                  ],
                },
                {
                  name: 'allowedShippingZones',
                  type: 'relationship',
                  relationTo: 'shipping-zones',
                  hasMany: true,
                  label: 'Allowed Shipping Zones',
                  admin: {
                    condition: (data: any) =>
                      data?.shippable !== false && data?.shippingRule === 'custom',
                    description: 'Select which shipping zones are allowed for this product.',
                  },
                },
                {
                  name: 'excludedShippingZones',
                  type: 'relationship',
                  relationTo: 'shipping-zones',
                  hasMany: true,
                  label: 'Excluded Shipping Zones',
                  admin: {
                    condition: (data: any) =>
                      data?.shippable !== false &&
                      data?.shippingRule !== 'digital' &&
                      data?.shippingRule !== 'excluded',
                    description:
                      'Select shipping zones that are excluded for this product (cannot be delivered to these zones).',
                  },
                },
                {
                  name: 'hasSpecialDelivery',
                  type: 'checkbox',
                  defaultValue: false,
                  label: 'Special Delivery Method / Pricing',
                  admin: {
                    condition: (data: any) =>
                      data?.shippable !== false &&
                      data?.shippingRule !== 'digital' &&
                      data?.shippingRule !== 'excluded',
                    description:
                      'Enable to configure an exclusive or special delivery method/rate for this product.',
                  },
                },
                {
                  name: 'specialDeliveryType',
                  type: 'select',
                  defaultValue: 'free',
                  label: 'Special Delivery Pricing Type',
                  admin: {
                    condition: (data: any) => Boolean(data?.hasSpecialDelivery),
                  },
                  options: [
                    { label: 'Free Delivery (Special Offer / Complimentary)', value: 'free' },
                    { label: 'Fixed Price Delivery (Flat Fee for this Product)', value: 'fixed' },
                  ],
                },
                {
                  name: 'specialDeliveryTitle',
                  type: 'text',
                  label: 'Special Delivery Title',
                  admin: {
                    condition: (data: any) => Boolean(data?.hasSpecialDelivery),
                    description:
                      'e.g. Free Home Delivery, White Glove Courier, Heavy Cargo Handling',
                  },
                },
                {
                  name: 'specialDeliveryPrice',
                  type: 'number',
                  label: 'Special Delivery Fee (in primary currency)',
                  admin: {
                    condition: (data: any) =>
                      Boolean(data?.hasSpecialDelivery) && data?.specialDeliveryType === 'fixed',
                    description: 'Fixed delivery price charged for this product.',
                  },
                },
                {
                  name: 'specialDeliveryDays',
                  type: 'text',
                  label: 'Estimated Delivery Days',
                  admin: {
                    condition: (data: any) => Boolean(data?.hasSpecialDelivery),
                    description: 'e.g. 1-2 business days, Same Day',
                  },
                },
                {
                  name: 'specialDeliveryDescription',
                  type: 'text',
                  label: 'Special Delivery Description',
                  admin: {
                    condition: (data: any) => Boolean(data?.hasSpecialDelivery),
                    description: 'Optional details shown to customers about this delivery method.',
                  },
                },
                {
                  name: 'specialDeliveryExclusive',
                  type: 'checkbox',
                  defaultValue: false,
                  label: 'Exclusive Delivery Method',
                  admin: {
                    condition: (data: any) => Boolean(data?.hasSpecialDelivery),
                    description:
                      'When checked, ONLY this delivery method is available for this product (replaces standard zone rates).',
                  },
                },
              ],
            },
            ...(() => {
              let noticeInserted = false
              return defaultCollection.fields.flatMap((field: any) => {
                if (field.name === 'inventory') {
                  return [
                    {
                      ...field,
                      defaultValue: INFINITE_INVENTORY,
                      min: INFINITE_INVENTORY,
                      admin: {
                        ...field.admin,
                        condition: undefined,
                        description:
                          'Use -1 for infinite stock, 0 for out of stock, or a positive number for available stock. Read-only sum when variations are enabled.',
                        components: {
                          ...field.admin?.components,
                          Field: '@bunyaan/asaas/admin/ProductPriceCell#ProductInventoryField',
                        },
                      },
                    },
                  ]
                }
                if (field.name === 'enableVariants') {
                  return [
                    {
                      ...field,
                      label: 'Enable Product Variants',
                      admin: {
                        ...field.admin,
                        description:
                          'Check this if the product comes in multiple options (e.g., Size, Color). Variations and pricing are configured directly below.',
                      },
                    },
                  ]
                }
                if (field.name === 'variantTypes') {
                  return [
                    {
                      ...field,
                      label: 'Select Product Attributes (Variant Types)',
                      admin: {
                        ...field.admin,
                        description:
                          'Choose which attributes apply to this product (e.g., Size, Color).',
                      },
                    },
                  ]
                }
                if (field.name === 'variants') {
                  return [
                    {
                      ...field,
                      label: 'Product Variations & SKUs',
                      defaultLimit: 500,
                      where: { hiddenByVariantTypes: { not_equals: true } },
                      admin: {
                        ...field.admin,
                        description:
                          'Manage specific variation combinations, stock levels, and pricing directly for this product.',
                        components: {
                          ...field.admin?.components,
                          Field: '@bunyaan/asaas/admin/ProductVariantsField#ProductVariantsField',
                        },
                      },
                    },
                  ]
                }
                if (
                  field.type === 'group' &&
                  Array.isArray(field.fields) &&
                  field.fields[0]?.type === 'row'
                ) {
                  const rowFields = field.fields[0].fields
                  const enabledCheckbox = rowFields?.find(
                    (f: any) => typeof f.name === 'string' && f.name.endsWith('Enabled'),
                  )
                  const sellingPriceField = rowFields?.find(
                    (f: any) =>
                      typeof f.name === 'string' &&
                      f.name.startsWith('priceIn') &&
                      !f.name.endsWith('Enabled'),
                  )

                  if (enabledCheckbox && sellingPriceField) {
                    const code = enabledCheckbox.name.replace(/^priceIn|Enabled$/g, '')
                    const currency = asaasEcommerceCurrencies.find(
                      (c: any) => c.code.toUpperCase() === code.toUpperCase(),
                    )

                    if (currency) {
                      const currenciesConfig = {
                        defaultCurrency,
                        supportedCurrencies: sortedEcommerceCurrencies,
                      }
                      const compareAtFieldName = `compareAtPriceIn${currency.code}`
                      const isEnabledPath = `${enabledCheckbox.name}`

                      const enhancedSellingPrice = {
                        ...sellingPriceField,
                        min: 0,
                        validate: validateNonNegativeNumber(`Selling Price in ${currency.code}`),
                        label: `Selling Price in ${currency.code} (${currency.symbol})`,
                        access: moneyFieldAccess,
                        admin: {
                          ...sellingPriceField.admin,
                          width: '42%',
                          description: `Active price charged to customers (${currency.symbol})`,
                          condition: (_: any, siblingData: any) =>
                            Boolean(siblingData?.[isEnabledPath]),
                        },
                      }

                      const compareAtPriceField = {
                        name: compareAtFieldName,
                        type: 'number',
                        min: 0,
                        validate: validateNonNegativeNumber(`Compare-at Price in ${currency.code}`),
                        label: `Original / List Price in ${currency.code} (${currency.symbol})`,
                        access: moneyFieldAccess,
                        admin: {
                          width: '42%',
                          description: `Original price (before discount). Set higher than selling price for strikethrough badge.`,
                          condition: (_: any, siblingData: any) =>
                            Boolean(siblingData?.[isEnabledPath]),
                          components: {
                            Cell: {
                              clientProps: {
                                currenciesConfig,
                                currency,
                              },
                              path: '@payloadcms/plugin-ecommerce/client#PriceCell',
                            },
                            Field: {
                              clientProps: {
                                currenciesConfig,
                                currency,
                              },
                              path: '@payloadcms/plugin-ecommerce/rsc#PriceInput',
                            },
                          },
                        },
                      }

                      const enhancedGroupField = {
                        ...field,
                        admin: {
                          ...field.admin,
                          description: `${currency.label} (${currency.code}) Pricing`,
                        },
                        fields: [
                          {
                            type: 'row',
                            fields: [
                              {
                                ...enabledCheckbox,
                                label: `Enable ${currency.code}`,
                                access: moneyFieldAccess,
                                admin: {
                                  ...enabledCheckbox.admin,
                                  style: {
                                    alignSelf: 'center',
                                    flex: '0 0 auto',
                                    marginRight: '1rem',
                                  },
                                },
                              },
                              enhancedSellingPrice,
                              compareAtPriceField,
                            ],
                          },
                        ],
                      }

                      if (!noticeInserted) {
                        noticeInserted = true
                        return [
                          {
                            name: 'currencyPricingNotice',
                            type: 'ui',
                            admin: {
                              components: {
                                Field:
                                  '@bunyaan/asaas/admin/CurrencyPricingNotice#CurrencyPricingNotice',
                              },
                            },
                          },
                          enhancedGroupField,
                        ]
                      }

                      return [enhancedGroupField]
                    }
                  }
                }
                return [field]
              })
            })(),
          ],
        }
      },
    },
    carts: {
      allowGuestCarts: false,
      cartsCollectionOverride: ({ defaultCollection }) => ({
        ...defaultCollection,
        admin: {
          ...defaultCollection.admin,
          group: payloadOfficialLocales.groupEcommerce,
        },
        access: {
          admin: ({ req }) => canAccessAdmin(req.user),
          create: ({ req }) => Boolean(req.user),
          read: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
            return { customer: { equals: req.user.id } }
          },
          update: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user)) return true
            // Editor cannot edit customer carts
            return { customer: { equals: req.user.id } }
          },
          delete: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user)) return true
            // Editor cannot delete customer carts
            return { customer: { equals: req.user.id } }
          },
        },
      }),
    },
    addresses: {
      addressesCollectionOverride: ({ defaultCollection }) => ({
        ...defaultCollection,
        admin: {
          ...defaultCollection.admin,
          group: payloadOfficialLocales.groupEcommerce,
          useAsTitle: 'title',
          defaultColumns: ['title', 'customer', 'city', 'country', 'phone', 'updatedAt'],
        },
        access: {
          admin: ({ req }) => canAccessAdmin(req.user),
          create: ({ req }) => Boolean(req.user),
          read: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
            return { customer: { equals: req.user.id } }
          },
          update: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
            return { customer: { equals: req.user.id } }
          },
          delete: ({ req }) => {
            if (!req.user) return false
            if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
            return { customer: { equals: req.user.id } }
          },
        },
        fields: [
          ...defaultCollection.fields.map((field: any) => {
            if (field.name === 'country') {
              return countryField()
            }
            return field
          }),
          {
            name: 'addressType',
            type: 'select',
            defaultValue: 'both',
            label: 'Address Usage Type',
            options: [
              { label: 'Billing & Shipping', value: 'both' },
              { label: 'Billing Only', value: 'billing' },
              { label: 'Shipping Only', value: 'shipping' },
            ],
            admin: {
              position: 'sidebar',
            },
          },
          {
            name: 'isDefault',
            type: 'checkbox',
            defaultValue: false,
            label: 'Set as Default Address',
            admin: {
              position: 'sidebar',
            },
          },
        ],
      }),
    },
    orders: {
      ordersCollectionOverride: ({ defaultCollection }) => {
        const sanitizedFields = stripBrokenPriceInput(defaultCollection.fields)

        return {
          ...defaultCollection,
          admin: {
            ...defaultCollection.admin,
            group: payloadOfficialLocales.groupEcommerce,
          },
          access: {
            admin: ({ req }) => canAccessAdmin(req.user),
            create: ({ req }) =>
              getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
            read: ({ req }) => {
              if (!req.user) return false
              if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user))
                return true
              return { customer: { equals: req.user.id } }
            },
            update: ({ req }) =>
              getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
            delete: ({ req }) => getRoleChecks().isAdmin(req.user), // Editor cannot delete orders
          },
          fields: [
            ...sanitizedFields,
            {
              name: 'orderType',
              type: 'select',
              defaultValue: 'product',
              options: [
                { label: { en: 'Product Order', ar: 'طلب متجر' }, value: 'product' },
                { label: { en: 'Subscription Order', ar: 'طلب اشتراك' }, value: 'subscription' },
                { label: { en: 'Appointment Booking', ar: 'حجز موعد' }, value: 'booking' },
              ],
              label: { en: 'Order Type', ar: 'نوع الطلب' },
              admin: {
                position: 'sidebar',
              },
            },
            {
              name: 'subscription',
              type: 'relationship',
              relationTo: 'subscriptions',
              label: { en: 'Related Subscription', ar: 'الاشتراك المرتبط' },
              admin: {
                position: 'sidebar',
                condition: (_: any, siblingData: any) => siblingData?.orderType === 'subscription',
              },
            },
            {
              name: 'reservation',
              type: 'relationship',
              relationTo: 'reservations',
              label: { en: 'Related Reservation', ar: 'الحجز المرتبط' },
              admin: {
                position: 'sidebar',
                condition: (_: any, siblingData: any) => siblingData?.orderType === 'booking',
              },
            },
            {
              name: 'service',
              type: 'relationship',
              relationTo: 'services',
              label: { en: 'Booked Service', ar: 'الخدمة المحجوزة' },
              admin: {
                position: 'sidebar',
                condition: (_: any, siblingData: any) => siblingData?.orderType === 'booking',
              },
            },
            {
              name: 'deliveryMethod',
              type: 'group',
              label: 'Selected Delivery Method',
              admin: {
                position: 'sidebar',
              },
              fields: [
                {
                  name: 'zoneName',
                  type: 'text',
                  label: 'Shipping Zone',
                },
                {
                  name: 'methodTitle',
                  type: 'text',
                  label: 'Delivery Method Title',
                },
                {
                  name: 'methodCode',
                  type: 'text',
                  label: 'Delivery Method Code',
                },
                {
                  name: 'estimatedDays',
                  type: 'text',
                  label: 'Estimated Delivery Days',
                },
                {
                  name: 'deliveryCost',
                  type: 'number',
                  label: 'Delivery Fee Charged',
                },
                {
                  name: 'freeDeliveryApplied',
                  type: 'checkbox',
                  label: 'Free Delivery Applied',
                },
              ],
            },
            {
              name: 'taxAmount',
              type: 'number',
              label: 'Tax Amount Charged',
              admin: {
                position: 'sidebar',
              },
            },
            {
              name: 'couponCode',
              type: 'text',
              label: { en: 'Coupon Code', ar: 'كود الخصم' },
              admin: {
                position: 'sidebar',
                readOnly: true,
              },
            },
            {
              name: 'discountAmount',
              type: 'number',
              defaultValue: 0,
              label: { en: 'Discount Amount', ar: 'مبلغ الخصم' },
              admin: {
                position: 'sidebar',
                readOnly: true,
                description: {
                  en: 'Discount applied before tax and shipping (in smallest currency units).',
                  ar: 'الخصم المطبق قبل الضرائب والشحن (بأصغر وحدة عملة).',
                },
              },
            },
          ],
          hooks: {
            ...defaultCollection.hooks,
            afterChange: [
              ...(defaultCollection.hooks?.afterChange || []),
              async ({ doc, operation, req }: any) => {
                if (operation === 'create' && doc) {
                  try {
                    // Deduplication guard: skip if alert already recorded for this order
                    const existing = await req.payload
                      .find({
                        collection: 'alerts' as any,
                        where: {
                          and: [
                            { 'reference.relationTo': { equals: 'orders' } },
                            { 'reference.value': { equals: String(doc.id) } },
                          ],
                        },
                        limit: 1,
                        overrideAccess: true,
                      })
                      .catch(() => null)

                    if (!existing || existing.totalDocs === 0) {
                      const { notifyOrderPlaced } = await import('../../export/notifications')
                      const orderRef = doc.reference || String(doc.id)
                      const customer = typeof doc.customer === 'object' ? doc.customer : null
                      let customerEmail = customer?.email || doc.customerEmail || ''
                      let customerName = customer?.name || doc.customerName || 'Customer'

                      if (!customerEmail && doc.customer) {
                        const custUser: any = await req.payload
                          .findByID({
                            collection: 'users' as any,
                            id: String(doc.customer),
                            depth: 0,
                            overrideAccess: true,
                          })
                          .catch(() => null)
                        if (custUser?.email) {
                          customerEmail = custUser.email
                          customerName = custUser.name || customerName
                        }
                      }
                      let bookingDetails: any = undefined
                      const isBooking = doc.orderType === 'booking'
                      if (isBooking) {
                        let serviceName = 'Booked Service'
                        let serviceDuration: number | null = null
                        let specialistName: string | null = null
                        let appointmentTime: string | null = null
                        const reservationId = doc.reservation
                          ? String(
                              typeof doc.reservation === 'object'
                                ? doc.reservation.id
                                : doc.reservation,
                            )
                          : null

                        if (reservationId) {
                          const resDoc: any = await req.payload
                            .findByID({
                              collection: 'reservations' as any,
                              id: reservationId,
                              depth: 2,
                              overrideAccess: true,
                            })
                            .catch(() => null)

                          if (resDoc) {
                            appointmentTime = resDoc.startTime || null
                            if (resDoc.service && typeof resDoc.service === 'object') {
                              serviceName = resDoc.service.name || serviceName
                              serviceDuration = resDoc.service.duration ?? null
                            }
                            if (resDoc.resource && typeof resDoc.resource === 'object') {
                              specialistName = resDoc.resource.name || null
                            }
                            if (!customerEmail && (resDoc.guest?.email || resDoc.customer?.email)) {
                              customerEmail = resDoc.guest?.email || resDoc.customer?.email
                            }
                            if (
                              (!customerName || customerName === 'Customer') &&
                              (resDoc.guest?.name || resDoc.customer?.name)
                            ) {
                              customerName = resDoc.guest?.name || resDoc.customer?.name
                            }
                          }
                        }

                        if (serviceName === 'Booked Service' && doc.service) {
                          const sId = typeof doc.service === 'object' ? doc.service.id : doc.service
                          const sDoc: any = await req.payload
                            .findByID({
                              collection: 'services' as any,
                              id: String(sId),
                              depth: 0,
                              overrideAccess: true,
                            })
                            .catch(() => null)
                          if (sDoc?.name) {
                            serviceName = sDoc.name
                            serviceDuration = sDoc.duration ?? serviceDuration
                          }
                        }

                        bookingDetails = {
                          serviceName,
                          serviceDuration,
                          specialistName,
                          appointmentTime,
                          reservationId,
                        }
                      }

                      if (
                        doc.shippingAddress &&
                        (doc.shippingAddress.firstName || doc.shippingAddress.lastName)
                      ) {
                        const shipName = [
                          doc.shippingAddress.firstName,
                          doc.shippingAddress.lastName,
                        ]
                          .filter(Boolean)
                          .join(' ')
                        if (shipName) customerName = shipName
                      }

                      // Resolve linked transaction & order currency first so item prices and order amount
                      // are computed accurately in a single pass
                      let linkedTx: any = null
                      const firstTxRef =
                        Array.isArray(doc.transactions) && doc.transactions.length > 0
                          ? doc.transactions[0]
                          : doc.transaction
                      if (firstTxRef && typeof firstTxRef === 'object') {
                        linkedTx = firstTxRef
                      } else if (firstTxRef) {
                        linkedTx = await req.payload
                          .findByID({
                            collection: 'transactions' as any,
                            id: String(firstTxRef),
                            depth: 0,
                            overrideAccess: true,
                          })
                          .catch(() => null)
                      }

                      const orderCurrency = (
                        doc.currency ||
                        linkedTx?.currency ||
                        'USD'
                      ).toUpperCase()
                      const hasMajorTotalField = typeof doc.total === 'number'

                      if (!customerName || customerName === 'Customer') {
                        const txRecipient =
                          typeof linkedTx?.metadata?.recipientName === 'string'
                            ? linkedTx.metadata.recipientName.trim()
                            : ''
                        if (txRecipient) {
                          customerName = txRecipient
                        } else if (doc.subscription) {
                          const subObj: any =
                            typeof doc.subscription === 'object'
                              ? doc.subscription
                              : await req.payload
                                  .findByID({
                                    collection: 'subscriptions' as any,
                                    id: String(doc.subscription),
                                    depth: 0,
                                    overrideAccess: true,
                                  })
                                  .catch(() => null)
                          const subRecipient =
                            typeof subObj?.metadata?.recipientName === 'string'
                              ? subObj.metadata.recipientName.trim()
                              : ''
                          if (subRecipient) {
                            customerName = subRecipient
                          }
                        }
                      }

                      let items: any[] = []
                      if (isBooking) {
                        items = [
                          {
                            title: bookingDetails?.serviceName || 'Appointment Booking',
                            quantity: 1,
                            price: hasMajorTotalField ? doc.total : doc.amount || 0,
                          },
                        ]
                      } else {
                        let populatedItems = doc.items
                        if (
                          Array.isArray(doc.items) &&
                          doc.items.some(
                            (i: any) =>
                              typeof i.product !== 'object' ||
                              (i.variant && typeof i.variant !== 'object'),
                          )
                        ) {
                          const populatedOrder: any = await req.payload
                            .findByID({
                              collection: 'orders' as any,
                              id: String(doc.id),
                              depth: 2,
                              overrideAccess: true,
                            })
                            .catch(() => null)
                          if (populatedOrder?.items) {
                            populatedItems = populatedOrder.items
                          }
                        }

                        const priceKey = `priceIn${orderCurrency}`
                        items = Array.isArray(populatedItems)
                          ? populatedItems.map((i: any, idx: number) => {
                              const prod = typeof i.product === 'object' ? i.product : null
                              const variant = typeof i.variant === 'object' ? i.variant : null

                              let variationsText = ''
                              if (variant) {
                                if (Array.isArray(variant.options) && variant.options.length > 0) {
                                  variationsText = variant.options
                                    .map((o: any) =>
                                      typeof o === 'object' ? o.label || o.value : o,
                                    )
                                    .filter(Boolean)
                                    .join(', ')
                                } else if (variant.title && variant.title !== prod?.title) {
                                  variationsText = variant.title
                                }
                              }

                              const rawThumb =
                                (typeof variant?.image === 'object'
                                  ? variant?.image?.url || variant?.image?.thumbnailURL
                                  : null) ||
                                (typeof prod?.thumbnail === 'object'
                                  ? prod?.thumbnail?.url || prod?.thumbnail?.thumbnailURL
                                  : null) ||
                                (typeof prod?.gallery?.[0] === 'object'
                                  ? prod?.gallery?.[0]?.url
                                  : null) ||
                                null

                              let resolvedMajorPrice = 0
                              if (typeof i.price === 'number' && Number.isFinite(i.price)) {
                                resolvedMajorPrice = i.price
                              } else if (
                                typeof i.unitAmount === 'number' &&
                                Number.isFinite(i.unitAmount)
                              ) {
                                resolvedMajorPrice = fromSmallestUnit(i.unitAmount, orderCurrency)
                              } else {
                                const variantRaw =
                                  variant && typeof variant[priceKey] === 'number'
                                    ? variant[priceKey]
                                    : null
                                const prodRaw =
                                  prod && typeof prod[priceKey] === 'number' ? prod[priceKey] : null
                                const chosenSmallest = variantRaw ?? prodRaw
                                if (
                                  typeof chosenSmallest === 'number' &&
                                  Number.isFinite(chosenSmallest)
                                ) {
                                  resolvedMajorPrice = fromSmallestUnit(
                                    chosenSmallest,
                                    orderCurrency,
                                  )
                                }
                              }

                              return {
                                title: prod?.title || i.title || `Product #${idx + 1}`,
                                quantity: i.quantity || 1,
                                price: resolvedMajorPrice,
                                thumbnail: rawThumb,
                                variations: variationsText || null,
                              }
                            })
                          : []
                      }

                      // Order's own `doc.amount` takes precedence over `linkedTx.amount` because
                      // a single mixed Transaction may settle two separate Orders (product + subscription).
                      const resolvedMajorAmount = hasMajorTotalField
                        ? doc.total
                        : typeof doc.amount === 'number'
                          ? isBooking
                            ? doc.amount
                            : fromSmallestUnit(doc.amount, orderCurrency)
                          : typeof linkedTx?.amount === 'number'
                            ? linkedTx.amount
                            : 0

                      const rawDeliveryCost = doc.deliveryMethod?.deliveryCost ?? 0
                      const rawTaxAmount = doc.taxAmount ?? 0
                      const resolvedDeliveryMajor = isBooking
                        ? 0
                        : hasMajorTotalField
                          ? rawDeliveryCost
                          : fromSmallestUnit(Number(rawDeliveryCost) || 0, orderCurrency)
                      const resolvedTaxMajor = hasMajorTotalField
                        ? rawTaxAmount
                        : fromSmallestUnit(Number(rawTaxAmount) || 0, orderCurrency)

                      const isSubscriptionOrder = doc.orderType === 'subscription'

                      const rawCustomerRef = doc.customer ?? doc.user
                      const orderUserId =
                        typeof rawCustomerRef === 'object' && rawCustomerRef !== null
                          ? String(rawCustomerRef.id)
                          : rawCustomerRef
                            ? String(rawCustomerRef)
                            : null

                      await notifyOrderPlaced({
                        payload: req.payload,
                        orderId: String(doc.id),
                        reference: orderRef,
                        userId: orderUserId,
                        customerName,
                        // Booking & Subscription customers receive their own dedicated confirmation emails
                        // (avoid sending duplicate plain product order email alongside Subscription Activation email)
                        customerEmail: isBooking || isSubscriptionOrder ? undefined : customerEmail,
                        amount: resolvedMajorAmount,
                        currency: orderCurrency,
                        paymentMethod: doc.paymentMethod || linkedTx?.paymentMethod || null,
                        items,
                        orderType: doc.orderType || 'product',
                        bookingDetails,
                        shippingAddress: isBooking ? null : doc.shippingAddress || null,
                        deliveryMethod: isBooking ? null : doc.deliveryMethod || null,
                        deliveryCost: resolvedDeliveryMajor,
                        taxAmount: resolvedTaxMajor,
                      })
                    }
                  } catch (err) {
                    req.payload?.logger?.error?.({
                      msg: '[orders:afterChange] Admin alert error',
                      err,
                    })
                  }

                  try {
                    const { recordOrderGamification } = await import(
                      '../../ecommerce/services/ecommerceGamification.service'
                    )
                    await recordOrderGamification({ doc, payload: req.payload })
                  } catch (gamErr) {
                    req.payload?.logger?.warn?.(
                      `[orders:afterChange] Gamification error: ${gamErr}`,
                    )
                  }
                }
              },
            ],
          },
        }
      },
    },
    // Disable the plugin's own transactions collection — Asaas already provides
    // a full-featured 'transactions' collection via the payment engine.
    // The slugMap tells the plugin to use the existing Asaas transactions slug
    // for internal references (order links, payment confirmation records, etc.).
    transactions: false,
    // Disable the plugin's payment methods integration — Asaas handles all
    // payment processing through its own adapter system (Stripe, PayPal, Mollie).
    payments: { paymentMethods: [] },
    slugMap: {
      transactions: 'transactions',
    },
  }
}

export const ecommercePluginOptions: Parameters<typeof ecommercePlugin>[0] =
  createEcommercePluginOptions()

const importExportCollectionAccess = {
  admin: ({ req }: { req: any }) => canAccessAdmin(req.user),
  create: ({ req }: { req: any }) =>
    getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
  read: ({ req }: { req: any }) =>
    getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
  update: ({ req }: { req: any }) =>
    getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
  delete: ({ req }: { req: any }) =>
    getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
}

export const importExportPluginOptions: ImportExportPluginOptions = {
  // Empty array enables Import & Export across all Asaas and developer collections by default
  collections: [],
  batchSize: 100,
  defaultVersionStatus: 'published',
  overrideExportCollection: ({ collection }) => ({
    ...collection,
    access: {
      ...collection.access,
      ...importExportCollectionAccess,
    },
  }),
  overrideImportCollection: ({ collection }) => ({
    ...collection,
    access: {
      ...collection.access,
      ...importExportCollectionAccess,
    },
  }),
}

const resolvedSentryDsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN

export const sentryPluginOptions: SentryPluginOptions = {
  enabled: Boolean(resolvedSentryDsn),
  Sentry,
  options: {
    captureErrors: [],
    debug: false,
    context: ({ defaultContext, req }) => ({
      ...defaultContext,
      tags: {
        ...(defaultContext.tags || {}),
        ...(req.locale ? { locale: req.locale } : {}),
      },
    }),
  },
}

const mcpReadOnly = {
  find: true,
  create: false,
  update: false,
  delete: false,
}

export const mcpPluginOptions: McpPluginOptions = {
  collections: {
    pages: {
      description: 'CMS pages built with layout blocks and SEO metadata.',
      enabled: mcpReadOnly,
    },
    posts: {
      description: 'Blog posts and editorial articles.',
      enabled: mcpReadOnly,
    },
    products: {
      description: 'Store products, pricing, and inventory.',
      enabled: mcpReadOnly,
    },
    services: {
      description: 'Bookable services and offerings.',
      enabled: mcpReadOnly,
    },
    categories: {
      description: 'Hierarchical taxonomy categories.',
      enabled: mcpReadOnly,
    },
  },
  globals: {
    settings: {
      description: 'Global site and store settings.',
      enabled: { find: true, update: false },
    },
  },
  userCollection: 'users',
  overrideApiKeyCollection: (collection) => ({
    ...collection,
    access: {
      ...collection.access,
      admin: ({ req }) => canAccessAdmin(req.user),
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
      delete: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  }),
}

export type RedirectsPluginOverrides = Partial<Parameters<typeof redirectsPlugin>[0]> & {
  extraCollections?: string[]
}

export type NestedDocsPluginOverrides = Partial<Parameters<typeof nestedDocsPlugin>[0]> & {
  extraCollections?: string[]
}

export type SeoPluginOverrides = Partial<Parameters<typeof seoPlugin>[0]> & {
  extraCollections?: string[]
  extraGlobals?: string[]
}

export type FormBuilderPluginOverrides = Partial<Parameters<typeof formBuilderPlugin>[0]> & {
  extraFields?: Record<string, any>
}

export type S3StoragePluginOverrides = Partial<Parameters<typeof s3Storage>[0]> & {
  extraCollections?: string[] | Record<string, any>
  s3PublicUrl?: string
}

export type SearchPluginOverrides = Partial<Parameters<typeof searchPlugin>[0]> & {
  extraCollections?: string[]
}

export type StripePluginOverrides = Partial<Parameters<typeof stripePlugin>[0]> & {
  extraSync?: any[]
}

export type EcommercePluginOverrides = Partial<Parameters<typeof ecommercePlugin>[0]> & {
  [key: string]: any
}

export type ImportExportPluginOverrides = Partial<ImportExportPluginOptions> & {
  extraCollections?: (string | NonNullable<ImportExportPluginOptions['collections']>[number])[]
  excludeCollections?: string[]
}

export type SentryPluginOverrides = Partial<SentryPluginOptions> & {
  /** Optional Sentry DSN override; falls back to SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN */
  dsn?: string
}

export type McpPluginOverrides = Partial<McpPluginOptions> & {
  extraCollections?: McpPluginOptions['collections']
}

export interface PayloadOfficialPluginOverrides {
  redirects?:
    | boolean
    | RedirectsPluginOverrides
    | ((defaults: RedirectsPluginOptions) => RedirectsPluginOptions)
  nestedDocs?:
    | boolean
    | NestedDocsPluginOverrides
    | ((defaults: NestedDocsPluginOptions) => NestedDocsPluginOptions)
  seo?: boolean | SeoPluginOverrides | ((defaults: SeoPluginOptions) => SeoPluginOptions)
  formBuilder?:
    | boolean
    | FormBuilderPluginOverrides
    | ((defaults: FormBuilderPluginOptions) => FormBuilderPluginOptions)
  s3Storage?:
    | boolean
    | S3StoragePluginOverrides
    | ((defaults: S3StoragePluginOptions) => S3StoragePluginOptions)
  storage?:
    | boolean
    | S3StoragePluginOverrides
    | ((defaults: S3StoragePluginOptions) => S3StoragePluginOptions)
  search?:
    boolean | SearchPluginOverrides | ((defaults: SearchPluginOptions) => SearchPluginOptions)
  stripe?:
    boolean | StripePluginOverrides | ((defaults: StripePluginOptions) => StripePluginOptions)
  ecommerce?:
    | boolean
    | EcommercePluginOverrides
    | ((defaults: EcommercePluginOptions) => EcommercePluginOptions)
  importExport?:
    | boolean
    | ImportExportPluginOverrides
    | ((defaults: ImportExportPluginOptions) => ImportExportPluginOptions)
  sentry?:
    boolean | SentryPluginOverrides | ((defaults: SentryPluginOptions) => SentryPluginOptions)
  mcp?: boolean | McpPluginOverrides | ((defaults: McpPluginOptions) => McpPluginOptions)
}

export interface PayloadOfficialPluginContext {
  uploadCollections?: (string | { slug: string })[]
  defaultCurrency?: string
}

export const getPayloadOfficialPlugins = (
  overrides: PayloadOfficialPluginOverrides = {},
  context: PayloadOfficialPluginContext = {},
): Plugin[] => {
  const plugins: Plugin[] = []

  // 1. Redirects
  if (overrides.redirects !== false) {
    let opts: any
    if (typeof overrides.redirects === 'function') {
      opts = overrides.redirects(redirectsPluginOptions)
    } else if (typeof overrides.redirects === 'object' && overrides.redirects !== null) {
      opts = deepMerge(redirectsPluginOptions, overrides.redirects)
      if (
        overrides.redirects.extraCollections &&
        Array.isArray(overrides.redirects.extraCollections)
      ) {
        const base = Array.isArray(opts.collections) ? opts.collections : ['pages', 'posts']
        opts.collections = Array.from(new Set([...base, ...overrides.redirects.extraCollections]))
      }
    } else {
      opts = redirectsPluginOptions
    }
    plugins.push(redirectsPlugin(opts))
  }

  // 2. Nested Docs
  if (overrides.nestedDocs !== false) {
    let opts: any
    if (typeof overrides.nestedDocs === 'function') {
      opts = overrides.nestedDocs(nestedDocsPluginOptions)
    } else if (typeof overrides.nestedDocs === 'object' && overrides.nestedDocs !== null) {
      opts = deepMerge(nestedDocsPluginOptions, overrides.nestedDocs)
      if (
        overrides.nestedDocs.extraCollections &&
        Array.isArray(overrides.nestedDocs.extraCollections)
      ) {
        const base = Array.isArray(opts.collections) ? opts.collections : ['categories']
        opts.collections = Array.from(new Set([...base, ...overrides.nestedDocs.extraCollections]))
      }
    } else {
      opts = nestedDocsPluginOptions
    }
    plugins.push(nestedDocsPlugin(opts))
  }

  // 3. SEO
  if (overrides.seo !== false) {
    let opts: any
    if (typeof overrides.seo === 'function') {
      opts = overrides.seo(seoPluginOptions)
    } else if (typeof overrides.seo === 'object' && overrides.seo !== null) {
      opts = deepMerge(seoPluginOptions, overrides.seo)
      if (overrides.seo.extraCollections && Array.isArray(overrides.seo.extraCollections)) {
        const base = Array.isArray(opts.collections) ? opts.collections : ['pages', 'posts']
        opts.collections = Array.from(new Set([...base, ...overrides.seo.extraCollections]))
      }
      if (overrides.seo.extraGlobals && Array.isArray(overrides.seo.extraGlobals)) {
        const base = Array.isArray(opts.globals) ? opts.globals : []
        opts.globals = Array.from(new Set([...base, ...overrides.seo.extraGlobals]))
      }
    } else {
      opts = seoPluginOptions
    }
    plugins.push(seoPlugin(opts))
  }

  // 4. Form Builder
  if (overrides.formBuilder !== false) {
    let opts: any
    if (typeof overrides.formBuilder === 'function') {
      opts = overrides.formBuilder(formBuilderPluginOptions)
    } else if (typeof overrides.formBuilder === 'object' && overrides.formBuilder !== null) {
      opts = deepMerge(formBuilderPluginOptions, overrides.formBuilder)
      if (
        overrides.formBuilder.extraFields &&
        typeof overrides.formBuilder.extraFields === 'object'
      ) {
        opts.fields = { ...(opts.fields || {}), ...overrides.formBuilder.extraFields }
      }
    } else {
      opts = formBuilderPluginOptions
    }
    plugins.push(formBuilderPlugin(opts))
  }

  // 5. S3 Storage
  const storageOpt = overrides.s3Storage ?? overrides.storage
  if (storageOpt !== false) {
    let opts: any
    if (typeof storageOpt === 'function') {
      opts = storageOpt(s3StoragePluginOptions)
    } else if (typeof storageOpt === 'object' && storageOpt !== null) {
      opts = deepMerge(s3StoragePluginOptions, storageOpt)
      if (storageOpt.collections) {
        opts.collections = {
          ...(s3StoragePluginOptions.collections || {}),
          ...storageOpt.collections,
        }
      }
    } else {
      opts = {
        ...s3StoragePluginOptions,
        collections: { ...(s3StoragePluginOptions.collections || {}) },
      }
    }

    // Auto-register any upload collections provided in context
    if (context.uploadCollections && Array.isArray(context.uploadCollections)) {
      for (const col of context.uploadCollections) {
        const slug = typeof col === 'string' ? col : col?.slug
        if (slug && !opts.collections[slug]) {
          opts.collections[slug] = createS3CollectionConfig(slug)
        }
      }
    }

    // Handle extraCollections option
    if (typeof storageOpt === 'object' && storageOpt !== null && storageOpt.extraCollections) {
      if (Array.isArray(storageOpt.extraCollections)) {
        for (const slug of storageOpt.extraCollections) {
          if (!opts.collections[slug]) {
            opts.collections[slug] = createS3CollectionConfig(slug)
          }
        }
      } else if (typeof storageOpt.extraCollections === 'object') {
        for (const [slug, colConfig] of Object.entries(storageOpt.extraCollections)) {
          opts.collections[slug] =
            typeof colConfig === 'object' && colConfig !== null
              ? colConfig
              : createS3CollectionConfig(slug)
        }
      }
    }

    plugins.push(s3Storage(opts))
  }

  // 6. Search
  if (overrides.search !== false) {
    let opts: any
    if (typeof overrides.search === 'function') {
      opts = overrides.search(searchPluginOptions)
    } else if (typeof overrides.search === 'object' && overrides.search !== null) {
      opts = deepMerge(searchPluginOptions, overrides.search)
    } else {
      opts = searchPluginOptions
    }
    const extraCols = opts?.extraCollections || (overrides?.search as any)?.extraCollections
    if (extraCols && Array.isArray(extraCols)) {
      const base = Array.isArray(opts?.collections)
        ? opts.collections
        : ['pages', 'posts', 'products', 'services']
      opts.collections = Array.from(new Set([...base, ...extraCols]))
    }
    plugins.push(searchPlugin(opts))
  }

  // 7. Stripe
  if (overrides.stripe !== false) {
    let opts: any
    if (typeof overrides.stripe === 'function') {
      opts = overrides.stripe(stripePluginOptions)
    } else if (typeof overrides.stripe === 'object' && overrides.stripe !== null) {
      opts = deepMerge(stripePluginOptions, overrides.stripe)
    } else {
      opts = stripePluginOptions
    }
    plugins.push(stripePlugin(opts))
  }

  // 8. eCommerce
  if (overrides.ecommerce !== false) {
    let opts: any
    const baseEcommerceOptions = createEcommercePluginOptions(context.defaultCurrency)
    if (typeof overrides.ecommerce === 'function') {
      opts = overrides.ecommerce(baseEcommerceOptions)
    } else if (typeof overrides.ecommerce === 'object' && overrides.ecommerce !== null) {
      opts = deepMerge(baseEcommerceOptions, overrides.ecommerce)
    } else {
      opts = baseEcommerceOptions
    }
    plugins.push(ecommercePlugin(opts))
  }

  // 9. Import & Export
  if (overrides.importExport !== false) {
    let opts: any
    if (typeof overrides.importExport === 'function') {
      opts = overrides.importExport(importExportPluginOptions)
    } else if (typeof overrides.importExport === 'object' && overrides.importExport !== null) {
      opts = deepMerge(importExportPluginOptions, overrides.importExport)
    } else {
      opts = { ...importExportPluginOptions }
    }

    const rawExtras =
      opts?.extraCollections ||
      (typeof overrides.importExport === 'object' && overrides.importExport !== null
        ? overrides.importExport.extraCollections
        : undefined)
    const rawExcludes =
      opts?.excludeCollections ||
      (typeof overrides.importExport === 'object' && overrides.importExport !== null
        ? overrides.importExport.excludeCollections
        : undefined)

    const extraList = Array.isArray(rawExtras)
      ? rawExtras
          .map((c: any) => (typeof c === 'string' ? { slug: c } : c))
          .filter((c: any) => c?.slug)
      : []
    const excludeSet = new Set<string>(Array.isArray(rawExcludes) ? rawExcludes : [])

    if (opts && typeof opts === 'object') {
      opts = { ...opts }
      delete opts.extraCollections
      delete opts.excludeCollections
    }

    const hasExplicitCollections = Array.isArray(opts?.collections) && opts.collections.length > 0

    if (hasExplicitCollections) {
      const merged = [...opts.collections]
      const seen = new Set(merged.map((c: any) => (typeof c === 'string' ? c : c?.slug)))
      for (const extra of extraList) {
        if (!seen.has(extra.slug)) {
          merged.push(extra)
          seen.add(extra.slug)
        }
      }
      opts.collections = merged.filter((c: any) => {
        const slug = typeof c === 'string' ? c : c?.slug
        return !excludeSet.has(slug)
      })
      plugins.push(importExportPlugin(opts))
    } else if (excludeSet.size > 0 || extraList.length > 0) {
      plugins.push(async (config) => {
        const existingSlugs = (config.collections || []).map((c) => c.slug)
        const extraMap = new Map<string, any>(extraList.map((c: any) => [c.slug, c]))
        const resolvedCollections = existingSlugs
          .filter((slug) => !excludeSet.has(slug))
          .map((slug) => extraMap.get(slug) || { slug })
        for (const extra of extraList) {
          if (!excludeSet.has(extra.slug) && !existingSlugs.includes(extra.slug)) {
            resolvedCollections.push(extra)
          }
        }
        return importExportPlugin({
          ...opts,
          collections: resolvedCollections,
        })(config)
      })
    } else {
      plugins.push(importExportPlugin(opts))
    }
  }

  // 10. Sentry
  if (overrides.sentry !== false) {
    let opts: any
    if (typeof overrides.sentry === 'function') {
      opts = overrides.sentry(sentryPluginOptions)
    } else if (typeof overrides.sentry === 'object' && overrides.sentry !== null) {
      const { Sentry: defaultSentry, ...restDefaults } = sentryPluginOptions
      const { Sentry: overrideSentry, ...restOverrides } = overrides.sentry
      opts = deepMerge(restDefaults, restOverrides)
      opts.Sentry = overrideSentry ?? defaultSentry
    } else {
      opts = { ...sentryPluginOptions }
    }

    const overrideObj =
      typeof overrides.sentry === 'object' && overrides.sentry !== null
        ? overrides.sentry
        : undefined
    const dsn =
      opts?.dsn || overrideObj?.dsn || process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN
    if (opts && typeof opts === 'object') {
      delete opts.dsn
    }
    if (typeof overrides.sentry !== 'function' && overrideObj?.enabled === undefined) {
      opts.enabled = Boolean(dsn)
    }

    if (opts?.enabled && opts?.Sentry === Sentry && dsn && typeof Sentry.getClient === 'function') {
      if (!Sentry.getClient()) {
        Sentry.init({
          dsn,
          tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
        })
      }
    }

    plugins.push(sentryPlugin(opts))
  }

  // 11. MCP
  if (overrides.mcp !== false) {
    let opts: any
    if (typeof overrides.mcp === 'function') {
      opts = overrides.mcp(mcpPluginOptions)
    } else if (typeof overrides.mcp === 'object' && overrides.mcp !== null) {
      opts = deepMerge(mcpPluginOptions, overrides.mcp)
      if (overrides.mcp.extraCollections && typeof overrides.mcp.extraCollections === 'object') {
        opts.collections = {
          ...(opts.collections || {}),
          ...overrides.mcp.extraCollections,
        }
      }
      delete opts.extraCollections
    } else {
      opts = { ...mcpPluginOptions }
    }

    plugins.push((config) => {
      const existingCollections = new Set((config.collections || []).map((c) => c.slug))
      const existingGlobals = new Set((config.globals || []).map((g) => g.slug))

      const filteredCollections = opts.collections
        ? Object.fromEntries(
            Object.entries(opts.collections).filter(([slug]) => existingCollections.has(slug)),
          )
        : undefined
      const filteredGlobals = opts.globals
        ? Object.fromEntries(
            Object.entries(opts.globals).filter(([slug]) => existingGlobals.has(slug)),
          )
        : undefined

      return mcpPlugin({
        ...opts,
        ...(filteredCollections ? { collections: filteredCollections } : {}),
        ...(filteredGlobals ? { globals: filteredGlobals } : {}),
      })(config)
    })
  }

  return plugins
}

export const payloadOfficialPlugins: Plugin[] = getPayloadOfficialPlugins()
