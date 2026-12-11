import type { CollectionConfig, Field } from 'payload'
import { anyone, adminOrEditor } from './auth/roleChecks'
import { validateTextLength } from './utils/validators'
import { colourPickerField, iconField } from './utils/fields'
import { categoriesLocales } from './categories.locales'
import {
  populateRootSlug,
  propagateRootSlugToDescendants,
  validateParentNotCircular,
} from './categories.hooks'

/**
 * Creates the categories fields array with configurable options.
 */
export function createCategoriesFields(options?: {
  enableIconUploads?: boolean
  mediaCollection?: string
}): Field[] {
  return [
    {
      name: 'title',
      type: 'text',
      required: true,
      maxLength: 120,
      index: true, // Index for search and sorting
      validate: validateTextLength(120, 1, 'Category Title'),
      label: categoriesLocales.labelTitle,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true, // Ensure slug uniqueness
      index: true, // Index for efficient slug lookups
      label: { en: 'Slug', ar: 'المعرف' },
      admin: {
        description: {
          en: 'URL-friendly identifier. Auto-generated from title if not provided.',
          ar: 'معرف صديق للروابط. يتم إنشاؤه تلقائياً من العنوان إذا لم يتم توفيره.',
        },
      },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            // Auto-generate slug from title if not provided
            if (!value && data?.title) {
              return data.title
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')
            }
            return value
          },
        ],
      },
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      label: categoriesLocales.labelParent,
      index: true, // Index for efficient tree traversal and child queries
      filterOptions: ({ id }: any) => {
        if (id) {
          return {
            id: { not_equals: id },
          }
        }
        return true
      },
      admin: {
        description: categoriesLocales.descriptionParent,
      },
    },
    {
      name: 'rootSlug',
      type: 'text',
      label: { en: 'Root Category', ar: 'التصنيف الجذري' },
      index: true, // Critical index for efficient filtering by root namespace
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: {
          en: 'Auto-populated. The slug of the top-level root category this belongs to.',
          ar: 'يتم ملؤه تلقائياً. معرف التصنيف الجذري الأعلى الذي ينتمي إليه.',
        },
      },
    },
    colourPickerField(
      {
        name: 'color',
        label: categoriesLocales.labelColor,
      },
      {
        type: 'hex',
        showPreview: true,
      },
    ),
    iconField({
      name: 'icon',
      label: categoriesLocales.labelIcon,
      allowUpload: options?.enableIconUploads ?? false,
      mediaCollection: options?.mediaCollection ?? 'media',
    }),
  ]
}

/** Default categories fields (without icon uploads) */
export const categoriesFields: Field[] = createCategoriesFields()

/**
 * Creates the Categories collection with configurable options.
 */
export function createCategoriesCollection(options?: {
  enableIconUploads?: boolean
  mediaCollection?: string
}): CollectionConfig {
  return {
    slug: 'categories',
    labels: {
      singular: categoriesLocales.singularCategory,
      plural: categoriesLocales.pluralCategories,
    },
    access: {
      create: adminOrEditor,
      delete: adminOrEditor,
      read: anyone,
      update: adminOrEditor,
    },
    hooks: {
      beforeChange: [validateParentNotCircular, populateRootSlug],
      afterChange: [propagateRootSlugToDescendants],
    },
    admin: {
      useAsTitle: 'title',
      defaultColumns: ['title', 'slug', 'rootSlug', 'parent', 'updatedAt'],
      group: categoriesLocales.groupContent,
      components: {
        views: {
          list: {
            Component:
              '@bunyaan/payload-categorization/admin/CategoriesHierarchyView#CategoriesHierarchyView',
          },
        },
      },
    },
    fields: createCategoriesFields(options),
  }
}

/** Default Categories collection (without icon uploads) */
export const Categories: CollectionConfig = createCategoriesCollection()
