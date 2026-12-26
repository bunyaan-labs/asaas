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
          admin: {
            description: themeLocales.descMode,
          },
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
              Field: '@bunyaan/asaas/admin/PresetPickerField#PresetPickerField',
            },
          },
        },
        {
          name: 'custom',
          label: themeLocales.labelCustom,
          type: 'group',
          admin: {
            condition: (_, siblingData) => siblingData?.mode === 'custom',
            description: themeLocales.descCustom,
          },
          fields: [
            {
              type: 'tabs',
              tabs: [
                {
                  label: themeLocales.tabLightTheme,
                  description: themeLocales.descLightThemeTab,
                  fields: [
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionBrandLight,
                      admin: {
                        initCollapsed: false,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'primary',
                              label: themeLocales.labelCustomPrimary,
                              required: true,
                              defaultValue: '#000000',
                              admin: {
                                width: '50%',
                                placeholder: '#000000',
                                description: themeLocales.descCustomPrimary,
                              },
                            }),
                            colourPickerField({
                              name: 'secondary',
                              label: themeLocales.labelCustomSecondary,
                              required: true,
                              defaultValue: '#52525b',
                              admin: {
                                width: '50%',
                                placeholder: '#52525B',
                                description: themeLocales.descCustomSecondary,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'accent',
                              label: themeLocales.labelCustomAccent,
                              required: true,
                              defaultValue: '#27272a',
                              admin: {
                                width: '50%',
                                placeholder: '#27272A',
                                description: themeLocales.descCustomAccent,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionSurfacesLight,
                      admin: {
                        initCollapsed: false,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'background',
                              label: themeLocales.labelCustomBackground,
                              required: true,
                              defaultValue: '#ffffff',
                              admin: {
                                width: '50%',
                                placeholder: '#FFFFFF',
                                description: themeLocales.descCustomBackground,
                              },
                            }),
                            colourPickerField({
                              name: 'surface',
                              label: themeLocales.labelCustomSurface,
                              required: true,
                              defaultValue: '#f4f4f5',
                              admin: {
                                width: '50%',
                                placeholder: '#F4F4F5',
                                description: themeLocales.descCustomSurface,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'textPrimary',
                              label: themeLocales.labelCustomTextPrimary,
                              required: true,
                              defaultValue: '#09090b',
                              admin: {
                                width: '50%',
                                placeholder: '#09090B',
                                description: themeLocales.descCustomTextPrimary,
                              },
                            }),
                            colourPickerField({
                              name: 'textSecondary',
                              label: themeLocales.labelCustomTextSecondary,
                              required: true,
                              defaultValue: '#71717a',
                              admin: {
                                width: '50%',
                                placeholder: '#71717A',
                                description: themeLocales.descCustomTextSecondary,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'border',
                              label: themeLocales.labelCustomBorder,
                              required: true,
                              defaultValue: '#e4e4e7',
                              admin: {
                                width: '50%',
                                placeholder: '#E4E4E7',
                                description: themeLocales.descCustomBorder,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionHeaderFooterLight,
                      admin: {
                        initCollapsed: true,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'headerBg',
                              label: themeLocales.labelCustomHeaderBg,
                              admin: {
                                width: '50%',
                                placeholder: '#000000',
                                description: themeLocales.descCustomHeaderBg,
                              },
                            }),
                            colourPickerField({
                              name: 'headerText',
                              label: themeLocales.labelCustomHeaderText,
                              admin: {
                                width: '50%',
                                placeholder: '#FFFFFF',
                                description: themeLocales.descCustomHeaderText,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'footerBg',
                              label: themeLocales.labelCustomFooterBg,
                              admin: {
                                width: '50%',
                                placeholder: '#000000',
                                description: themeLocales.descCustomFooterBg,
                              },
                            }),
                            colourPickerField({
                              name: 'footerText',
                              label: themeLocales.labelCustomFooterText,
                              admin: {
                                width: '50%',
                                placeholder: '#FFFFFF',
                                description: themeLocales.descCustomFooterText,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  label: themeLocales.tabDarkTheme,
                  description: themeLocales.descDarkThemeTab,
                  fields: [
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionBrandDark,
                      admin: {
                        initCollapsed: false,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkPrimary',
                              label: themeLocales.labelDarkPrimary,
                              admin: {
                                width: '50%',
                                placeholder: '#60A5FA',
                                description: themeLocales.descDarkPrimary,
                              },
                            }),
                            colourPickerField({
                              name: 'darkSecondary',
                              label: themeLocales.labelDarkSecondary,
                              admin: {
                                width: '50%',
                                placeholder: '#3F3F46',
                                description: themeLocales.descDarkSecondary,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkAccent',
                              label: themeLocales.labelDarkAccent,
                              admin: {
                                width: '50%',
                                placeholder: '#38BDF8',
                                description: themeLocales.descDarkAccent,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionSurfacesDark,
                      admin: {
                        initCollapsed: false,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkBackground',
                              label: themeLocales.labelDarkBackground,
                              admin: {
                                width: '50%',
                                placeholder: '#09090B',
                                description: themeLocales.descDarkBackground,
                              },
                            }),
                            colourPickerField({
                              name: 'darkSurface',
                              label: themeLocales.labelDarkSurface,
                              admin: {
                                width: '50%',
                                placeholder: '#18181B',
                                description: themeLocales.descDarkSurface,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkTextPrimary',
                              label: themeLocales.labelDarkTextPrimary,
                              admin: {
                                width: '50%',
                                placeholder: '#FAFAFA',
                                description: themeLocales.descDarkTextPrimary,
                              },
                            }),
                            colourPickerField({
                              name: 'darkTextSecondary',
                              label: themeLocales.labelDarkTextSecondary,
                              admin: {
                                width: '50%',
                                placeholder: '#A1A1AA',
                                description: themeLocales.descDarkTextSecondary,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkBorder',
                              label: themeLocales.labelDarkBorder,
                              admin: {
                                width: '50%',
                                placeholder: '#27272A',
                                description: themeLocales.descDarkBorder,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                    {
                      type: 'collapsible',
                      label: themeLocales.sectionHeaderFooterDark,
                      admin: {
                        initCollapsed: true,
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkHeaderBg',
                              label: themeLocales.labelDarkHeaderBg,
                              admin: {
                                width: '50%',
                                placeholder: '#09090B',
                                description: themeLocales.descDarkHeaderBg,
                              },
                            }),
                            colourPickerField({
                              name: 'darkHeaderText',
                              label: themeLocales.labelDarkHeaderText,
                              admin: {
                                width: '50%',
                                placeholder: '#FAFAFA',
                                description: themeLocales.descDarkHeaderText,
                              },
                            }),
                          ],
                        },
                        {
                          type: 'row',
                          fields: [
                            colourPickerField({
                              name: 'darkFooterBg',
                              label: themeLocales.labelDarkFooterBg,
                              admin: {
                                width: '50%',
                                placeholder: '#09090B',
                                description: themeLocales.descDarkFooterBg,
                              },
                            }),
                            colourPickerField({
                              name: 'darkFooterText',
                              label: themeLocales.labelDarkFooterText,
                              admin: {
                                width: '50%',
                                placeholder: '#FAFAFA',
                                description: themeLocales.descDarkFooterText,
                              },
                            }),
                          ],
                        },
                      ],
                    },
                  ],
                },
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
