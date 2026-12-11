import type { Field, TextField } from 'payload'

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
