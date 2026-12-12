import type { Field } from 'payload'

export interface RelationalMediaPreviewFieldOptions {
  /**
   * UI field name in schema. Defaults to `${targetField}Preview`.
   */
  name?: string
  /**
   * Field label.
   */
  label?: string | Record<string, string>
  /**
   * Custom title displayed inside the preview box container.
   */
  title?: string | Record<string, string>
  /**
   * Target upload/media collection slug (e.g. 'contact-media', 'media', 'files', 'page-media').
   */
  relationTo: string
  /**
   * Target field name in the current collection containing the relationship (e.g. 'attachments', 'gallery', 'documents').
   */
  targetField: string
  /**
   * Sub-property name if the targetField is an array of objects (e.g. 'attachment', 'image', 'file').
   */
  relationField?: string
  /**
   * Custom component path for Payload admin import map.
   * Defaults to '@/admin/components/RelationalMediaPreview#RelationalMediaPreview'.
   */
  component?: string
  /**
   * Additional admin configuration for the UI field.
   */
  admin?: Record<string, any>
  /**
   * Additional custom metadata for the field.
   */
  custom?: Record<string, any>
}

/**
 * Creates a reusable Payload UI Field that renders an interactive relational media preview
 * with thumbnail grid, lightbox zoom modal, PDF viewer, and download capability.
 *
 * Can be added to ANY collection to preview related uploads:
 *
 * @example
 * ```ts
 * import { relationalMediaPreviewField } from '@bunyaan/asaas/fields'
 *
 * export const Contacts: CollectionConfig = {
 *   slug: 'contacts',
 *   fields: [
 *     {
 *       name: 'attachments',
 *       type: 'array',
 *       fields: [{ name: 'attachment', type: 'upload', relationTo: 'contact-media' }],
 *     },
 *     // Automatically renders document and image preview tiles for attachments
 *     relationalMediaPreviewField({
 *       relationTo: 'contact-media',
 *       targetField: 'attachments',
 *       relationField: 'attachment',
 *     }),
 *   ],
 * }
 * ```
 */
export function relationalMediaPreviewField(options: RelationalMediaPreviewFieldOptions): Field {
  const {
    name = `${options.targetField}Preview`,
    label,
    title,
    relationTo,
    targetField,
    relationField,
    component = '@bunyaan/asaas/admin/RelationalMediaPreview#RelationalMediaPreview',
    admin = {},
    custom = {},
  } = options

  return {
    name,
    type: 'ui',
    label,
    custom: {
      relationTo,
      targetField,
      relationField,
      title,
      ...custom,
    },
    admin: {
      ...admin,
      custom: {
        relationTo,
        targetField,
        relationField,
        title,
        ...(admin.custom || {}),
        ...custom,
      },
      components: {
        Field: component,
        ...(admin.components || {}),
      },
    },
  }
}
