import type { Block } from 'payload'

/**
 * featured-service block
 *
 * A high-converting spotlight banner highlighting a key bookable service with
 * image, badges, pricing, key benefits, and instant "Book Now" CTA.
 */
export const FeaturedServiceBlock: Block = {
  slug: 'featured-service',
  imageURL: 'https://cloud.bunyaan.co.uk/feature-service-spotlight.png',
  labels: {
    singular: { en: 'Featured Service Spotlight', ar: 'إبراز خدمة مميزة' },
    plural: { en: 'Featured Service Spotlights', ar: 'إبراز خدمات مميزة' },
  },
  admin: {},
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
      name: 'service',
      type: 'relationship',
      relationTo: 'services' as any,
      required: true,
      label: { en: 'Selected Service', ar: 'الخدمة المختارة' },
    },
    {
      name: 'customHeading',
      type: 'text',
      localized: true,
      label: { en: 'Custom Heading (Optional override)', ar: 'عنوان مخصص (اختياري)' },
    },
    {
      name: 'customTagline',
      type: 'textarea',
      localized: true,
      label: { en: 'Custom Tagline / Benefit (Optional)', ar: 'نص ترويجي مخصص' },
    },
    {
      name: 'highlightBadge',
      type: 'text',
      localized: true,
      label: { en: 'Special Badge Text', ar: 'شارة مميزة' },
      defaultValue: 'Special Offer',
    },
    {
      name: 'benefits',
      type: 'array',
      label: { en: 'Key Highlights / Features', ar: 'أبرز مميزات الخدمة' },
      fields: [
        {
          name: 'text',
          type: 'text',
          localized: true,
          label: { en: 'Highlight Text', ar: 'النص' },
        },
      ],
    },
    {
      name: 'layout',
      type: 'select',
      defaultValue: 'image-right',
      label: { en: 'Banner Layout', ar: 'نمط التصميم' },
      options: [
        {
          label: { en: 'Image Right / Text Left', ar: 'الصورة يميناً / النص يساراً' },
          value: 'image-right',
        },
        {
          label: { en: 'Image Left / Text Right', ar: 'الصورة يساراً / النص يميناً' },
          value: 'image-left',
        },
      ],
    },
  ],
}
