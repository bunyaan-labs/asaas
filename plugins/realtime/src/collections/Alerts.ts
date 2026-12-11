import type { CollectionConfig } from 'payload'
import { createDefaultIsAdmin, isRequestAdmin, type IsAdminCheck } from '../utils/roles'
import { isSafeUrl } from '../utils/validation'

export type AlertClassification = 'info' | 'warning' | 'danger'
export type AlertPriority = '1' | '2' | '3' | '4' | '5'
export type AlertStatus = 'active' | 'resolved' | 'expired'

/**
 * Options for configuring the Alerts collection.
 */
export interface AlertsCollectionOptions {
  /**
   * Slug of the alerts collection.
   * @default 'alerts'
   */
  slug?: string

  /**
   * Slug of the users collection for recipient and createdBy relationships.
   * @default 'users'
   */
  usersCollection?: string

  /**
   * Slugs of collections that alerts can reference polymorphically.
   * @example ['orders', 'projects', 'tickets']
   */
  relatedCollections?: string[]

  /**
   * The admin role value for role-based access checks.
   * @default 'admin'
   */
  adminRole?: string

  /**
   * Custom admin check predicate (overrides `adminRole`).
   * Defaults to checking `adminRole` (default `'admin'`).
   */
  isAdmin?: IsAdminCheck

  /**
   * Admin group label for this collection in Payload Admin.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string
}

/**
 * Creates the Alerts collection config with configurable options.
 */
export function createAlertsCollection(options: AlertsCollectionOptions = {}): CollectionConfig {
  const {
    slug = 'alerts',
    usersCollection = 'users',
    relatedCollections = [],
    adminRole = 'admin',
    isAdmin,
    adminGroup = { en: 'Notifications', ar: 'الإشعارات' },
  } = options

  const fallbackAdminCheck = isAdmin ?? createDefaultIsAdmin(adminRole)

  return {
    slug,
    labels: {
      singular: { en: 'Alert', ar: 'تنبيه' },
      plural: { en: 'Alerts', ar: 'التنبيهات' },
    },
    admin: {
      useAsTitle: 'title',
      defaultColumns: ['title', 'classification', 'priority', 'status', 'recipient', 'createdAt'],
      description: {
        en: 'System and operational alerts for users and administrators.',
        ar: 'تنبيهات النظام والعمليات للمستخدمين والمشرفين.',
      },
      group: adminGroup,
    },
    access: {
      create: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
      read: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) return true
        return { recipient: { equals: req.user.id } }
      },
      update: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) return true
        return { recipient: { equals: req.user.id } }
      },
      delete: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
    },
    fields: [
      // ── Core content ─────────────────────────────────────────────────────────
      {
        name: 'title',
        type: 'text',
        required: true,
        label: { en: 'Title', ar: 'العنوان' },
      },
      {
        name: 'description',
        type: 'textarea',
        label: { en: 'Description', ar: 'الوصف' },
      },
      {
        name: 'icon',
        type: 'text',
        label: { en: 'Icon', ar: 'الأيقونة' },
        admin: {
          description: {
            en: 'Icon identifier (e.g. LuDollarSign or Bell)',
            ar: 'معرّف الأيقونة (مثل LuDollarSign أو Bell)',
          },
        },
      },
      {
        name: 'url',
        type: 'text',
        label: { en: 'URL', ar: 'الرابط' },
        validate: (value: string | null | undefined) => {
          if (!value || typeof value !== 'string') return true // Allow empty URLs
          if (isSafeUrl(value)) return true
          return 'URL must be a safe http://, https://, or relative path starting with /'
        },
        admin: {
          description: {
            en: 'Internal path the alert links to (e.g. /dashboard/orders/123)',
            ar: 'المسار الداخلي الذي يوجه إليه التنبيه',
          },
        },
      },

      // ── Classification & priority ─────────────────────────────────────────────
      {
        name: 'alertType',
        type: 'text',
        defaultValue: 'general',
        index: true,
        label: { en: 'Alert Type', ar: 'نوع التنبيه' },
        admin: {
          position: 'sidebar',
          description: {
            en: 'Free-form type identifier (e.g. "order_shipped", "payment_failed")',
            ar: 'معرّف نوع التنبيه (مثل: order_shipped أو payment_failed)',
          },
        },
      },
      {
        name: 'classification',
        type: 'select',
        required: true,
        defaultValue: 'info',
        index: true,
        label: { en: 'Classification', ar: 'التصنيف' },
        options: [
          { label: { en: 'Info', ar: 'معلومة' }, value: 'info' },
          { label: { en: 'Warning', ar: 'تحذير' }, value: 'warning' },
          { label: { en: 'Danger', ar: 'خطر' }, value: 'danger' },
        ],
        admin: { position: 'sidebar' },
      },
      {
        name: 'priority',
        type: 'select',
        required: true,
        defaultValue: '3',
        index: true,
        label: { en: 'Priority', ar: 'الأولوية' },
        options: [
          { label: { en: '1 — Lowest', ar: '1 — أدنى' }, value: '1' },
          { label: { en: '2 — Low', ar: '2 — منخفضة' }, value: '2' },
          { label: { en: '3 — Medium', ar: '3 — متوسطة' }, value: '3' },
          { label: { en: '4 — High', ar: '4 — عالية' }, value: '4' },
          { label: { en: '5 — Critical', ar: '5 — حرجة' }, value: '5' },
        ],
        admin: { position: 'sidebar' },
      },

      // ── Lifecycle status ──────────────────────────────────────────────────────
      {
        name: 'status',
        type: 'select',
        required: true,
        defaultValue: 'active',
        index: true,
        label: { en: 'Status', ar: 'الحالة' },
        options: [
          { label: { en: 'Active', ar: 'نشط' }, value: 'active' },
          { label: { en: 'Resolved', ar: 'تم الحل' }, value: 'resolved' },
          { label: { en: 'Expired', ar: 'منتهي الصلاحية' }, value: 'expired' },
        ],
        admin: { position: 'sidebar' },
      },

      // ── Dismissal behaviour ───────────────────────────────────────────────────
      {
        name: 'isDismissible',
        type: 'checkbox',
        defaultValue: true,
        label: { en: 'Is Dismissible?', ar: 'قابل للتجاهل؟' },
        admin: {
          position: 'sidebar',
          description: {
            en: 'If false, the user cannot dismiss this alert manually.',
            ar: 'إذا كان false، لا يمكن للمستخدم تجاهل التنبيه يدوياً.',
          },
        },
      },
      {
        name: 'dismissed',
        type: 'checkbox',
        defaultValue: false,
        label: { en: 'Dismissed by user?', ar: 'تم التجاهل؟' },
        admin: { position: 'sidebar' },
      },
      {
        name: 'dismissedAt',
        type: 'date',
        label: { en: 'Dismissed At', ar: 'تاريخ التجاهل' },
        admin: { position: 'sidebar', readOnly: true },
      },

      // ── Seen tracking ─────────────────────────────────────────────────────────
      {
        name: 'seen',
        type: 'checkbox',
        defaultValue: false,
        index: true,
        label: { en: 'Seen by user?', ar: 'شوهد؟' },
        admin: {
          position: 'sidebar',
          description: {
            en: 'Indicates whether the user has seen this alert in the notification badge/dropdown/page.',
            ar: 'يوضح ما إذا كان المستخدم قد شاهد التنبيه في شارة/قائمة/صفحة الإشعارات.',
          },
        },
      },
      {
        name: 'seenAt',
        type: 'date',
        label: { en: 'Seen At', ar: 'تاريخ المشاهدة' },
        admin: { position: 'sidebar', readOnly: true },
      },

      // ── Expiry ────────────────────────────────────────────────────────────────
      {
        name: 'expiresAt',
        type: 'date',
        label: { en: 'Expires At', ar: 'تاريخ الانتهاء' },
        admin: { position: 'sidebar' },
      },

      // ── Actors ────────────────────────────────────────────────────────────────
      {
        name: 'recipient',
        type: 'relationship',
        relationTo: usersCollection as any,
        required: true,
        index: true,
        label: { en: 'Recipient', ar: 'المستلم' },
        admin: { position: 'sidebar' },
      },
      {
        name: 'createdBy',
        type: 'relationship',
        relationTo: usersCollection as any,
        label: { en: 'Created By', ar: 'أنشئ بواسطة' },
        admin: {
          position: 'sidebar',
          description: {
            en: 'The user who triggered this alert. Null when generated by the system.',
            ar: 'المستخدم الذي أنشأ التنبيه. فارغ عند إنشائه تلقائياً بواسطة النظام.',
          },
        },
      },

      // ── Related entity (Polymorphic Relationship) ──────────────────────────────
      ...(relatedCollections.length > 0
        ? [
            {
              name: 'reference',
              type: 'relationship' as const,
              relationTo: relatedCollections as any,
              index: true,
              label: { en: 'Related Document', ar: 'الملف المعني' },
              admin: { position: 'sidebar' as const },
            },
          ]
        : []),
    ],
    hooks: {
      beforeChange: [
        ({ data, originalDoc }: any) => {
          if (data.seen === true && !originalDoc?.seen) {
            data.seenAt = new Date().toISOString()
          }
          if (data.dismissed === true && !originalDoc?.dismissed) {
            data.dismissedAt = new Date().toISOString()
          }
          return data
        },
      ],
    },
    timestamps: true,
  }
}

/**
 * Default Alerts collection instance.
 */
export const Alerts: CollectionConfig = createAlertsCollection()
