import { adminOrEditor } from '../auth/roleChecks'
import { sanitizePlainText } from '../utils/sanitize'
import type { CollectionConfig, Field } from 'payload'
import { categoryField } from '@bunyaan/payload-categorization'
import { newslettersLocales } from './newsletters.locales'
import { validateTextLength } from '../utils/validators'

/**
 * Options for creating the Newsletters collection.
 */
export interface NewslettersOptions {
  /**
   * Whether to include the category field (requires @bunyaan/payload-categorization).
   * @default true
   */
  enableCategories?: boolean
}

/**
 * Base fields for the Newsletters collection (without categories).
 */
export const newslettersBaseFields: Field[] = [
  {
    name: 'title',
    type: 'text',
    maxLength: 128,
    validate: validateTextLength(128, 1, 'Newsletter Title'),
    hooks: {
      beforeChange: [({ value }) => sanitizePlainText(value)],
    },
    required: true,
    label: newslettersLocales.labelTitle,
    localized: true,
  },
  {
    name: 'message',
    type: 'richText',
    required: true,
    label: newslettersLocales.labelMessage,
    localized: true,
  },
  {
    name: 'newsletter sender',
    type: 'ui',
    admin: {
      components: {
        Field: '@bunyaan/payload-marketing/admin/send-newsletter/NewsletterSender',
      },
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'isSent',
        type: 'checkbox',
        label: newslettersLocales.labelIsSent,
        required: false,
        admin: {
          readOnly: true,
          width: '20%',
        },
      },
      {
        name: 'sentAt',
        type: 'date',
        label: newslettersLocales.labelSentAt,
        required: false,
        admin: {
          readOnly: true,
          width: '30%',
        },
      },
    ],
  },
]

/**
 * Creates the fields array for Newsletters, optionally including categories.
 */
export function createNewslettersFields(options: NewslettersOptions = {}): Field[] {
  const { enableCategories = true } = options
  const fields = [...newslettersBaseFields]

  if (enableCategories) {
    fields.push(
      categoryField({
        rootSlug: 'newsletter',
        name: 'categories',
        hasMany: true,
        label: newslettersLocales.labelCategories,
        admin: {
          position: 'sidebar',
          description: newslettersLocales.descCategories,
        },
      }),
    )
  }

  return fields
}

/**
 * Creates a Newsletters collection config with configurable options.
 *
 * @example
 * ```typescript
 * // With default options (categories enabled)
 * const Newsletters = createNewslettersCollection()
 *
 * // Without categories
 * const Newsletters = createNewslettersCollection({ enableCategories: false })
 * ```
 *
 * @param options - Configuration options
 * @returns A CollectionConfig for newsletters
 */
export function createNewslettersCollection(options: NewslettersOptions = {}): CollectionConfig {
  const { enableCategories = true } = options
  return {
    slug: 'newsletters',
    labels: {
      singular: newslettersLocales.singularNewsletter,
      plural: newslettersLocales.pluralNewsletters,
    },
    trash: true,
    admin: {
      useAsTitle: 'title',
      groupBy: true,
      defaultColumns: enableCategories
        ? ['title', 'categories', 'isSent', 'sentAt', 'createdAt']
        : ['title', 'createdAt', 'isSent', 'sentAt'],
      group: newslettersLocales.groupMarketing,
    },
    access: {
      create: adminOrEditor,
      read: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: createNewslettersFields(options),
  }
}

// ── Legacy exports for backward compatibility ────────────────────────────────

/**
 * Default fields for Newsletters collection (with categories enabled).
 * @deprecated Use `createNewslettersFields(options)` instead for configurable categories.
 */
export const newslettersFields: Field[] = createNewslettersFields({ enableCategories: true })

/**
 * Default Newsletters collection config (with categories enabled).
 * @deprecated Use `createNewslettersCollection(options)` instead for configurable options.
 */
export const Newsletters: CollectionConfig = createNewslettersCollection({ enableCategories: true })

export default Newsletters
