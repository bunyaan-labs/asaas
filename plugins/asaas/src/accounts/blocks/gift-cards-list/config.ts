import type { Block } from 'payload'

export const GiftCardsListBlock: Block = {
  slug: 'giftCardsList',
  labels: {
    singular: { en: 'Gift Cards List', ar: 'قائمة قسائم الهدايا' },
    plural: { en: 'Gift Cards Lists', ar: 'قوائم قسائم الهدايا' },
  },
  interfaceName: 'GiftCardsListBlock',
  fields: [
    {
      name: 'emptyStateTitle',
      type: 'text',
      label: { en: 'Empty State Title', ar: 'عنوان الحالة الفارغة' },
      localized: true,
      admin: {
        description: {
          en: 'Custom title shown when user has no gift cards',
          ar: 'عنوان مخصص يظهر عندما لا يكون لدى المستخدم قسائم هدايا',
        },
      },
    },
    {
      name: 'emptyStateDescription',
      type: 'textarea',
      label: { en: 'Empty State Description', ar: 'وصف الحالة الفارغة' },
      localized: true,
      admin: {
        description: {
          en: 'Custom description shown when user has no gift cards',
          ar: 'وصف مخصص يظهر عندما لا يكون لدى المستخدم قسائم هدايا',
        },
      },
    },
  ],
}

export default GiftCardsListBlock
