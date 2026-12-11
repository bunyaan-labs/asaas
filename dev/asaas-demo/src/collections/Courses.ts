import type { CollectionConfig, Field } from 'payload'
import {
  categoryField,
  editableImageField,
  payableFields,
  seoTab,
  validateNonNegativeNumber,
  validateTextLength,
} from '@bunyaan/asaas/fields'
import { canAccessAdmin, isAdmin, isEditor } from '@bunyaan/asaas/auth'

const COURSE_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>'

/**
 * User-land `Courses` collection in `@asaas/asaas-demo` demonstrating how downstream
 * developers integrate custom payable collections with `@bunyaan/asaas` using `payableFields()`
 * and `asaasPlugin({ payable: { collections: { courses: { ... } } } })` without modifying
 * core `@bunyaan/asaas` payment internals.
 */
export const Courses: CollectionConfig = {
  slug: 'courses',
  labels: {
    singular: { en: 'Course', ar: 'دورة تدريبية' },
    plural: { en: 'Courses', ar: 'الدورات التدريبية' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'storePrice', 'level', 'enrolledCount', 'status', 'updatedAt'],
    group: 'Platform',
    custom: {
      icon: COURSE_ICON_SVG,
    },
  },
  access: {
    admin: ({ req }: any) => canAccessAdmin(req?.user),
    read: () => true,
    create: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    update: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    delete: ({ req }: any) => isAdmin(req?.user),
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: { en: 'Course Title', ar: 'عنوان الدورة' },
      validate: validateTextLength(150, 3, 'Course Title'),
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: { en: 'Slug', ar: 'الرابط المختصر' },
      admin: {
        position: 'sidebar',
      },
      hooks: {
        beforeValidate: [
          ({ value, data }: any) => {
            if (!value && typeof data?.title === 'string') {
              return data.title
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')
            }
            return value
          },
        ],
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'published',
      required: true,
      label: { en: 'Publication Status', ar: 'حالة النشر' },
      options: [
        { label: { en: 'Draft', ar: 'مسودة' }, value: 'draft' },
        { label: { en: 'Published', ar: 'منشور' }, value: 'published' },
        { label: { en: 'Archived', ar: 'مؤرشف' }, value: 'archived' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'level',
      type: 'select',
      defaultValue: 'beginner',
      label: { en: 'Difficulty Level', ar: 'مستوى الصعوبة' },
      options: [
        { label: { en: 'Beginner', ar: 'مبتدئ' }, value: 'beginner' },
        { label: { en: 'Intermediate', ar: 'متوسط' }, value: 'intermediate' },
        { label: { en: 'Advanced', ar: 'متقدم' }, value: 'advanced' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'maxSeats',
      type: 'number',
      min: 1,
      label: { en: 'Seat Capacity (Optional)', ar: 'الحد الأقصى للمقاعد (اختياري)' },
      validate: validateNonNegativeNumber('Seat Capacity'),
      admin: {
        position: 'sidebar',
        description: {
          en: 'Leave empty for unlimited self-paced enrollments.',
          ar: 'اتركه فارغاً للتسجيل المفتوح غير المحدود.',
        },
      },
    },
    {
      name: 'enrolledCount',
      type: 'number',
      defaultValue: 0,
      min: 0,
      label: { en: 'Active Enrollments', ar: 'عدد المسجلين النشطين' },
      validate: validateNonNegativeNumber('Active Enrollments'),
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: { en: 'Course Details', ar: 'تفاصيل الدورة' },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'instructorName',
                  type: 'text',
                  label: { en: 'Instructor Name', ar: 'اسم المدرب' },
                  admin: { width: '50%' },
                },
                {
                  name: 'durationHours',
                  type: 'number',
                  min: 0,
                  label: { en: 'Total Duration (Hours)', ar: 'المدة الإجمالية (ساعات)' },
                  validate: validateNonNegativeNumber('Duration (Hours)'),
                  admin: { width: '50%' },
                },
              ],
            },
            categoryField({
              rootSlug: 'courses',
              name: 'categories',
              hasMany: true,
            }),
            editableImageField({
              asGroup: true,
              overrides: {
                name: 'coverImage',
                label: 'Course Cover Image',
              },
            }) as Field,
            {
              name: 'summary',
              type: 'textarea',
              localized: true,
              label: { en: 'Course Summary', ar: 'ملخص الدورة' },
            },
            {
              name: 'syllabus',
              type: 'array',
              label: { en: 'Course Syllabus', ar: 'منهج الدورة' },
              fields: [
                {
                  name: 'moduleTitle',
                  type: 'text',
                  required: true,
                  localized: true,
                  label: { en: 'Module Title', ar: 'عنوان الوحدة' },
                },
                {
                  name: 'durationMinutes',
                  type: 'number',
                  min: 0,
                  validate: validateNonNegativeNumber('Module Duration'),
                  label: { en: 'Duration (Minutes)', ar: 'المدة (بالدقائق)' },
                },
                {
                  name: 'description',
                  type: 'textarea',
                  localized: true,
                  label: { en: 'Module Description', ar: 'وصف الوحدة' },
                },
              ],
            },
          ],
        },
        {
          label: { en: 'Pricing & Checkout', ar: 'التسعير والدفع' },
          fields: [
            ...payableFields({
              defaultRequiresShipping: false,
              defaultTaxable: true,
              hasCompareAtPrice: true,
            }),
          ],
        },
        seoTab({
          name: 'meta',
          label: { en: 'SEO', ar: 'تحسين محركات البحث' },
          uploadsCollection: 'page-media',
        }),
      ],
    },
  ],
}
