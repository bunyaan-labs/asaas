import type { Block, Field, GroupField } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { buttonField } from '../../core/fields/button.field'

export type LocalizedLabel =
  | string
  | {
      en: string
      ar: string
      [locale: string]: string
    }

export type AsaasBlockGroup =
  | 'Hero & Media'
  | 'Content & Layout'
  | 'eCommerce'
  | 'Reservations'
  | 'Auth & Accounts'
  | 'Marketing'
  | 'Essentials'
  | (string & {})

export interface DefineBlockOptions {
  /** Unique Payload block slug (camelCase or kebab-case, e.g. `'brandBookingWizard'`). */
  slug: string
  /** Singular and plural labels displayed in the Payload Admin block picker. */
  labels: {
    singular: LocalizedLabel
    plural: LocalizedLabel
  }
  /** Payload Admin block group (defaults to `'Content & Layout'`). */
  group?: AsaasBlockGroup
  /** Generated TypeScript interface name (defaults to `<PascalSlug>BlockProps`). */
  interfaceName?: string
  /** Optional preview thumbnail URL shown in the block picker modal. */
  imageURL?: string
  /**
   * Automatically prepends a standard `alternateBgColor` checkbox field so the block
   * participates in Asaas's Light/Dark alternating surface system (`bg-background` / `bg-surface`).
   * @default true
   */
  includeAlternateBg?: boolean
  /** Payload fields array for this block. */
  fields: Field[]
  /** Extra Payload `block.admin` options. */
  admin?: Omit<NonNullable<Block['admin']>, 'group'>
}

function toPascalInterfaceName(slug: string): string {
  const cleaned = slug
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
    .replace(/^[a-z]/, (c) => c.toUpperCase())
  return cleaned.endsWith('BlockProps') ? cleaned : `${cleaned}BlockProps`
}

/**
 * Typed helper to declare bilingual / multi-locale block admin label dictionaries.
 */
export function createBlockLocales<
  T extends Record<string, { en: string; ar: string; [locale: string]: string }>,
>(locales: T): T {
  return locales
}

/**
 * Pre-built standard Asaas schema field builders matching Payload Admin conventions,
 * localization (`localized: true`), `page-media` uploads, and Frontend Inline Editor support.
 */
export const commonBlockFields = {
  /** Standard `alternateBgColor` checkbox synced with `useAsaas().theme.sectionBg(alternateBgColor)`. */
  alternateBgColor(overrides?: Partial<Field>): Field {
    return {
      name: 'alternateBgColor',
      type: 'checkbox',
      defaultValue: false,
      label: {
        en: 'Use Alternate Background Color',
        ar: 'استخدام لون خلفية بديل',
      },
      ...overrides,
    } as Field
  },

  /** Localized section header fields (`eyebrow`, `heading`, `subtitle`) ready for `<EditableText>`. */
  sectionHeader(options?: {
    eyebrowName?: string
    headingName?: string
    subtitleName?: string
    includeEyebrow?: boolean
    includeSubtitle?: boolean
    headingRequired?: boolean
  }): Field[] {
    const {
      eyebrowName = 'eyebrow',
      headingName = 'heading',
      subtitleName = 'subtitle',
      includeEyebrow = false,
      includeSubtitle = true,
      headingRequired = false,
    } = options ?? {}

    const result: Field[] = []

    if (includeEyebrow) {
      result.push({
        name: eyebrowName,
        type: 'text',
        localized: true,
        label: {
          en: 'Eyebrow / Badge Text',
          ar: 'النص العلوي / الشارة',
        },
      })
    }

    result.push({
      name: headingName,
      type: 'text',
      localized: true,
      required: headingRequired,
      label: {
        en: 'Heading',
        ar: 'العنوان الرئيسي',
      },
    })

    if (includeSubtitle) {
      result.push({
        name: subtitleName,
        type: 'textarea',
        localized: true,
        label: {
          en: 'Subtitle / Description',
          ar: 'العنوان الفرعي / الوصف',
        },
      })
    }

    return result
  },

  /** Inline-editable image upload group bound to Asaas's canonical `page-media` upload collection. */
  mediaImage(options?: {
    name?: string
    label?: LocalizedLabel
    required?: boolean
  }): Field {
    const {
      name = 'image',
      label = { en: 'Image', ar: 'الصورة' },
      required = false,
    } = options ?? {}

    return editableImageField({
      relationTo: 'page-media',
      asGroup: true,
      required,
      overrides: {
        name,
        label,
      },
    })
  },

  /** Full Asaas theme-aware CTA button group compatible with `resolveButtonFieldProps` & `<AsaasButton>`. */
  ctaButton(options?: {
    required?: boolean
    overrides?: Partial<GroupField>
  }): Field {
    return buttonField({
      required: options?.required ?? false,
      asGroup: true,
      overrides: options?.overrides,
    })
  },
}

/**
 * Defines a Payload CMS block pre-configured with Asaas conventions:
 * bilingual labels, Admin grouping, TypeScript `interfaceName`, and optional
 * `alternateBgColor` field. Safe to import directly in `payload.config.ts` and CLI scripts.
 */
export function defineBlock(options: DefineBlockOptions): Block {
  const {
    slug,
    labels,
    group = 'Content & Layout',
    interfaceName,
    imageURL,
    includeAlternateBg = true,
    fields,
    admin,
  } = options

  const hasAlternateBg = fields.some((f) => 'name' in f && f.name === 'alternateBgColor')
  const resolvedFields =
    includeAlternateBg && !hasAlternateBg
      ? [commonBlockFields.alternateBgColor(), ...fields]
      : fields

  return {
    slug,
    labels,
    interfaceName: interfaceName || toPascalInterfaceName(slug),
    ...(imageURL ? { imageURL } : {}),
    admin: {
      ...(admin || {}),
      group,
    },
    fields: resolvedFields,
  }
}
