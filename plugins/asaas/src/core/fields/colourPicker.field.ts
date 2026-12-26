import type { Field, TextField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { colourPickerFieldLocales } from './fields.locales'

const HEX_COLOR_RE = /^#?([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/

export interface ColourPickerFieldOptions {
  name?: string
  label?: any
  required?: boolean
  defaultValue?: string
  admin?: TextField['admin']
  overrides?: Partial<TextField>
}

export function validateHexColor(value: unknown, options?: { required?: boolean }): true | string {
  const isEmpty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
  if (isEmpty) {
    return options?.required ? 'Please enter a valid hex color (e.g. #2563EB).' : true
  }
  if (typeof value !== 'string' || !HEX_COLOR_RE.test(value.trim())) {
    return 'Please enter a valid hex color (e.g. #2563EB or #256).'
  }
  return true
}

function normalizeHexBeforeValidate({ value }: { value?: unknown }) {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(trimmed)) {
    return `#${trimmed}`
  }
  return trimmed
}

export const colourPickerField = (
  options: ColourPickerFieldOptions = {},
  _pickerOptions?: any,
): Field => {
  const {
    name = 'color',
    label = colourPickerFieldLocales.colour,
    required = false,
    defaultValue,
    admin = {},
    overrides = {},
  } = options

  const defaultField: TextField = {
    name,
    label,
    type: 'text',
    required,
    ...(defaultValue !== undefined ? { defaultValue } : {}),
    validate: (value) => validateHexColor(value, { required }),
    hooks: {
      beforeValidate: [normalizeHexBeforeValidate],
    },
    admin: deepMerge(
      {
        components: {
          Field: '@bunyaan/asaas/admin/ColorValueField',
        },
      },
      admin as Record<string, any>,
    ),
  }

  return deepMerge(defaultField, overrides)
}
