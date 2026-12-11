import type { CollectionConfig, Field } from 'payload'
import { adminOrEditor, authenticatedOrPublished, generatePreviewPath, generateSlugBeforeValidate } from '@/core'
import { populateAuthors } from './hooks/populateAuthors'
import { revalidateDelete, revalidatePost } from './hooks/revalidatePost'
import { sendEmailForAdmins } from '@/notifications/services/sendEmailForAdmins.service'
import {
  generateSitemapHookAfterChange,
  generateSitemapHookAfterDelete,
} from '@/essentials/services/sitemap.service'
import { calculateReadingTime } from './hooks/calculateReadingTime'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { postsLocales } from './locales'
import { categoryField, tagField } from '@bunyaan/payload-categorization'

import { validateTextLength } from '@/core'

export const postsFields: Field[] = [
  {
    name: 'title',
    type: 'text',
    required: true,
    maxLength: 250,
    validate: validateTextLength(250, 1, 'Post Title'),
    label: postsLocales.labelTitle,
    localized: true,
  },
  {
    type: 'tabs',
    tabs: [
      {
        fields: [
          {
            name: 'heroImage',
            type: 'upload',
            relationTo: 'post-media',
          },
          {
            name: 'content',
            type: 'richText',
            label: false,
            required: true,
          },
        ],
        label: postsLocales.labelContent,
      },
      {
        name: 'meta',
        label: postsLocales.labelMeta1,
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
            relationTo: 'post-media',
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
    label: postsLocales.labelPublishedAt,
    admin: {
      date: {
        pickerAppearance: 'dayAndTime',
      },
      position: 'sidebar',
    },
    hooks: {
      beforeChange: [
        ({ siblingData, value }) => {
          if (siblingData._status === 'published' && !value) {
            return new Date()
          }
          return value
        },
      ],
    },
  },
  {
    name: 'authors',
    type: 'relationship',
    admin: {
      position: 'sidebar',
    },
    hasMany: true,
    relationTo: 'users',
    label: postsLocales.labelAuthors,
  },
  categoryField({
    rootSlug: 'posts',
    name: 'categories',
    hasMany: true,
    label: postsLocales.labelCategories,
    admin: {
      position: 'sidebar',
    },
  }),
  tagField({
    name: 'tags',
    label: postsLocales.labelTags,
    admin: {
      position: 'sidebar',
    },
  }),
  {
    name: 'relatedPosts',
    type: 'relationship',
    admin: {
      position: 'sidebar',
    },
    filterOptions: ({ id }) => {
      return {
        id: {
          not_in: [id],
        },
      }
    },
    hasMany: true,
    relationTo: 'posts',
    label: postsLocales.labelRelatedPosts,
  },
  // This field is only used to populate the user data via the `populateAuthors` hook
  // This is because the `user` collection has access control locked to protect user privacy
  // GraphQL will also not return mutated user data that differs from the underlying schema
  {
    name: 'populatedAuthors',
    type: 'array',
    access: {
      update: () => false,
    },
    admin: {
      disabled: true,
      readOnly: true,
    },
    label: postsLocales.labelPopulatedAuthors,
    fields: [
      {
        name: 'id',
        type: 'text',
        label: postsLocales.labelId,
      },
      {
        name: 'name',
        type: 'text',
        label: postsLocales.labelName,
      },
    ],
  },
  {
    name: 'readingTime',
    type: 'text',
    admin: {
      position: 'sidebar',
      readOnly: true,
      description: postsLocales.descriptionAutoCalculatedFrom,
    },
    label: postsLocales.labelReadingTime,
  },
  {
    name: 'generateSlug',
    type: 'checkbox',
    defaultValue: true,
    admin: {
      position: 'sidebar',
      description: postsLocales.descriptionWhenEnabled_TheSl,
    },
    label: postsLocales.labelGenerateSlug,
  },
  {
    name: 'slug',
    type: 'text',
    required: true,
    index: true,
    maxLength: 120,
    validate: validateTextLength(120, 1, 'Post Slug'),
    admin: {
      position: 'sidebar',
    },
    label: postsLocales.labelSlug,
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
        en: 'Select a custom page template for this post. If left blank, the default post template will be used.',
        ar: 'اختر قالب صفحة مخصص لهذه المقالة. في حال تركه فارغاً، سيتم استخدام القالب الافتراضي للمقالات تلقائياً.',
      },
    },
    filterOptions: {
      collectionSlug: {
        in: ['posts', 'Posts'],
      },
    },
  },
]

export const Posts: CollectionConfig<'posts'> = {
  slug: 'posts',
  labels: {
    singular: postsLocales.singularPost,
    plural: postsLocales.pluralPosts,
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: authenticatedOrPublished,
    readVersions: adminOrEditor,
    update: adminOrEditor,
  },
  // This config controls what's populated by default when a post is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'posts'>
  defaultPopulate: {
    title: true,
    slug: true,
    pageTemplate: true,
    categories: true,
    meta: {
      image: true,
      description: true,
    },
  } as any,
  admin: {
    defaultColumns: ['title', 'slug', 'updatedAt'],
    group: postsLocales.groupContent,
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'posts',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'posts',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    ...postsFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  hooks: {
    beforeChange: [calculateReadingTime],
    beforeValidate: [generateSlugBeforeValidate],
    afterChange: [
      revalidatePost,
      generateSitemapHookAfterChange,
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && doc._status !== previousDoc?._status) {
          if (doc._status === 'published') {
            await sendEmailForAdmins('POST_PUBLISHED', doc, req.payload)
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
                collection: 'posts',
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

            await sendEmailForAdmins('POST_UNPUBLISHED', doc, req.payload)
          }
        }
        return doc
      },
    ],
    afterRead: [populateAuthors],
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
