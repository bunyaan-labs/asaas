import type { Block } from 'payload'

export const ProductPromoBannerBlock: Block = {
  slug: 'productPromoBanner',
  imageURL: 'https://cloud.bunyaan.co.uk/product-promo-banner.png',
  labels: {
    singular: 'Product Promo Banner',
    plural: 'Product Promo Banners',
  },
  interfaceName: 'ProductPromoBannerBlockProps',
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
      name: 'tag',
      type: 'text',
      localized: true,
      label: 'Promo Tag / Badge',
      defaultValue: 'Limited Time Offer',
    },
    {
      name: 'heading',
      type: 'text',
      localized: true,
      label: 'Main Heading',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: 'Description',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'discountText',
          type: 'text',
          label: 'Discount Highlight (e.g. "50% OFF")',
          admin: { width: '50%' },
        },
        {
          name: 'styleVariant',
          type: 'select',
          label: 'Banner Style',
          options: [
            { label: 'Gradient Brand', value: 'gradient' },
            { label: 'Sleek Dark', value: 'dark' },
            { label: 'Subtle Card', value: 'card' },
          ],
          defaultValue: 'gradient',
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'buttonLabel',
          type: 'text',
          localized: true,
          label: 'Button Label',
          defaultValue: 'Shop the Sale',
          admin: { width: '50%' },
        },
        {
          name: 'buttonLink',
          type: 'text',
          label: 'Button Link (URL)',
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: 'Featured Product (Optional)',
    },
  ],
}
