import type { Field, TextField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { colourPickerFieldLocales } from './fields.locales'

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
  pickerOptions?: any,
): Field => {
  const {
    name = 'color',
    label = colourPickerFieldLocales.colour,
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
      components: {
        Field: '@bunyaan/asaas/admin/ColourPickerClearButton',
      },
    },
  }

  return deepMerge(defaultField, overrides)
}
