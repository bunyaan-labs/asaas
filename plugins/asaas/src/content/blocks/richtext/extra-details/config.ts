import { Block } from 'payload'

export const extraDetailsBlock: Block = {
  slug: 'extraDetails',
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'excert',
      type: 'text',
      required: false,
    },
    {
      name: 'url',
      type: 'text',
      required: false,
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'richtext-media',
      required: false,
    },
    {
      name: 'textAlign',
      label: 'Text Alignment',
      type: 'radio',
      options: [
        {
          label: 'Left',
          value: 'left',
        },
        {
          label: 'Center',
          value: 'center',
        },
        {
          label: 'Right',
          value: 'right',
        },
      ],
      defaultValue: 'left',
    },
    {
      name: 'direction',
      label: 'Text Direction',
      type: 'radio',
      options: [
        {
          label: 'Left to right',
          value: 'ltr',
        },
        {
          label: 'Right to left',
          value: 'rtl',
        },
      ],
      defaultValue: 'ltr',
    },
  ],
}
