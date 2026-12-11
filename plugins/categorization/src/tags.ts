import type { CollectionConfig, Field } from 'payload'
import { anyone, adminOrEditor } from './auth/roleChecks'
import { validateTextLength } from './utils/validators'
import { colourPickerField } from './utils/fields'
import { tagsLocales } from './tags.locales'
import { sanitizeTag, tagToSlug, DEFAULT_MAX_TAG_LENGTH } from './utils/tagSanitizer'

export interface CreateTagsOptions {
  maxTagLength?: number
  adminGroup?: string | Record<string, string>
}

/**
 * Creates the tags collection fields array with configurable validation.
 */
export function createTagsFields(options?: { maxTagLength?: number }): Field[] {
  const maxLength = options?.maxTagLength || DEFAULT_MAX_TAG_LENGTH

  return [
    {
      name: 'tag',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      maxLength,
      label: tagsLocales.labelTag,
      validate: validateTextLength(maxLength, 1, 'Tag'),
      admin: {
        description: tagsLocales.descriptionTag,
      },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            const candidate = value || data?.tag
            if (candidate) {
              return sanitizeTag(candidate)
            }
            return value
          },
        ],
      },
    },
    {
      name: 'label',
      type: 'text',
      index: true,
      maxLength: maxLength + 20,
      label: tagsLocales.labelLabel,
      admin: {
        description: {
          en: 'Display name. Automatically synced with tag text if not specified.',
          ar: 'اسم العرض. يتطابق تلقائياً مع نص الوسم إذا لم يتم تحديده.',
        },
      },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            if (!value && data?.tag) {
              return sanitizeTag(data.tag)
            }
            return value ? sanitizeTag(value) : value
          },
        ],
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: tagsLocales.labelSlug,
      admin: {
        position: 'sidebar',
        description: tagsLocales.descriptionSlug,
      },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            if (!value && (data?.tag || data?.label)) {
              return tagToSlug(data.tag || data.label)
            }
            return value ? tagToSlug(value) : value
          },
        ],
      },
    },
    colourPickerField(
      {
        name: 'color',
        label: tagsLocales.labelColor,
      },
      {
        type: 'hex',
        showPreview: true,
      },
    ),
    {
      name: 'description',
      type: 'textarea',
      label: tagsLocales.labelDescription,
      admin: {
        description: {
          en: 'Optional description or context for this tag.',
          ar: 'وصف أو سياق اختياري لهذا الوسم.',
        },
      },
    },
    {
      name: 'usageCount',
      type: 'number',
      label: tagsLocales.labelUsageCount,
      defaultValue: 0,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: {
          en: 'Tracked usage count across associated documents.',
          ar: 'عدد مرات استخدام هذا الوسم عبر المستندات المرتبطة.',
        },
      },
    },
  ]
}

/** Default tags fields */
export const tagsFields: Field[] = createTagsFields()

/**
 * Creates the Tags CollectionConfig with configurable options.
 */
export function createTagsCollection(options?: CreateTagsOptions): CollectionConfig {
  return {
    slug: 'tags',
    labels: {
      singular: tagsLocales.singularTag,
      plural: tagsLocales.pluralTags,
    },
    access: {
      create: adminOrEditor,
      delete: adminOrEditor,
      read: anyone,
      update: adminOrEditor,
    },
    admin: {
      useAsTitle: 'tag',
      defaultColumns: ['tag', 'label', 'slug', 'color', 'usageCount', 'updatedAt'],
      group: options?.adminGroup || tagsLocales.groupContent,
    },
    fields: createTagsFields({ maxTagLength: options?.maxTagLength }),
  }
}

/** Default Tags collection */
export const Tags: CollectionConfig = createTagsCollection()
