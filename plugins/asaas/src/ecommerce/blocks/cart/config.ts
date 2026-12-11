import { Block } from 'payload'

export const Cart: Block = {
  slug: 'cart',
  imageURL: 'https://cloud.bunyaan.co.uk/cart.png',
  labels: {
    singular: { en: 'Cart', ar: 'سلة التسوق' },
    plural: { en: 'Carts', ar: 'سلات التسوق' },
  },
  interfaceName: 'CartBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { en: 'Title', ar: 'العنوان' },
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'سلة التسوق' : 'Shopping Cart'),
    },
  ],
}
