import type { Field, Tab } from 'payload'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'

export interface SeoFieldOptions {
  /**
   * Field group or tab name.
   * @default 'meta'
   */
  name?: string

  /**
   * Field or tab label.
   */
  label?: Record<string, string> | string

  /**
   * Upload collection slug for the SEO share image.
   * @default 'page-media'
   */
  uploadsCollection?: string

  /**
   * Whether the title, preview, and description have automated generation functions configured.
   * @default true
   */
  hasGenerateFn?: boolean

  /**
   * Dot-notation path to the meta title field.
   * @default `${name}.title`
   */
  titlePath?: string

  /**
   * Dot-notation path to the meta description field.
   * @default `${name}.description`
   */
  descriptionPath?: string

  /**
   * Dot-notation path to the meta image field.
   * @default `${name}.image`
   */
  imagePath?: string
}

/**
 * Returns an array of standard Payload SEO fields (Overview, Title, Image, Description, Preview).
 * Can be spread into any collection's `fields` or `tabs` definition.
 */
export function seoFields(options: SeoFieldOptions = {}): Field[] {
  const groupName = options.name || 'meta'
  const titlePath = options.titlePath ?? `${groupName}.title`
  const descriptionPath = options.descriptionPath ?? `${groupName}.description`
  const imagePath = options.imagePath ?? `${groupName}.image`
  const uploadsCollection = options.uploadsCollection ?? 'page-media'
  const hasGenerateFn = options.hasGenerateFn ?? true

  return [
    OverviewField({
      titlePath,
      descriptionPath,
      imagePath,
    }),
    MetaTitleField({
      hasGenerateFn,
    }),
    MetaImageField({
      relationTo: uploadsCollection as any,
    }),
    MetaDescriptionField({}),
    PreviewField({
      hasGenerateFn,
      titlePath,
      descriptionPath,
    }),
  ]
}

/**
 * Returns a group field containing all standard SEO fields.
 * Ideal for non-tabbed collections or globals.
 */
export function seoField(options: SeoFieldOptions = {}): Field {
  return {
    name: options.name || 'meta',
    type: 'group',
    label: options.label ?? { en: 'SEO & Social Meta', ar: 'السيو وبيانات المشاركة' },
    fields: seoFields(options),
  }
}

/**
 * Returns a tab containing all standard SEO fields.
 * Ideal for collections with a tabbed layout (e.g. Content, Media, SEO).
 */
export function seoTab(options: SeoFieldOptions = {}): Tab {
  return {
    name: options.name || 'meta',
    label: options.label ?? { en: 'SEO', ar: 'السيو' },
    fields: seoFields(options),
  }
}
