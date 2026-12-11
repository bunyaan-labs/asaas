import type { GlobalConfig } from 'payload'
import { adminOrEditor } from '../../../auth/roleChecks'

export const CookieConsentGlobal: GlobalConfig = {
  slug: 'cookie-consent',
  label: { en: 'Cookie Consent', ar: 'موافقة الكوكيز' },
  admin: {
    group: 'Marketing',
  },
  access: {
    read: () => true,
    update: adminOrEditor,
  },
  fields: [
    {
      name: 'bannerTitle',
      type: 'text',
      label: { en: 'Banner Title', ar: 'عنوان البانر' },
      localized: true,
    },
    {
      name: 'bannerDescription',
      type: 'textarea',
      label: { en: 'Banner Description', ar: 'وصف البانر' },
      localized: true,
    },
    {
      name: 'privacyPolicyLink',
      type: 'text',
      label: { en: 'Privacy Policy Link', ar: 'رابط سياسة الخصوصية' },
    },
    {
      name: 'acceptAllLabel',
      type: 'text',
      label: { en: 'Accept All Label', ar: 'تسمية قبول الكل' },
      localized: true,
    },
    {
      name: 'rejectAllLabel',
      type: 'text',
      label: { en: 'Reject All Label', ar: 'تسمية رفض الكل' },
      localized: true,
    },
    {
      name: 'customizeLabel',
      type: 'text',
      label: { en: 'Customize Label', ar: 'تسمية التخصيص' },
      localized: true,
    },
    {
      name: 'categoryDescriptions',
      type: 'group',
      label: { en: 'Category Descriptions', ar: 'أوصاف الفئات' },
      fields: [
        {
          name: 'necessary',
          type: 'textarea',
          label: { en: 'Necessary Cookies Description', ar: 'وصف ملفات تعريف الارتباط الضرورية' },
          localized: true,
        },
        {
          name: 'analytics',
          type: 'textarea',
          label: {
            en: 'Analytics Cookies Description',
            ar: 'وصف ملفات تعريف الارتباط التحليلية',
          },
          localized: true,
        },
        {
          name: 'marketing',
          type: 'textarea',
          label: {
            en: 'Marketing Cookies Description',
            ar: 'وصف ملفات تعريف الارتباط التسويقية',
          },
          localized: true,
        },
        {
          name: 'preferences',
          type: 'textarea',
          label: {
            en: 'Preferences Cookies Description',
            ar: 'وصف ملفات تعريف الارتباط التفضيلية',
          },
          localized: true,
        },
      ],
    },
    {
      name: 'styling',
      type: 'group',
      label: { en: 'Styling', ar: 'التنسيق' },
      fields: [
        {
          name: 'position',
          type: 'select',
          label: { en: 'Position', ar: 'الموضع' },
          options: [
            { label: 'Bottom', value: 'bottom' },
            { label: 'Top', value: 'top' },
            { label: 'Bottom Left', value: 'bottom-left' },
            { label: 'Bottom Right', value: 'bottom-right' },
          ],
          defaultValue: 'bottom',
        },
        {
          name: 'primaryColor',
          type: 'text',
          label: { en: 'Primary Color', ar: 'اللون الرئيسي' },
        },
        {
          name: 'backgroundColor',
          type: 'text',
          label: { en: 'Background Color', ar: 'لون الخلفية' },
        },
      ],
    },
    {
      name: 'settings',
      type: 'group',
      label: { en: 'Settings', ar: 'الإعدادات' },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          label: { en: 'Enabled', ar: 'مفعل' },
          defaultValue: true,
        },
        {
          name: 'autoDetectRegion',
          type: 'checkbox',
          label: { en: 'Auto-detect Region', ar: 'اكتشاف المنطقة تلقائيًا' },
          defaultValue: true,
        },
        {
          name: 'consentDuration',
          type: 'number',
          label: { en: 'Consent Duration (days)', ar: 'مدة الموافقة (أيام)' },
          defaultValue: 365,
        },
        {
          name: 'showRejectAll',
          type: 'checkbox',
          label: { en: 'Show Reject All Button', ar: 'إظهار زر رفض الكل' },
          defaultValue: true,
        },
      ],
    },
  ],
}
