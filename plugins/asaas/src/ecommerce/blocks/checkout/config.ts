import { Block } from 'payload'

export const Checkout: Block = {
  slug: 'checkout',
  imageURL: 'https://cloud.bunyaan.co.uk/checkout-form.png',
  labels: {
    singular: { en: 'Checkout Form', ar: 'نموذج الدفع' },
    plural: { en: 'Checkout Forms', ar: 'نماذج الدفع' },
  },
  interfaceName: 'CheckoutBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { en: 'Title', ar: 'العنوان' },
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'إتمام الطلب' : 'Checkout'),
    },
  ],
}
