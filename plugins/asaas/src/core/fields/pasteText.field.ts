import type { TextField, TextFieldSingleValidation } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { pasteTextFieldLocales } from './fields.locales'

export interface PasteTextFieldOptions {
  name?: string
  label?: any
  description?: any
  placeholder?: any
  required?: boolean
  localized?: boolean
  validate?: TextFieldSingleValidation
  overrides?: Partial<TextField>
}

export const PASTE_TEXT_FIELD_COMPONENT = '@bunyaan/asaas/admin/PasteTextField#PasteTextField'

/**
 * Creates a Payload text field equipped with an inline clipboard paste button at the end of the input.
 */
export const pasteTextField = (options: PasteTextFieldOptions = {}): TextField => {
  const {
    name = 'url',
    label,
    description,
    placeholder,
    required = false,
    localized = false,
    validate,
    overrides = {},
  } = options

  const defaultField: TextField = {
    name,
    type: 'text',
    ...(label !== undefined ? { label } : {}),
    ...(required ? { required: true } : {}),
    ...(localized ? { localized: true } : {}),
    ...(validate ? { validate } : {}),
    admin: {
      ...(description !== undefined ? { description } : {}),
      placeholder: placeholder ?? pasteTextFieldLocales.placeholderText,
      components: {
        Field: PASTE_TEXT_FIELD_COMPONENT,
      },
    },
  }

  return deepMerge(defaultField, overrides)
}
