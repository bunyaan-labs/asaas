import type { Field, GroupField, TextField } from 'payload'
import { validateUrl } from './validators'

export interface ColourPickerFieldOptions {
  name?: string
  label?: any
  required?: boolean
  defaultValue?: string
  admin?: any
  overrides?: Partial<TextField>
}

export const colourPickerField = (
  options: ColourPickerFieldOptions = {},
  _config?: { type?: string; showPreview?: boolean },
): Field => {
  const {
    name = 'color',
    label = { en: 'Color', ar: 'اللون' },
    required = false,
    defaultValue,
    admin,
    overrides = {},
  } = options

  const defaultField: any = {
    name,
    label,
    type: 'text',
    required,
    defaultValue,
    ...(admin ? { admin } : {}),
    ...overrides,
  }

  return defaultField as Field
}

export type LinkAppearances = 'default' | 'outline'

export interface LinkOptions {
  appearances?: LinkAppearances[] | false
  disableLabel?: boolean
  required?: boolean
  /**
   * Collections that can be linked to for internal references.
   * @default ['pages', 'posts']
   */
  relationTo?: string[]
  overrides?: Partial<GroupField>
}

/**
 * Creates a link field group with configurable options.
 *
 * @example
 * ```typescript
 * // With default options (links to pages and posts)
 * link()
 *
 * // With custom collections
 * link({ relationTo: ['pages', 'articles', 'products'] })
 *
 * // Required link without label
 * link({ required: true, disableLabel: true })
 * ```
 *
 * @param options - Configuration options for the link field
 * @returns A GroupField containing link type, reference/URL, and optional label/appearance
 */
export const link = (options: LinkOptions = {}): Field => {
  const {
    appearances,
    disableLabel = false,
    required = false,
    relationTo = ['pages', 'posts'],
    overrides = {},
  } = options

  const hasInternalTargets = Array.isArray(relationTo) && relationTo.length > 0

  const linkTypes: Field[] = [
    {
      name: 'type',
      type: 'radio',
      admin: {
        layout: 'horizontal',
        width: '50%',
      },
      defaultValue: hasInternalTargets ? 'reference' : 'custom',
      options: [
        ...(hasInternalTargets
          ? [{ label: { en: 'Internal link', ar: 'رابط داخلي' }, value: 'reference' }]
          : []),
        { label: { en: 'Custom URL', ar: 'رابط مخصص' }, value: 'custom' },
      ],
    },
    {
      name: 'newTab',
      type: 'checkbox',
      admin: {
        style: { alignSelf: 'flex-end' },
        width: '50%',
      },
      label: { en: 'Open in new tab', ar: 'فتح في علامة تبويب جديدة' },
    },
    ...(hasInternalTargets
      ? ([
          {
            name: 'reference',
            type: 'relationship',
            admin: {
              condition: (_, siblingData) => siblingData?.type === 'reference',
              width: '50%',
            },
            label: { en: 'Document to link to', ar: 'المستند المرتبط به' },
            relationTo: relationTo as any,
            required,
          },
        ] as Field[])
      : []),
    {
      name: 'url',
      type: 'text',
      admin: {
        condition: hasInternalTargets ? (_, siblingData) => siblingData?.type === 'custom' : undefined,
        width: '50%',
      },
      label: { en: 'Custom URL', ar: 'رابط مخصص' },
      required,
      validate: validateUrl,
    },
  ]

  if (!disableLabel) {
    linkTypes.push({
      name: 'label',
      type: 'text',
      admin: { width: '50%' },
      label: { en: 'Label', ar: 'التسمية' },
      required,
    })
  }

  if (appearances !== false) {
    linkTypes.push({
      name: 'appearance',
      type: 'select',
      defaultValue: 'default',
      options: [
        { label: { en: 'Default', ar: 'افتراضي' }, value: 'default' },
        { label: { en: 'Outline', ar: 'مخطط' }, value: 'outline' },
      ],
    })
  }

  const defaultGroup: any = {
    name: 'link',
    type: 'group',
    admin: { hideGutter: true },
    fields: linkTypes,
    ...overrides,
  }

  return defaultGroup as Field
}
