import type { Field, GroupField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { link } from './link.field'
import { colourPickerField } from './colourPicker.field'
import { iconField } from './icon.field'
import { buttonfieldLocales } from './fields.locales'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'link'
export {
  resolveButtonFieldProps,
  type ButtonFieldVariant,
  type ButtonFieldSize,
  type ButtonFieldValue,
  type ButtonFieldDefaults,
  type ResolvedButtonFieldProps,
} from '../utils/resolveButtonProps'

export function buttonField(options: {
  required?: boolean
  asGroup: false
  overrides?: Partial<GroupField>
}): Field[]

export function buttonField(options?: {
  required?: boolean
  asGroup?: true
  overrides?: Partial<GroupField>
}): Field

export function buttonField({
  required = false,
  asGroup = true,
  overrides = {},
}: {
  required?: boolean
  asGroup?: boolean
  overrides?: Partial<GroupField>
} = {}): Field | Field[] {
  const isRequired = Boolean((overrides as any)?.required ?? required)
  const fields: Field[] = [
    link({
      appearances: false,
      required: isRequired,
      overrides: {
        admin: {
          style: {
            width: '100%',
          },
        },
      },
    }),
    {
      type: 'row',
      fields: [
        {
          name: 'variant',
          type: 'select',
          admin: {
            width: '50%',
          },
          defaultValue: 'primary',
          label: buttonfieldLocales.variant,
          options: [
            {
              label: buttonfieldLocales.primary,
              value: 'primary',
            },
            {
              label: buttonfieldLocales.secondary,
              value: 'secondary',
            },
            {
              label: buttonfieldLocales.outline,
              value: 'outline',
            },
            {
              label: buttonfieldLocales.link,
              value: 'link',
            },
          ],
        },
        {
          name: 'size',
          type: 'select',
          admin: {
            width: '50%',
          },
          defaultValue: 'default',
          label: buttonfieldLocales.size,
          options: [
            {
              label: buttonfieldLocales.default,
              value: 'default',
            },
            {
              label: buttonfieldLocales.small,
              value: 'sm',
            },
            {
              label: buttonfieldLocales.large,
              value: 'lg',
            },
            {
              label: buttonfieldLocales.icon,
              value: 'icon',
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: buttonfieldLocales.customStylesAndIcon,
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          type: 'row',
          fields: [
            colourPickerField({
              name: 'bgColour',
              label: buttonfieldLocales.backgroundColor,
              overrides: {
                admin: {
                  width: '50%',
                },
              },
            }),
            colourPickerField({
              name: 'textColour',
              label: buttonfieldLocales.textColor,
              overrides: {
                admin: {
                  width: '50%',
                },
              },
            }),
          ],
        },
        {
          type: 'row',
          fields: [
            iconField({
              overrides: {
                admin: {
                  width: '50%',
                },
              },
            }),
            {
              name: 'iconPosition',
              type: 'select',
              admin: {
                width: '40%',
                style: {
                  marginInlineStart: 'auto',
                },
              },
              defaultValue: 'left',
              label: buttonfieldLocales.iconPosition,
              options: [
                {
                  label: buttonfieldLocales.left,
                  value: 'left',
                },
                {
                  label: buttonfieldLocales.right,
                  value: 'right',
                },
              ],
            },
          ],
        },
      ],
    },
  ]

  if (asGroup) {
    const groupField: GroupField = {
      name: 'button',
      type: 'group',
      fields,
    }
    return deepMerge(groupField, overrides)
  }

  return fields
}
