import type { Block } from 'payload'

export const ReviewsList: Block = {
  slug: 'reviewsList',
  imageURL: 'https://cloud.bunyaan.co.uk/reviews-list.png',
  labels: {
    singular: { en: 'Reviews List', ar: 'قائمة التقييمات' },
    plural: { en: 'Reviews Lists', ar: 'قوائم التقييمات' },
  },
  interfaceName: 'ReviewsListBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { en: 'Heading Title', ar: 'العنوان الرئيسي' },
      defaultValue: 'My Reviews',
    },
    {
      name: 'subtitle',
      type: 'text',
      localized: true,
      label: { en: 'Subtitle', ar: 'العنوان الفرعي' },
      defaultValue: 'View and manage the reviews and ratings you have submitted.',
    },
    {
      name: 'showStats',
      type: 'checkbox',
      label: { en: 'Show Summary Statistics', ar: 'عرض إحصائيات الملخص' },
      defaultValue: true,
    },
    {
      name: 'showTargetLinks',
      type: 'checkbox',
      label: { en: 'Show Links to Reviewed Items', ar: 'عرض روابط العناصر المقيمة' },
      defaultValue: true,
    },
    {
      name: 'allowDelete',
      type: 'checkbox',
      label: { en: 'Allow Users to Delete Their Reviews', ar: 'السماح للمستخدمين بحذف تقييماتهم' },
      defaultValue: true,
    },
  ],
}
