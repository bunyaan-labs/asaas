import { CollectionConfig, Field, APIError } from 'payload'
import { categoryField } from '@bunyaan/payload-categorization'
import { adminOrEditor } from '../auth/roleChecks'
import { link, colourPickerField } from '../utils/fields'
import { announcementsLocales } from './announcements.locales'
import { validateTextLength, validateDate } from '../utils/validators'

/**
 * Options for creating the Announcements collection.
 */
export interface AnnouncementsOptions {
  /**
   * Whether to include the category field (requires @bunyaan/payload-categorization).
   * @default true
   */
  enableCategories?: boolean
  /**
   * Collections that announcement links can reference internally.
   * Defaults to `['pages', 'posts']` when called directly; the plugin factory
   * filters defaults to collections actually registered in Payload config so
   * standalone apps without `pages`/`posts` only expose custom URL links.
   */
  linkRelationTo?: string[]
}

/**
 * Base fields for the Announcements collection (without categories).
 */
export const announcementsBaseFields: Field[] = [
  {
    name: 'enabled',
    label: announcementsLocales.labelEnabled,
    type: 'checkbox',
    defaultValue: true,
    admin: {
      width: '10%',
      position: 'sidebar',
    },
  },
  {
    name: 'enableCountdown',
    label: announcementsLocales.labelEnableCountdown,
    type: 'checkbox',
    defaultValue: false,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'title',
    type: 'text',
    label: announcementsLocales.labelTitle,
    required: true,
    maxLength: 300,
    validate: validateTextLength(300, 1, 'Announcement Title'),
    admin: {
      width: '50%',
    },
  },
  {
    type: 'row',
    fields: [
      colourPickerField({
        name: 'textColor',
        label: announcementsLocales.labelTextColor,
        defaultValue: '#ffffff',
        required: true,
      }),
      colourPickerField({
        name: 'backgroundColor',
        label: announcementsLocales.labelBackgroundColor,
        defaultValue: '#000000',
        required: true,
      }),
    ],
  },
  {
    name: 'showFrom',
    label: announcementsLocales.labelShowFrom,
    type: 'date',
    required: true,
    validate: validateDate(1970, 2100, 'Show From Date'),
    admin: {
      date: {
        pickerAppearance: 'dayAndTime',
      },
      position: 'sidebar',
    },
  },
  {
    name: 'showUntil',
    label: announcementsLocales.labelShowUntil,
    type: 'date',
    required: true,
    validate: validateDate(1970, 2100, 'Show Until Date'),
    admin: {
      date: {
        pickerAppearance: 'dayAndTime',
      },
      position: 'sidebar',
    },
  },
]

/**
 * Creates the fields array for Announcements, optionally including categories.
 */
export function createAnnouncementsFields(options: AnnouncementsOptions = {}): Field[] {
  const { enableCategories = true, linkRelationTo } = options
  const linkField = link({
    disableLabel: true,
    required: false,
    ...(linkRelationTo !== undefined ? { relationTo: linkRelationTo } : {}),
  })
  // Place link field directly after `title` to preserve field ordering
  const titleIndex = announcementsBaseFields.findIndex((f) => 'name' in f && f.name === 'title')
  const fields =
    titleIndex >= 0
      ? [
          ...announcementsBaseFields.slice(0, titleIndex + 1),
          linkField,
          ...announcementsBaseFields.slice(titleIndex + 1),
        ]
      : [linkField, ...announcementsBaseFields]

  if (enableCategories) {
    fields.push(
      categoryField({
        rootSlug: 'announcements',
        name: 'categories',
        hasMany: true,
        label: { en: 'Announcement Categories', ar: 'تصنيفات الإعلانات' },
        admin: {
          position: 'sidebar',
        },
      }),
    )
  }

  return fields
}

/**
 * Creates an Announcements collection config with configurable options.
 *
 * @example
 * ```typescript
 * // With default options (categories enabled)
 * const Announcements = createAnnouncementsCollection()
 *
 * // Without categories
 * const Announcements = createAnnouncementsCollection({ enableCategories: false })
 * ```
 *
 * @param options - Configuration options
 * @returns A CollectionConfig for announcements
 */
export function createAnnouncementsCollection(
  options: AnnouncementsOptions = {},
): CollectionConfig {
  return {
    slug: 'announcements',
    admin: {
      useAsTitle: 'title',
      defaultColumns: ['title', 'enabled', 'showFrom', 'showUntil'],
      group: 'Marketing',
    },
    access: {
      read: () => true,
      create: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    hooks: {
      beforeValidate: [
        ({ data, operation }) => {
          if (data?.showFrom && data?.showUntil) {
            const from = new Date(data.showFrom)
            const until = new Date(data.showUntil)

            // Validate showUntil is on or after showFrom
            if (from.getTime() > until.getTime()) {
              throw new APIError('Show Until date must be on or after Show From date.', 400)
            }

            // On create, validate showFrom is not in the past
            // (we allow updating existing announcements to keep past dates for historical records)
            if (operation === 'create') {
              const now = new Date()
              // Give a 5-minute grace period to account for form submission delays
              const gracePeriod = 5 * 60 * 1000
              if (from.getTime() < now.getTime() - gracePeriod) {
                throw new APIError(
                  'Show From date cannot be in the past when creating a new announcement.',
                  400,
                )
              }
            }
          }
          return data
        },
      ],
    },
    fields: createAnnouncementsFields(options),
  }
}

// ── Legacy exports for backward compatibility ────────────────────────────────

/**
 * Default fields for Announcements collection (with categories enabled).
 * @deprecated Use `createAnnouncementsFields(options)` instead for configurable categories.
 */
export const announcementsFields: Field[] = createAnnouncementsFields({ enableCategories: true })

/**
 * Default Announcements collection config (with categories enabled).
 * @deprecated Use `createAnnouncementsCollection(options)` instead for configurable options.
 */
export const Announcements: CollectionConfig = createAnnouncementsCollection({
  enableCategories: true,
})
