import { Block } from 'payload'

export const rowImageTextBlock: Block = {
  slug: 'rowImageText',
  fields: [
    {
      name: 'image',
      type: 'upload',
      relationTo: 'richtext-media',
      required: true,
    },
    {
      name: 'text',
      type: 'textarea',
      required: true,
    },
    {
      name: 'align',
      label: 'Align Image',
      type: 'select',
      options: [
        {
          label: 'Left',
          value: 'left',
        },
        {
          label: 'Right',
          value: 'right',
        },
      ],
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
