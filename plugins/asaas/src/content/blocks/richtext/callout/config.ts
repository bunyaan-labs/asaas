import { Block } from 'payload'

export const calloutBlock: Block = {
  slug: 'callout',
  fields: [
    {
      name: 'text',
      type: 'text',
      required: true,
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
    {
      name: 'variant',
      label: 'Variant',
      type: 'select',
      options: [
        {
          label: 'Info',
          value: 'info',
        },
        {
          label: 'Warning',
          value: 'warning',
        },
        {
          label: 'Success',
          value: 'success',
        },
        {
          label: 'Error',
          value: 'error',
        },
      ],
    },
  ],
}
