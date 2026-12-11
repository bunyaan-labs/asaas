import type { Block } from 'payload'
import { faqLocales } from './config.locales'

export const FAQ: Block = {
  slug: 'faq',
  imageURL: '/admin/thumbnails/faq-block.png',
  labels: {
    singular: faqLocales.singularFaq,
    plural: faqLocales.pluralFaqs,
  },
  interfaceName: 'FAQBlockProps',
  admin: {
    group: 'Support',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: faqLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'badge',
          label: faqLocales.labelBadge,
          type: 'text',
          localized: true,
          admin: {
            width: '50%',
          },
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'),
        },
        {
          name: 'title',
          label: faqLocales.labelTitle,
          type: 'text',
          localized: true,
          admin: {
            width: '50%',
          },
          defaultValue: ({ locale }: any) =>
            locale === 'ar' ? 'أسئلة يتكرر طرحها' : 'Frequently Asked Questions',
        },
      ],
    },
    {
      name: 'description',
      label: faqLocales.labelDescription,
      localized: true,
      type: 'textarea',
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'تجد هنا إجابات لأكثر الأسئلة شيوعاً حول خدماتنا.'
          : 'You can find answers to the most common questions about our services here.',
    },
    {
      name: 'faqSelectionMode',
      type: 'select',
      defaultValue: 'all',
      label: faqLocales.labelFaqSelectionMode,
      options: [
        {
          label: faqLocales.labelAll,
          value: 'all',
        },
        {
          label: faqLocales.labelSelected,
          value: 'selected',
        },
      ],
    },
    {
      name: 'selectedFAQs',
      label: faqLocales.labelSelectedFAQs,
      type: 'relationship',
      relationTo: 'faqs' as any,
      hasMany: true,
      admin: {
        condition: (_, siblingData) => siblingData?.faqSelectionMode === 'selected',
        description: faqLocales.descriptionUseThe__ButtonTo,
      },
    },
  ],
}
