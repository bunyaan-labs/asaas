import type { Block } from 'payload'

export const SingleProductHeroBlock: Block = {
  slug: 'singleProductHero',
  imageURL: 'https://cloud.bunyaan.co.uk/single-product-hero.png',
  labels: {
    singular: 'Single Product Hero',
    plural: 'Single Product Hero Blocks',
  },
  interfaceName: 'SingleProductHeroBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: {
        en: 'Use Alternate Background Color',
        ar: 'استخدام لون خلفية بديل',
      },
      defaultValue: false,
    },
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      required: true,
      label: 'Selected Product',
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: 'Badge / Tag (e.g. "Featured Product")',
      defaultValue: 'Featured Product',
    },
    {
      name: 'customHeading',
      type: 'text',
      localized: true,
      label: 'Custom Heading (Overrides product title if set)',
    },
    {
      name: 'customDescription',
      type: 'textarea',
      localized: true,
      label: 'Custom Description (Overrides product summary if set)',
    },
    {
      name: 'highlights',
      type: 'array',
      label: 'Key Feature Highlights',
      fields: [
        {
          name: 'text',
          type: 'text',
          required: true,
          label: 'Highlight Point',
        },
      ],
    },
    {
      name: 'layout',
      type: 'select',
      label: 'Image Side',
      options: [
        { label: 'Image on Right', value: 'right' },
        { label: 'Image on Left', value: 'left' },
      ],
      defaultValue: 'right',
    },
  ],
}
