import type { Field, GroupField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { iconFieldLocales } from './fields.locales'

export interface IconFieldOptions {
  name?: string
  label?: any
  description?: any
  placeholder?: any
  overrides?: Partial<GroupField>
}

export const ICON_NAME_FIELD_COMPONENT =
  '@bunyaan/asaas/admin/IconNameField#IconNameField'

export const iconField = (options: IconFieldOptions = {}): Field => {
  const {
    name = 'icon',
    label = iconFieldLocales.icon,
    description,
    placeholder,
    overrides = {},
  } = options

  const defaultField: GroupField = {
    name,
    label,
    type: 'group',
    admin: {
      hideGutter: true,
    },
    fields: [
      {
        name: 'name',
        type: 'text',
        label: iconFieldLocales.name,
        admin: {
          description: description ?? iconFieldLocales.descriptionIconName,
          placeholder: placeholder ?? iconFieldLocales.placeholderIconName,
          components: {
            Field: ICON_NAME_FIELD_COMPONENT,
          },
        },
      },
    ],
  }

  return deepMerge(defaultField, overrides)
}
