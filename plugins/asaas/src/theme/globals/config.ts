import type { Field, GlobalConfig } from 'payload'
import { colourPickerField } from '../../core/fields/colourPicker.field'
import { revalidateTheme } from './hooks/revalidateTheme'
import { themeLocales } from './config.locales'
import { adminOrEditor } from '../../core/access/adminOrEditor'
import {
  registerLocales,
  getSupportedLocales,
  getLanguageSelectOptions,
  type LocaleConfig,
} from '../../core/utils/localeRegistry'

export const ARABIC_PRESET_FONTS = [
  { label: 'Arial', value: 'Arial, system-ui, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, Arial, system-ui, sans-serif' },
  {
    label: 'Traditional Arabic',
    value: 'Traditional Arabic, Tahoma, Arial, system-ui, sans-serif',
  },
  { label: 'Simplified Arabic', value: 'Simplified Arabic, Tahoma, Arial, system-ui, sans-serif' },
  { label: 'Amiri', value: 'Amiri, serif' },
  { label: 'Noto Naskh Arabic', value: '"Noto Naskh Arabic", serif' },
  { label: 'Noto Kufi Arabic', value: '"Noto Kufi Arabic", sans-serif' },
  { label: 'Cairo', value: 'Cairo, sans-serif' },
  { label: 'Almarai', value: 'Almarai, sans-serif' },
  { label: 'GE SS', value: '"GE SS", Tahoma, Arial, system-ui, sans-serif' },
  { label: 'DIN Next Arabic', value: '"DIN Next Arabic", Tahoma, Arial, system-ui, sans-serif' },
  { label: 'Dubai', value: 'Dubai, Tahoma, Arial, system-ui, sans-serif' },
  {
    label: 'Vazirmatn (Persian/Arabic)',
    value: '"Vazirmatn", Tahoma, Arial, system-ui, sans-serif',
  },
]

export const LATIN_PRESET_FONTS = [
  { label: 'Arial', value: 'Arial, system-ui, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, system-ui, sans-serif' },
  { label: 'Calibri', value: 'Calibri, Arial, system-ui, sans-serif' },
  { label: 'Verdana', value: 'Verdana, Arial, system-ui, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, Arial, system-ui, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Garamond', value: 'Garamond, "Times New Roman", serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", Arial, system-ui, sans-serif' },
  { label: 'Impact', value: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif' },
  { label: 'Poppins', value: 'Poppins, system-ui, sans-serif' },
  { label: 'Inter', value: '"Inter", system-ui, -apple-system, sans-serif' },
  { label: 'Roboto', value: '"Roboto", system-ui, -apple-system, sans-serif' },
]

export const ALL_PRESET_FONTS = [
  ...LATIN_PRESET_FONTS,
  ...ARABIC_PRESET_FONTS.filter((af) => !LATIN_PRESET_FONTS.some((lf) => lf.label === af.label)),
]

/**
 * Build preset font fields for the Theme global, including all registered locales.
 */
export function buildPresetFontFields(extraLocales?: (string | LocaleConfig)[]): Field[] {
  if (extraLocales && extraLocales.length > 0) {
    registerLocales(extraLocales)
  }

  const registered = getSupportedLocales()

  // Base Arabic and English
  const fields: Field[] = [
    {
      name: 'arabicFontFamily',
      type: 'select',
      label: themeLocales.labelArabicFontFamily,
      required: true,
      admin: {
        width: '50%',
      },
      options: ARABIC_PRESET_FONTS,
      defaultValue: 'Arial, system-ui, sans-serif',
    },
    {
      name: 'englishFontFamily',
      type: 'select',
      label: themeLocales.labelEnglishFontFamily,
      required: true,
      admin: {
        width: '50%',
      },
      options: LATIN_PRESET_FONTS,
      defaultValue: 'Arial, system-ui, sans-serif',
    },
  ]

  // Dynamic preset font fields for all extended locales
  for (const loc of registered) {
    const code = loc.code.toLowerCase()
    if (code === 'en' || code === 'ar') continue

    const fontOptions = loc.rtl ? ARABIC_PRESET_FONTS : LATIN_PRESET_FONTS

    fields.push({
      name: `${code}FontFamily`,
      type: 'select',
      label: {
        en: `${loc.label} Font Family (${loc.code})`,
        ar: `عائلة خط ${loc.label} (${loc.code})`,
      },
      admin: {
        width: '50%',
      },
      options: fontOptions,
      defaultValue: 'Arial, system-ui, sans-serif',
    })
  }

  return fields
}

export const Theme: GlobalConfig = {
  slug: 'theme',
  label: themeLocales.labelTheme,
  admin: {
    group: themeLocales.groupGlobals,
  },
  access: {
    read: () => true,
    update: ({ req }) => Boolean(adminOrEditor({ req })),
  },
  fields: [
    {
      name: 'colors',
      label: themeLocales.labelColors,
      type: 'group',
      fields: [
        {
          name: 'mode',
          label: themeLocales.labelMode,
          type: 'select',
          required: true,
          defaultValue: 'preset',
          options: [
            {
              label: themeLocales.labelCustom,
              value: 'custom',
            },
            {
              label: themeLocales.labelPreset,
              value: 'preset',
            },
          ],
        },
        {
          name: 'preset',
          label: themeLocales.labelPreset1,
          type: 'text',
          defaultValue: 'default_monochrome',
          admin: {
            condition: (_, siblingData) => siblingData?.mode === 'preset',
            components: {
              Field: '@/theme/admin/preset-picker-field/PresetPickerField#PresetPickerField',
            },
          },
        },
        {
          name: 'custom',
          label: themeLocales.labelCustom,
          type: 'group',
          admin: {
            condition: (_, siblingData) => siblingData?.mode === 'custom',
          },
          fields: [
            {
              type: 'row',
              fields: [
                colourPickerField(
                  {
                    name: 'primary',
                    label: themeLocales.labelPrimary,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'secondary',
                    label: themeLocales.labelSecondary,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'accent',
                    label: themeLocales.labelAccent,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'background',
                    label: themeLocales.labelBackground,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
              ],
            },
            {
              type: 'row',
              fields: [
                colourPickerField(
                  {
                    name: 'surface',
                    label: themeLocales.labelSurface,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'textPrimary',
                    label: themeLocales.labelTextPrimary,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'textSecondary',
                    label: themeLocales.labelTextSecondary,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'border',
                    label: themeLocales.labelBorder,
                    required: true,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
              ],
            },
            {
              type: 'row',
              fields: [
                colourPickerField(
                  {
                    name: 'headerBg',
                    label: themeLocales.labelHeaderBg,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'headerText',
                    label: themeLocales.labelHeaderText,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'footerBg',
                    label: themeLocales.labelFooterBg,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
                colourPickerField(
                  {
                    name: 'footerText',
                    label: themeLocales.labelFooterText,
                    admin: {
                      width: '25%',
                    },
                  },
                  {
                    type: 'hex',
                    showPreview: true,
                  },
                ),
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'typography',
      label: themeLocales.labelTypography,
      type: 'group',
      fields: [
        {
          name: 'fontSource',
          label: themeLocales.labelFontSource,
          type: 'select',
          required: true,
          defaultValue: 'preset',
          options: [
            {
              label: themeLocales.labelPreset2,
              value: 'preset',
            },
            {
              label: themeLocales.labelGoogle,
              value: 'google',
            },
          ],
        },
        {
          name: 'googleFontUrl',
          label: themeLocales.labelGoogleFontUrl,
          type: 'text',
          admin: {
            condition: (_, siblingData) => siblingData?.fontSource === 'google',
            description: 'Paste a Google Fonts CSS URL (fonts.googleapis.com/css2?...).',
          },
        },
        {
          type: 'row',
          admin: {
            condition: (_, siblingData) => siblingData?.fontSource === 'preset',
          },
          fields: buildPresetFontFields(),
        },
        {
          name: 'localeFonts',
          label: themeLocales.labelLocaleFonts,
          type: 'array',
          admin: {
            initCollapsed: true,
            description:
              'Configure custom font families, Google Fonts URLs, or overrides for specific frontend locales.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'locale',
                  type: 'select',
                  label: themeLocales.labelLocale,
                  required: true,
                  options: getLanguageSelectOptions(),
                  admin: {
                    width: '33%',
                  },
                },
                {
                  name: 'fontSource',
                  type: 'select',
                  label: themeLocales.labelFontSource,
                  defaultValue: 'preset',
                  options: [
                    {
                      label: themeLocales.labelPreset2,
                      value: 'preset',
                    },
                    {
                      label: themeLocales.labelGoogle,
                      value: 'google',
                    },
                    {
                      label: themeLocales.labelCustomFontFamily,
                      value: 'custom',
                    },
                  ],
                  admin: {
                    width: '33%',
                  },
                },
                {
                  name: 'presetFont',
                  type: 'select',
                  label: themeLocales.labelPresetFont,
                  admin: {
                    width: '34%',
                    condition: (_, siblingData) =>
                      siblingData?.fontSource === 'preset' || !siblingData?.fontSource,
                  },
                  options: ALL_PRESET_FONTS,
                  defaultValue: 'Arial, system-ui, sans-serif',
                },
              ],
            },
            {
              name: 'googleFontUrl',
              type: 'text',
              label: themeLocales.labelGoogleFontUrlLocale,
              admin: {
                condition: (_, siblingData) => siblingData?.fontSource === 'google',
                description:
                  'Paste a Google Fonts CSS2 URL for this locale (e.g. https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap).',
              },
            },
            {
              name: 'customFontFamily',
              type: 'text',
              label: themeLocales.labelCustomFontFamily,
              admin: {
                condition: (_, siblingData) => siblingData?.fontSource === 'custom',
                description: 'CSS font-family string (e.g. "Vazirmatn", Tahoma, sans-serif).',
              },
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateTheme],
  },
}

/**
 * Dynamically builds the Theme global with font options populated for all registered locales.
 */
export function buildThemeGlobal(extraLocales?: (string | LocaleConfig)[]): GlobalConfig {
  const dynamicPresetFields = buildPresetFontFields(extraLocales)

  return {
    ...Theme,
    fields: Theme.fields.map((field) => {
      if (field.type === 'group' && 'name' in field && field.name === 'typography') {
        return {
          ...field,
          fields: field.fields.map((subField) => {
            if (
              subField.type === 'row' &&
              subField.admin?.condition &&
              Array.isArray(subField.fields)
            ) {
              return {
                ...subField,
                fields: dynamicPresetFields,
              }
            }
            return subField
          }),
        }
      }
      return field
    }),
  }
}
