import type { Block } from 'payload'
import { singleProductLocales } from './config.locales'

export const SingleProductBlockConfig: Block = {
  slug: 'singleProduct',
  imageURL: 'https://cloud.bunyaan.co.uk/single-product.png',
  labels: {
    singular: singleProductLocales.singular,
    plural: singleProductLocales.plural,
  },
  interfaceName: 'SingleProductBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: singleProductLocales.labelProduct,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showRelatedProducts',
          type: 'checkbox',
          defaultValue: true,
          label: singleProductLocales.labelShowRelatedProducts,
          admin: { width: '50%' },
        },
        {
          name: 'showReviews',
          type: 'checkbox',
          defaultValue: true,
          label: singleProductLocales.labelShowReviews,
          admin: { width: '50%' },
        },
      ],
    },
  ],
}

export const SingleProduct = SingleProductBlockConfig
