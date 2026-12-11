import type { Block } from 'payload'

/**
 * Quote with Attribution Block
 *
 * A styled blockquote with author information including:
 * - Quote text
 * - Author name
 * - Author title/role
 * - Optional author avatar
 * - Multiple visual styles
 */
export const quoteAttributionBlock: Block = {
  slug: 'quoteAttribution',
  labels: {
    singular: { en: 'Quote', ar: 'اقتباس' },
    plural: { en: 'Quotes', ar: 'اقتباسات' },
  },
  fields: [
    {
      name: 'quote',
      type: 'textarea',
      required: true,
      label: { en: 'Quote Text', ar: 'نص الاقتباس' },
      admin: {
        rows: 3,
      },
    },
    {
      name: 'authorName',
      type: 'text',
      required: true,
      label: { en: 'Author Name', ar: 'اسم الكاتب' },
    },
    {
      name: 'authorTitle',
      type: 'text',
      label: { en: 'Author Title / Role', ar: 'لقب / دور الكاتب' },
      admin: {
        description: {
          en: 'e.g., CEO at Company, Author of Book, etc.',
          ar: 'مثال: الرئيس التنفيذي في الشركة، مؤلف الكتاب، إلخ.',
        },
      },
    },
    {
      name: 'authorAvatar',
      type: 'upload',
      relationTo: 'richtext-media',
      label: { en: 'Author Avatar (Optional)', ar: 'صورة الكاتب (اختياري)' },
    },
    {
      name: 'source',
      type: 'text',
      label: { en: 'Source (Optional)', ar: 'المصدر (اختياري)' },
      admin: {
        description: {
          en: 'e.g., Book title, Interview name, Publication',
          ar: 'مثال: عنوان الكتاب، اسم المقابلة، المنشور',
        },
      },
    },
    {
      name: 'sourceUrl',
      type: 'text',
      label: { en: 'Source URL (Optional)', ar: 'رابط المصدر (اختياري)' },
    },
    {
      name: 'style',
      type: 'select',
      label: { en: 'Visual Style', ar: 'النمط المرئي' },
      defaultValue: 'default',
      options: [
        { label: { en: 'Default', ar: 'افتراضي' }, value: 'default' },
        { label: { en: 'Large Quote', ar: 'اقتباس كبير' }, value: 'large' },
        { label: { en: 'Card', ar: 'بطاقة' }, value: 'card' },
        { label: { en: 'Bordered', ar: 'بإطار' }, value: 'bordered' },
        { label: { en: 'Minimal', ar: 'بسيط' }, value: 'minimal' },
      ],
    },
    {
      name: 'alignment',
      type: 'select',
      label: { en: 'Alignment', ar: 'المحاذاة' },
      defaultValue: 'left',
      options: [
        { label: { en: 'Left', ar: 'يسار' }, value: 'left' },
        { label: { en: 'Center', ar: 'وسط' }, value: 'center' },
      ],
    },
    {
      name: 'showQuoteMarks',
      type: 'checkbox',
      label: { en: 'Show Decorative Quote Marks', ar: 'إظهار علامات الاقتباس الزخرفية' },
      defaultValue: true,
    },
  ],
}
