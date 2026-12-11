import type { CollectionConfig, Field } from 'payload'
import { adminOrEditor, authenticatedOrPublished, generateSlugBeforeValidate, populatePublishedAt, generatePreviewPath } from '@/core'
import { revalidateDelete, revalidatePage } from './hooks/revalidatePage'
import { sendEmailForAdmins } from '@/notifications/services/sendEmailForAdmins.service'
import {
  generateSitemapHookAfterChange,
  generateSitemapHookAfterDelete,
} from '@/essentials/services/sitemap.service'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { pageBlocks } from '@/payload-config/pageBlocks'
import { pagesLocales } from './locales'
import { categoryField } from '@bunyaan/payload-categorization'

import { validateTextLength } from '@/core'

export const pagesFields: Field[] = [
  {
    name: 'title',
    type: 'text',
    required: true,
    maxLength: 200,
    validate: validateTextLength(200, 1, 'Page Title'),
    label: pagesLocales.labelTitle,
    localized: true,
  },
  {
    type: 'tabs',
    tabs: [
      {
        fields: [
          {
            name: 'layout',
            type: 'blocks',
            blocks: pageBlocks,
            required: false,
            admin: {
              initCollapsed: true,
            },
          },
        ],
        label: pagesLocales.labelContent,
      },
      {
        name: 'meta',
        label: pagesLocales.labelMeta,
        fields: [
          OverviewField({
            titlePath: 'meta.title',
            descriptionPath: 'meta.description',
            imagePath: 'meta.image',
          }),
          MetaTitleField({
            hasGenerateFn: true,
          }),
          MetaImageField({
            relationTo: 'page-media',
          }),

          MetaDescriptionField({}),
          PreviewField({
            // if the `generateUrl` function is configured
            hasGenerateFn: true,

            // field paths to match the target field for data
            titlePath: 'meta.title',
            descriptionPath: 'meta.description',
          }),
        ],
      },
    ],
  },
  {
    name: 'publishedAt',
    type: 'date',
    label: pagesLocales.labelPublishedAt,
    admin: {
      position: 'sidebar',
    },
  },
  categoryField({
    rootSlug: 'pages',
    name: 'categories',
    hasMany: true,
    label: { en: 'Categories', ar: 'التصنيفات' },
    admin: {
      position: 'sidebar',
    },
  }),
  {
    name: 'generateSlug',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      position: 'sidebar',
      description: pagesLocales.descriptionWhenEnabled_TheSl,
    },
    label: pagesLocales.labelGenerateSlug,
  },
  {
    name: 'slug',
    type: 'text',
    required: true,
    index: true,
    maxLength: 120,
    validate: validateTextLength(120, 1, 'Page Slug'),
    admin: {
      position: 'sidebar',
    },
    label: pagesLocales.labelSlug,
  },
]

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  labels: {
    singular: pagesLocales.singularPage,
    plural: pagesLocales.pluralPages,
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: authenticatedOrPublished,
    readVersions: adminOrEditor,
    update: adminOrEditor,
  },
  // This config controls what's populated by default when a page is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'pages'>
  defaultPopulate: {
    title: true,
    slug: true,
  } as any,
  admin: {
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    listSearchableFields: ['title', 'slug'],
    group: pagesLocales.groupContent,
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'pages',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'pages',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    ...pagesFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  hooks: {
    beforeValidate: [generateSlugBeforeValidate],
    afterChange: [
      revalidatePage,
      generateSitemapHookAfterChange,
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && doc._status !== previousDoc?._status) {
          if (doc._status === 'published') {
            await sendEmailForAdmins('PAGE_PUBLISHED', doc, req.payload)
          } else if (doc._status === 'draft' && previousDoc?._status === 'published') {
            const isDraftOrAutosave =
              Boolean(req.query?.draft) ||
              Boolean(req.query?.autosave) ||
              Boolean((req as any).draft) ||
              Boolean(req.context?.isDraft)

            if (isDraftOrAutosave) {
              return doc
            }

            try {
              const liveDoc = (await req.payload.findByID({
                collection: 'pages',
                id: doc.id,
                draft: false,
                overrideAccess: true,
              })) as any

              if (liveDoc?._status === 'published') {
                // The live version is still published; this was merely a draft change
                return doc
              }
            } catch {
              // Ignore lookup error and proceed
            }

            await sendEmailForAdmins('PAGE_UNPUBLISHED', doc, req.payload)
          }
        }
        return doc
      },
    ],
    beforeChange: [populatePublishedAt],
    afterDelete: [revalidateDelete, generateSitemapHookAfterDelete],
  },
  versions: {
    drafts: {
      autosave: {
        interval: 100, // We set this interval for optimal live preview
      },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
