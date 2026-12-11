import type { Block } from 'payload'

/**
 * services-grid block
 *
 * A CMS-manageable block that renders a grid of services on any Payload page.
 * Editors can choose between "Featured" (manual pick) and "Auto" (latest) modes.
 * Registered in `src/payload-config/RenderBlocks.tsx` and
 * `src/collections/asaas/content/pages.ts` field list.
 */
export const ServicesGridBlock: Block = {
  slug: 'services-grid',
  imageURL: 'https://cloud.bunyaan.co.uk/services-grid.png',
  labels: {
    singular: { en: 'Services Grid', ar: 'شبكة الخدمات' },
    plural: { en: 'Services Grids', ar: 'شبكات الخدمات' },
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
    // ── Heading & Intro ────────────────────────────────────────────────────
    {
      name: 'heading',
      type: 'text',
      localized: true,
      label: { en: 'Section Heading', ar: 'عنوان القسم' },
      defaultValue: 'Our Services',
    },
    {
      name: 'subheading',
      type: 'textarea',
      localized: true,
      label: { en: 'Section Subheading', ar: 'النص المساعد' },
    },

    // ── Mode ───────────────────────────────────────────────────────────────
    {
      name: 'mode',
      type: 'radio',
      label: { en: 'Content Mode', ar: 'وضع المحتوى' },
      defaultValue: 'auto',
      options: [
        { label: { en: 'Auto (Latest Services)', ar: 'تلقائي (آخر الخدمات)' }, value: 'auto' },
        {
          label: { en: 'Featured (Manually Selected)', ar: 'مميزة (اختيار يدوي)' },
          value: 'featured',
        },
      ],
    },

    // ── Auto options ────────────────────────────────────────────────────────
    {
      name: 'limit',
      type: 'number',
      label: { en: 'Number of Services (Auto mode)', ar: 'عدد الخدمات (الوضع التلقائي)' },
      defaultValue: 6,
      min: 1,
      max: 24,
      admin: {
        condition: (_, siblingData) => siblingData?.mode === 'auto',
      },
    },

    // ── Featured services ─────────────────────────────────────────────────
    {
      name: 'featuredServices',
      type: 'relationship',
      relationTo: 'services' as any,
      hasMany: true,
      label: { en: 'Featured Services', ar: 'الخدمات المميزة' },
      admin: {
        condition: (_, siblingData) => siblingData?.mode === 'featured',
        description: { en: 'Pick up to 12 services to highlight', ar: 'اختر حتى 12 خدمة للإبراز' },
      },
    },

    // ── Layout ────────────────────────────────────────────────────────────
    {
      name: 'columns',
      type: 'select',
      label: { en: 'Grid Columns', ar: 'أعمدة الشبكة' },
      defaultValue: '3',
      options: [
        { label: '2', value: '2' },
        { label: '3', value: '3' },
        { label: '4', value: '4' },
      ],
    },

    // ── CTA ───────────────────────────────────────────────────────────────
    {
      name: 'showViewAll',
      type: 'checkbox',
      label: { en: 'Show "View All Services" button', ar: 'إظهار زر "عرض جميع الخدمات"' },
      defaultValue: true,
    },
  ],
}
