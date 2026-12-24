import type { CollectionConfig } from 'payload'
import { currencyField, validateNonNegativeNumber } from '@bunyaan/asaas/fields'
import { canAccessAdmin, isAdmin, isEditor } from '@bunyaan/asaas/auth'

const ENROLLMENT_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>'

/**
 * User-land `CourseEnrollments` collection in `@asaas/asaas-demo` populated automatically
 * by `payable.collections.courses.onPaymentSuccess` and revoked on full refund by
 * `payable.collections.courses.onPaymentRefunded`.
 */
export const CourseEnrollments: CollectionConfig = {
  slug: 'course-enrollments',
  labels: {
    singular: { en: 'Course Enrollment', ar: 'تسجيل دورة' },
    plural: { en: 'Course Enrollments', ar: 'تسجيلات الدورات' },
  },
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['course', 'student', 'status', 'amountPaid', 'currency', 'enrolledAt'],
    group: 'Platform',
    custom: {
      icon: ENROLLMENT_ICON_SVG,
    },
  },
  access: {
    admin: ({ req }: any) => canAccessAdmin(req?.user),
    read: ({ req }: any) => {
      if (!req?.user) return false
      if (isAdmin(req.user) || isEditor(req.user)) return true
      return {
        student: {
          equals: req.user.id,
        },
      }
    },
    create: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    update: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    delete: ({ req }: any) => isAdmin(req?.user),
  },
  fields: [
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
      index: true,
      label: { en: 'Course', ar: 'الدورة التدريبية' },
    },
    {
      name: 'student',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      label: { en: 'Student', ar: 'الطالب' },
    },
    {
      name: 'studentEmail',
      type: 'email',
      label: { en: 'Student Email', ar: 'البريد الإلكتروني للطالب' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      index: true,
      label: { en: 'Enrollment Status', ar: 'حالة التسجيل' },
      options: [
        { label: { en: 'Active', ar: 'نشط' }, value: 'active' },
        { label: { en: 'Revoked (Refunded)', ar: 'ملغى (مسترد)' }, value: 'revoked' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'amountPaid',
          type: 'number',
          min: 0,
          validate: validateNonNegativeNumber('Amount Paid (Smallest Unit)'),
          label: {
            en: 'Amount Paid (Smallest Unit)',
            ar: 'المبلغ المدفوع (أصغر وحدة عملة)',
          },
          admin: {
            width: '50%',
            readOnly: true,
          },
        },
        currencyField({
          name: 'currency',
          scope: 'store',
          required: false,
          overrides: {
            admin: {
              width: '50%',
              readOnly: true,
            },
          },
        }),
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'order',
          type: 'relationship',
          relationTo: 'orders',
          label: { en: 'Order', ar: 'الطلب' },
          admin: {
            width: '50%',
            readOnly: true,
          },
        },
        {
          name: 'transaction',
          type: 'relationship',
          relationTo: 'transactions',
          index: true,
          label: { en: 'Transaction', ar: 'المعاملة المالية' },
          admin: {
            width: '50%',
            readOnly: true,
          },
        },
      ],
    },
    {
      name: 'enrolledAt',
      type: 'date',
      required: true,
      label: { en: 'Enrolled At', ar: 'تاريخ التسجيل' },
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'revokedAt',
      type: 'date',
      label: { en: 'Revoked At', ar: 'تاريخ الإلغاء' },
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'refundId',
      type: 'text',
      label: { en: 'Refund Reference', ar: 'مرجع الاسترداد' },
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
}
