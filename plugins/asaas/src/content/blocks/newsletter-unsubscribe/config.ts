import type { Block } from 'payload'

export const NewsletterUnsubscribe: Block = {
  slug: 'newsletterUnsubscribe',
  imageURL: 'https://cloud.bunyaan.co.uk/newsletter-unsubscribe.png',
  labels: {
    singular: { en: 'Newsletter Unsubscribe', ar: 'إلغاء الاشتراك في النشرة البريدية' },
    plural: { en: 'Newsletter Unsubscribes', ar: 'إلغاءات الاشتراك في النشرة البريدية' },
  },
  interfaceName: 'NewsletterUnsubscribeBlockProps',
  admin: {
    group: 'Marketing',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { en: 'Heading Title', ar: 'العنوان الرئيسي' },
      defaultValue: 'Newsletter Unsubscribe & Preferences',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: { en: 'Guidance Text (when opened without an email link)', ar: 'النص الإرشادي' },
      defaultValue:
        'To unsubscribe from a specific newsletter list or update your categories, open the unsubscribe link included at the bottom of any newsletter email you received.',
    },
    {
      name: 'manageNotificationsLabel',
      type: 'text',
      localized: true,
      label: { en: 'Notifications Button Label', ar: 'نص زر إعدادات الإشعارات' },
      defaultValue: 'Manage Notification Preferences',
    },
    {
      name: 'contactSupportLabel',
      type: 'text',
      localized: true,
      label: { en: 'Contact Support Label', ar: 'نص رابط التواصل مع الدعم' },
      defaultValue: 'Contact Support',
    },
  ],
}
