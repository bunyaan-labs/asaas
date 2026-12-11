import type { Field, GroupField } from 'payload'
import { editableImagefieldLocales } from './utils/locales'

export interface EditableImageFieldOptions {
  required?: boolean
  asGroup?: boolean
  /**
   * The upload collection slug for the image relationship.
   *
   * Defaults to `'page-media'` — override to match your project's upload collection
   * slug (e.g. `'page-media'`, `'images'`, etc.).
   *
   * @default 'page-media'
   */
  relationTo?: string
  overrides?: Partial<GroupField>
}

export function editableImageField(
  options: EditableImageFieldOptions & { asGroup: false },
): Field[]
export function editableImageField(
  options?: Omit<EditableImageFieldOptions, 'asGroup'> & { asGroup?: true },
): Field
export function editableImageField(options?: EditableImageFieldOptions): Field | Field[]
export function editableImageField({
  required = false,
  asGroup = true,
  relationTo = 'page-media',
  overrides = {},
}: EditableImageFieldOptions = {}): Field | Field[] {
  const fields: Field[] = [
    {
      name: 'image',
      type: 'upload',
      relationTo: relationTo as any,
      label: editableImagefieldLocales.labelImage,
      required,
      custom: {
        frontendEditable: true,
        frontendEditableType: 'image',
      },
    },
    {
      name: 'fit',
      type: 'select',
      label: editableImagefieldLocales.labelFit,
      options: [
        { label: 'Cover', value: 'cover' },
        { label: 'Contain', value: 'contain' },
        { label: 'Fill', value: 'fill' },
      ],
      defaultValue: 'cover',
    },
  ]

  if (!asGroup) {
    return fields
  }

  return {
    name: 'imageGroup',
    type: 'group',
    label: editableImagefieldLocales.labelImageGroup,
    fields,
    ...(overrides as any),
  } as Field
}
