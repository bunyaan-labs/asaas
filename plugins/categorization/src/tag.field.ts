import type { Field } from 'payload'
import { deepMerge } from './utils/deepMerge'
import { isPluginEnabled, warnIfNotInitialized } from './pluginState'

export interface TagFieldArgs {
  /** Field name in document schema. @default 'tags' */
  name?: string
  /** Field label */
  label?: Record<string, string> | string
  /** Whether the field is required. @default false */
  required?: boolean
  /** Maximum number of tags allowed for this document */
  maxTags?: number
  /** Admin options overrides */
  admin?: Record<string, any>
  /** Additional field overrides */
  overrides?: Partial<Field>
  /**
   * Behavior when categorization plugin is disabled. @default 'hidden'
   */
  whenDisabled?: 'hidden' | 'error' | 'warn'
}

/**
 * Creates a hidden no-op field when the plugin is disabled.
 */
function createDisabledTagField(name: string): Field {
  return {
    name,
    type: 'text',
    admin: {
      hidden: true,
      description: 'Tag field disabled - categorization plugin is not enabled',
    },
  }
}

/**
 * tagField - Reusable Payload field generator for multi-tag assignment with autocomplete,
 * pill UI representation, and on-the-fly tag creation.
 *
 * Saves tags as an array of objects containing the tag ID and tag text/label.
 *
 * @example
 * ```typescript
 * import { tagField } from '@bunyaan/payload-categorization'
 *
 * const Posts: CollectionConfig = {
 *   slug: 'posts',
 *   fields: [
 *     tagField({ name: 'tags' }),
 *   ],
 * }
 * ```
 */
export function tagField({
  name = 'tags',
  label = { en: 'Tags', ar: 'الوسوم' },
  required = false,
  maxTags,
  admin = {},
  overrides = {},
  whenDisabled = 'hidden',
}: TagFieldArgs = {}): Field {
  warnIfNotInitialized('tagField')

  if (!isPluginEnabled()) {
    if (whenDisabled === 'error') {
      throw new Error(
        `[payload-categorization] tagField('${name}') was called but the plugin is disabled. ` +
          `Either enable the plugin or remove tagField from your collection.`,
      )
    }
    if (whenDisabled === 'warn') {
      console.warn(
        `[payload-categorization] tagField('${name}') returning hidden field because plugin is disabled.`,
      )
    }
    return createDisabledTagField(name)
  }

  const baseField: Record<string, any> = {
    name,
    type: 'json',
    label,
    required,
    admin: {
      components: {
        Field: {
          path: '@bunyaan/payload-categorization/admin/TagField#TagField',
          clientProps: {
            maxTags,
          },
        },
      },
      ...admin,
    },
    validate: (value: any) => {
      let items = value
      if (typeof items === 'string') {
        try {
          items = JSON.parse(items)
        } catch {
          items = null
        }
      }
      if (required && (!Array.isArray(items) || items.length === 0)) {
        return 'At least one tag is required'
      }
      if (maxTags && Array.isArray(items) && items.length > maxTags) {
        return `Cannot exceed ${maxTags} tags`
      }
      return true
    },
    hooks: {
      beforeValidate: [
        ({ value }: any) => {
          if (!value) return value
          let items = value
          if (typeof items === 'string') {
            try {
              items = JSON.parse(items)
            } catch {
              return []
            }
          }
          if (!Array.isArray(items)) return []
          return items
            .map((item: any) => {
              if (!item || typeof item !== 'object') return null
              const tagId =
                item.tagId ||
                (typeof item.tag === 'object' && item.tag !== null ? item.tag.id : item.tag)
              const tagLabel =
                item.label ||
                (typeof item.tag === 'object' && item.tag !== null
                  ? item.tag.label || item.tag.tag
                  : '') ||
                String(tagId)
              if (!tagId) return null
              return {
                id: String(tagId),
                tag: String(tagId),
                tagId: String(tagId),
                label: String(tagLabel).trim(),
              }
            })
            .filter(Boolean)
        },
      ],
    },
  }

  return deepMerge(baseField, overrides) as Field
}

export default tagField
