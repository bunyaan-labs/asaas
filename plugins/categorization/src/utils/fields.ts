import type { Field, GroupField, TextField, SelectField } from 'payload'
import { deepMerge } from './deepMerge'

export interface ColourPickerFieldOptions {
  name?: string
  label?: any
  required?: boolean
  defaultValue?: string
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
    overrides = {},
  } = options

  const defaultField: TextField = {
    name,
    label,
    type: 'text',
    required,
    defaultValue,
    admin: {
      description: {
        en: 'Hex color code (e.g., #3b82f6)',
        ar: 'كود اللون السداسي (مثال: #3b82f6)',
      },
    },
  }

  return deepMerge(defaultField, overrides)
}

/**
 * Icon type options for the category icon field.
 */
export type IconType = 'preset' | 'emoji' | 'url' | 'lucide'

/**
 * Available preset icons from react-icons/lu (Lucide).
 * These are the icons available in the admin UI icon picker.
 */
export const ICON_PRESETS = [
  'LuFolder',
  'LuPackage',
  'LuShoppingBag',
  'LuBoxes',
  'LuSmartphone',
  'LuLaptop',
  'LuShirt',
  'LuCoffee',
  'LuTag',
  'LuBookmark',
  'LuStar',
  'LuHeart',
  'LuGlobe',
  'LuSparkles',
  'LuHome',
  'LuCar',
  'LuMusic',
  'LuCamera',
  'LuGamepad',
  'LuBook',
] as const

export type PresetIconName = (typeof ICON_PRESETS)[number]

export interface IconFieldOptions {
  name?: string
  label?: any
  /** Whether to include the upload option for custom icons. Requires a media collection. */
  allowUpload?: boolean
  /** The collection slug for media uploads. @default 'media' */
  mediaCollection?: string
  overrides?: Partial<GroupField>
}

/**
 * Creates a flexible icon field that supports multiple icon sources:
 * - preset: Pre-defined Lucide icons
 * - emoji: Unicode emoji characters
 * - url: External image URL
 * - lucide: Any Lucide icon name (not just presets)
 *
 * @example
 * ```typescript
 * // Basic usage
 * iconField()
 *
 * // With upload support
 * iconField({ allowUpload: true, mediaCollection: 'media' })
 * ```
 */
export const iconField = (options: IconFieldOptions = {}): Field => {
  const {
    name = 'icon',
    label = { en: 'Icon', ar: 'الأيقونة' },
    allowUpload = false,
    mediaCollection = 'media',
    overrides = {},
  } = options

  // Build type options
  const typeOptions: SelectField['options'] = [
    { label: { en: 'Preset Icon', ar: 'أيقونة مُعدة' }, value: 'preset' },
    { label: { en: 'Emoji', ar: 'إيموجي' }, value: 'emoji' },
    { label: { en: 'Image URL', ar: 'رابط صورة' }, value: 'url' },
    { label: { en: 'Lucide Icon Name', ar: 'اسم أيقونة Lucide' }, value: 'lucide' },
  ]

  // Build preset icon options
  const presetOptions: SelectField['options'] = ICON_PRESETS.map((iconName) => ({
    label: iconName.replace('Lu', ''),
    value: iconName,
  }))

  // Build fields array
  const fields: Field[] = [
    {
      name: 'type',
      type: 'select',
      label: { en: 'Icon Type', ar: 'نوع الأيقونة' },
      defaultValue: 'preset',
      options: typeOptions,
      admin: {
        description: {
          en: 'Choose how to specify the icon',
          ar: 'اختر طريقة تحديد الأيقونة',
        },
      },
    },
    // Preset icon selector
    {
      name: 'preset',
      type: 'select',
      label: { en: 'Select Icon', ar: 'اختر الأيقونة' },
      options: presetOptions,
      defaultValue: 'LuFolder',
      admin: {
        condition: (data, siblingData) => siblingData?.type === 'preset',
      },
    },
    // Emoji input
    {
      name: 'emoji',
      type: 'text',
      label: { en: 'Emoji', ar: 'إيموجي' },
      maxLength: 10,
      admin: {
        condition: (data, siblingData) => siblingData?.type === 'emoji',
        description: {
          en: 'Enter an emoji character (e.g., 📦, 🛒, ⭐)',
          ar: 'أدخل حرف إيموجي (مثال: 📦، 🛒، ⭐)',
        },
      },
    },
    // URL input
    {
      name: 'url',
      type: 'text',
      label: { en: 'Image URL', ar: 'رابط الصورة' },
      admin: {
        condition: (data, siblingData) => siblingData?.type === 'url',
        description: {
          en: 'Enter a URL to an icon image (PNG, SVG, etc.)',
          ar: 'أدخل رابط صورة الأيقونة (PNG، SVG، إلخ)',
        },
      },
    },
    // Lucide icon name (any valid Lucide icon)
    {
      name: 'lucide',
      type: 'text',
      label: { en: 'Lucide Icon Name', ar: 'اسم أيقونة Lucide' },
      admin: {
        condition: (data, siblingData) => siblingData?.type === 'lucide',
        description: {
          en: 'Enter any Lucide icon name (e.g., "User", "Settings", "Bell")',
          ar: 'أدخل اسم أي أيقونة Lucide (مثال: "User"، "Settings"، "Bell")',
        },
      },
    },
  ]

  // Add upload field if enabled
  if (allowUpload) {
    // Add upload option to type selector
    typeOptions.push({
      label: { en: 'Upload Image', ar: 'رفع صورة' },
      value: 'upload',
    })

    fields.push({
      name: 'upload',
      type: 'upload',
      relationTo: mediaCollection as any,
      label: { en: 'Upload Icon', ar: 'رفع أيقونة' },
      admin: {
        condition: (data, siblingData) => siblingData?.type === 'upload',
        description: {
          en: 'Upload a custom icon image',
          ar: 'ارفع صورة أيقونة مخصصة',
        },
      },
    })
  }

  // Legacy support: Add 'name' field for backward compatibility
  // Old format stored icons as { type: 'name', name: 'LuFolder' }
  fields.push({
    name: 'name',
    type: 'text',
    admin: {
      hidden: true,
      description: 'Legacy field for backward compatibility',
    },
  })

  const defaultField: GroupField = {
    name,
    label,
    type: 'group',
    admin: {
      hideGutter: true,
    },
    fields,
  }

  return deepMerge(defaultField, overrides)
}

/**
 * Helper to resolve an icon value to a renderable format.
 * Use this in your frontend components to handle all icon types.
 *
 * @example
 * ```typescript
 * const icon = resolveIconValue(category.icon)
 * if (icon.type === 'preset') {
 *   // Render Lucide icon by name
 * } else if (icon.type === 'emoji') {
 *   // Render emoji text
 * } else if (icon.type === 'url') {
 *   // Render <img> tag
 * }
 * ```
 */
export interface ResolvedIcon {
  type: 'preset' | 'emoji' | 'url' | 'lucide' | 'upload' | 'none'
  value: string | null
  uploadId?: string
}

export function resolveIconValue(icon: any): ResolvedIcon {
  if (!icon) {
    return { type: 'none', value: null }
  }

  // Handle legacy format: { type: 'name', name: 'LuFolder' }
  if (icon.type === 'name' && icon.name) {
    return { type: 'preset', value: icon.name }
  }

  // Handle new format
  const iconType = icon.type as IconType | 'upload'

  switch (iconType) {
    case 'preset':
      return { type: 'preset', value: icon.preset || null }
    case 'emoji':
      return { type: 'emoji', value: icon.emoji || null }
    case 'url':
      return { type: 'url', value: icon.url || null }
    case 'lucide':
      return { type: 'lucide', value: icon.lucide || null }
    case 'upload':
      const uploadId = typeof icon.upload === 'string' ? icon.upload : icon.upload?.id
      return { type: 'upload', value: null, uploadId }
    default:
      // Fallback: check for legacy name field
      if (icon.name) {
        return { type: 'preset', value: icon.name }
      }
      return { type: 'none', value: null }
  }
}
