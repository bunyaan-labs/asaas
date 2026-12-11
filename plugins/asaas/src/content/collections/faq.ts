import type { CollectionConfig, Field } from 'payload'

import { anyone } from '@/core'
import { adminOrEditor } from '@/core'
import { fAQsLocales } from './faq.locales'
import { categoryField } from '@bunyaan/payload-categorization'

import { validateTextLength } from '@/core'

export const fAQsFields: Field[] = [
  {
    name: 'question',
    type: 'text',
    required: true,
    maxLength: 500,
    validate: validateTextLength(500, 3, 'Question'),
    label: fAQsLocales.labelQuestion,
    localized: true,
  },
  {
    name: 'answer',
    type: 'textarea',
    required: true,
    maxLength: 5000,
    validate: validateTextLength(5000, 3, 'Answer'),
    label: fAQsLocales.labelAnswer,
    localized: true,
  },
  categoryField({
    rootSlug: 'faq',
    name: 'categories',
    hasMany: true,
    label: { en: 'FAQ Categories', ar: 'تصنيفات الأسئلة الشائعة' },
    admin: {
      position: 'sidebar',
    },
  }),
]

export const FAQs: CollectionConfig = {
  slug: 'faqs',
  labels: {
    singular: fAQsLocales.singularFaq,
    plural: fAQsLocales.pluralFaqs,
  },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'updatedAt'],
    group: fAQsLocales.groupContent,
  },
  access: {
    read: anyone,
    create: adminOrEditor,
    update: adminOrEditor,
    delete: adminOrEditor,
  },
  fields: [
    ...fAQsFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
}
