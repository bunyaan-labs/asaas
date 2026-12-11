import type { Block } from 'payload'

/**
 * Stats / Numbers Block
 *
 * Display key statistics with large numbers and labels.
 * Perfect for highlighting metrics like:
 * - "10K+ Users"
 * - "99.9% Uptime"
 * - "$1M+ Revenue"
 */
export const statsBlock: Block = {
  slug: 'stats',
  labels: {
    singular: { en: 'Stats', ar: 'إحصائيات' },
    plural: { en: 'Stats', ar: 'إحصائيات' },
  },
  fields: [
    {
      name: 'items',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 6,
      label: { en: 'Statistics', ar: 'الإحصائيات' },
      labels: {
        singular: { en: 'Statistic', ar: 'إحصائية' },
        plural: { en: 'Statistics', ar: 'إحصائيات' },
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'prefix',
              type: 'text',
              label: { en: 'Prefix', ar: 'بادئة' },
              admin: {
                width: '20%',
                description: { en: 'e.g., $, £, +', ar: 'مثال: $، £، +' },
              },
            },
            {
              name: 'value',
              type: 'text',
              required: true,
              label: { en: 'Value', ar: 'القيمة' },
              admin: {
                width: '40%',
                description: { en: 'e.g., 10K, 99.9, 1M', ar: 'مثال: 10K، 99.9، 1M' },
              },
            },
            {
              name: 'suffix',
              type: 'text',
              label: { en: 'Suffix', ar: 'لاحقة' },
              admin: {
                width: '20%',
                description: { en: 'e.g., +, %, Users', ar: 'مثال: +، %، مستخدم' },
              },
            },
          ],
        },
        {
          name: 'label',
          type: 'text',
          required: true,
          label: { en: 'Label', ar: 'التسمية' },
          admin: {
            description: {
              en: 'Description below the number, e.g., "Active Users", "Customer Satisfaction"',
              ar: 'الوصف أسفل الرقم، مثال: "المستخدمون النشطون"، "رضا العملاء"',
            },
          },
        },
        {
          name: 'description',
          type: 'text',
          label: { en: 'Additional Description (Optional)', ar: 'وصف إضافي (اختياري)' },
        },
        {
          name: 'icon',
          type: 'select',
          label: { en: 'Icon (Optional)', ar: 'أيقونة (اختياري)' },
          options: [
            { label: { en: 'None', ar: 'بدون' }, value: 'none' },
            { label: { en: 'Users', ar: 'مستخدمون' }, value: 'users' },
            { label: { en: 'Chart Up', ar: 'مخطط صاعد' }, value: 'chart-up' },
            { label: { en: 'Star', ar: 'نجمة' }, value: 'star' },
            { label: { en: 'Clock', ar: 'ساعة' }, value: 'clock' },
            { label: { en: 'Globe', ar: 'كرة أرضية' }, value: 'globe' },
            { label: { en: 'Shield', ar: 'درع' }, value: 'shield' },
            { label: { en: 'Zap', ar: 'برق' }, value: 'zap' },
            { label: { en: 'Heart', ar: 'قلب' }, value: 'heart' },
            { label: { en: 'Trophy', ar: 'كأس' }, value: 'trophy' },
            { label: { en: 'Target', ar: 'هدف' }, value: 'target' },
            { label: { en: 'Rocket', ar: 'صاروخ' }, value: 'rocket' },
          ],
          defaultValue: 'none',
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'columns',
          type: 'select',
          label: { en: 'Columns', ar: 'الأعمدة' },
          defaultValue: 'auto',
          options: [
            { label: { en: 'Auto (Based on count)', ar: 'تلقائي (حسب العدد)' }, value: 'auto' },
            { label: '2', value: '2' },
            { label: '3', value: '3' },
            { label: '4', value: '4' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'style',
          type: 'select',
          label: { en: 'Visual Style', ar: 'النمط المرئي' },
          defaultValue: 'default',
          options: [
            { label: { en: 'Default', ar: 'افتراضي' }, value: 'default' },
            { label: { en: 'Cards', ar: 'بطاقات' }, value: 'cards' },
            { label: { en: 'Bordered', ar: 'بإطار' }, value: 'bordered' },
            { label: { en: 'Minimal', ar: 'بسيط' }, value: 'minimal' },
            { label: { en: 'Gradient', ar: 'متدرج' }, value: 'gradient' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'size',
          type: 'select',
          label: { en: 'Size', ar: 'الحجم' },
          defaultValue: 'medium',
          options: [
            { label: { en: 'Small', ar: 'صغير' }, value: 'small' },
            { label: { en: 'Medium', ar: 'متوسط' }, value: 'medium' },
            { label: { en: 'Large', ar: 'كبير' }, value: 'large' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    {
      name: 'alignment',
      type: 'select',
      label: { en: 'Alignment', ar: 'المحاذاة' },
      defaultValue: 'center',
      options: [
        { label: { en: 'Left', ar: 'يسار' }, value: 'left' },
        { label: { en: 'Center', ar: 'وسط' }, value: 'center' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'prefixColor',
          type: 'text',
          label: { en: 'Prefix Color', ar: 'لون البادئة' },
          admin: {
            width: '33%',
            description: { en: 'Hex code e.g., #3B82F6', ar: 'كود لوني مثل #3B82F6' },
          },
        },
        {
          name: 'valueColor',
          type: 'text',
          label: { en: 'Value Color', ar: 'لون القيمة' },
          admin: {
            width: '33%',
            description: { en: 'Hex code e.g., #1F2937', ar: 'كود لوني مثل #1F2937' },
          },
        },
        {
          name: 'suffixColor',
          type: 'text',
          label: { en: 'Suffix Color', ar: 'لون اللاحقة' },
          admin: {
            width: '33%',
            description: { en: 'Hex code e.g., #3B82F6', ar: 'كود لوني مثل #3B82F6' },
          },
        },
      ],
    },
    {
      name: 'animateOnScroll',
      type: 'checkbox',
      label: { en: 'Animate Numbers on Scroll', ar: 'تحريك الأرقام عند التمرير' },
      defaultValue: false,
      admin: {
        description: {
          en: 'Numbers will count up when they come into view',
          ar: 'ستتزايد الأرقام عند ظهورها في العرض',
        },
      },
    },
  ],
}
