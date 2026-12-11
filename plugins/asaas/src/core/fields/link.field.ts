import type { Field, GroupField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { validateUrl, validateTextLength } from '../utils/validations'
import { linkFieldLocales } from './fields.locales'

export type LinkAppearances = 'default' | 'outline'

export type LinkFieldType = (options?: {
  appearances?: LinkAppearances[] | false
  disableLabel?: boolean
  overrides?: Partial<GroupField>
  required?: boolean
}) => Field

function hasReferenceValue(ref: unknown): boolean {
  if (!ref) return false
  if (typeof ref === 'string' || typeof ref === 'number') {
    return String(ref).trim() !== ''
  }
  if (typeof ref === 'object') {
    const obj = ref as Record<string, unknown>
    return Boolean(obj.value || obj.id)
  }
  return false
}

export const link: LinkFieldType = ({
  appearances,
  disableLabel = false,
  overrides = {},
  required = false,
}: {
  appearances?: LinkAppearances[] | false
  disableLabel?: boolean
  overrides?: Partial<GroupField>
  required?: boolean
} = {}) => {
  const isRequired = Boolean((overrides as any)?.required ?? required)
  const linkResult: Field = {
    name: 'link',
    type: 'group',
    admin: {
      hideGutter: true,
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'type',
            type: 'radio',
            admin: {
              layout: 'horizontal',
              width: '50%',
            },
            defaultValue: 'reference',
            options: [
              {
                label: linkFieldLocales.internal,
                value: 'reference',
              },
              {
                label: linkFieldLocales.custom,
                value: 'custom',
              },
            ],
          },
          {
            name: 'newTab',
            type: 'checkbox',
            admin: {
              style: {
                alignSelf: 'flex-end',
              },
              width: '50%',
            },
            label: linkFieldLocales.openInNewTab,
          },
        ],
      },
    ],
  }

  const linkTypes: Field[] = [
    {
      name: 'reference',
      type: 'relationship',
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'reference',
        width: '50%',
      },
      label: linkFieldLocales.documentToLinkTo,
      relationTo: ['pages', 'posts'],
      validate: ((value: any, { siblingData }: any) => {
        if (!isRequired) {
          return true
        }
        if (siblingData?.type && siblingData.type !== 'reference') {
          return true
        }
        if (!hasReferenceValue(value)) {
          return 'Document to link to is required.'
        }
        return true
      }) as any,
    },
    {
      name: 'url',
      type: 'text',
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'custom',
        width: '50%',
      },
      label: linkFieldLocales.customUrl,
      validate: ((value: any, { siblingData }: any) => {
        if (siblingData?.type !== 'custom') {
          return true
        }
        const hasUrl = Boolean(value && String(value).trim() !== '')
        if (isRequired && !hasUrl) {
          return 'Custom URL is required.'
        }
        if (hasUrl) {
          return (validateUrl('Custom URL') as any)(value)
        }
        return true
      }) as any,
    },
  ]

  if (!disableLabel) {
    if (linkResult.type === 'group' && Array.isArray(linkResult.fields)) {
      linkResult.fields.push({
        type: 'row',
        fields: [
          ...linkTypes,
          {
            name: 'label',
            type: 'text',
            localized: true,
            admin: {
              width: '50%',
            },
            label: linkFieldLocales.label,
            validate: ((value: any, { siblingData }: any) => {
              const hasLabel = typeof value === 'string' ? value.trim() !== '' : Boolean(value)
              if (isRequired && !hasLabel) {
                return `${typeof linkFieldLocales.label === 'string' ? linkFieldLocales.label : 'Label'} is required.`
              }
              if (hasLabel && typeof value === 'string') {
                return (validateTextLength(100, 1, 'Label') as any)(value)
              }
              return true
            }) as any,
          },
        ],
      })
    }
  } else {
    if (linkResult.type === 'group' && Array.isArray(linkResult.fields)) {
      linkResult.fields.push({
        type: 'row',
        fields: linkTypes,
      })
    }
  }

  if (appearances !== false) {
    let appearanceOptions: { label: any; value: string }[] = [
      {
        label: linkFieldLocales.default,
        value: 'default',
      },
      {
        label: linkFieldLocales.outline,
        value: 'outline',
      },
    ]

    if (appearances) {
      appearanceOptions = appearances.map((appearance) => ({
        label: appearance,
        value: appearance,
      }))
    }

    if (linkResult.type === 'group' && Array.isArray(linkResult.fields)) {
      linkResult.fields.push({
        name: 'appearance',
        type: 'select',
        admin: {
          description: linkFieldLocales.chooseHowTheLinkShouldBeRendered,
        },
        defaultValue: 'default',
        options: appearanceOptions,
      })
    }
  }

  return deepMerge(linkResult, overrides)
}
