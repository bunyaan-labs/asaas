import type { CollectionConfig } from 'payload'
import { createDefaultIsAdmin, isRequestAdmin, type IsAdminCheck } from '../utils/roles'

export interface PushSubscriptionsCollectionOptions {
  slug?: string
  usersCollection?: string
  isAdmin?: IsAdminCheck
  adminGroup?: { en: string; ar: string } | string
  /**
   * Hide the collection from the Payload Admin sidebar and dashboard so Web Push
   * subscriptions operate strictly as a behind-the-scenes service.
   * @default true
   */
  hidden?: boolean
}

/**
 * Creates the `push-subscriptions` collection that persists browser PushSubscription
 * endpoints and ECDH keys (`p256dh`, `auth`) for native Web Push delivery.
 */
export function createPushSubscriptionsCollection(
  options?: PushSubscriptionsCollectionOptions,
): CollectionConfig {
  const slug = options?.slug ?? 'push-subscriptions'
  const usersCollection = options?.usersCollection ?? 'users'
  const fallbackAdminCheck = options?.isAdmin ?? createDefaultIsAdmin()
  const adminGroup = options?.adminGroup ?? { en: 'Notifications', ar: 'الإشعارات' }
  const hidden = options?.hidden ?? true

  return {
    slug,
    labels: {
      singular: { en: 'Push Subscription', ar: 'اشتراك إشعارات الدفع' },
      plural: { en: 'Push Subscriptions', ar: 'اشتراكات إشعارات الدفع' },
    },
    admin: {
      hidden,
      group: adminGroup,
      useAsTitle: 'endpoint',
      defaultColumns: ['user', 'deviceLabel', 'active', 'updatedAt'],
      listSearchableFields: ['endpoint', 'deviceLabel', 'userAgent'],
      description: {
        en: 'Behind-the-scenes browser Web Push subscriptions used to deliver background push notifications to users. Created and managed automatically when users enable browser push notifications.',
        ar: 'اشتراكات إشعارات الدفع عبر المتصفح (Web Push) تُدار في الخلفية لإرسال الإشعارات للمستخدمين. يتم إنشاؤها وإدارتها تلقائياً عند تفعيل المستخدم لإشعارات المتصفح.',
      },
    },
    timestamps: true,
    access: {
      read: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) {
          return true
        }
        return {
          user: { equals: req.user.id },
        }
      },
      create: ({ req }) => Boolean(req.user),
      update: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) {
          return true
        }
        return { user: { equals: req.user.id } }
      },
      delete: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) {
          return true
        }
        return { user: { equals: req.user.id } }
      },
    },
    hooks: {
      beforeValidate: [
        ({ data, req }) => {
          if (!data || !req.user) return data
          if (!isRequestAdmin(req, fallbackAdminCheck)) {
            data.user = req.user.id
          }
          return data
        },
      ],
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        relationTo: usersCollection as any,
        required: true,
        index: true,
        label: { en: 'User', ar: 'المستخدم' },
        admin: {
          allowCreate: false,
          description: {
            en: 'The user account that owns this browser push subscription and will receive push notifications sent to this endpoint.',
            ar: 'حساب المستخدم المالك لاشتراك إشعارات الدفع هذا والذي سيستلم الإشعارات المرسلة إلى نقطة النهاية هذه.',
          },
          components: {
            Field: '@bunyaan/payload-realtime/admin/UserPickerField#UserPickerField',
          },
        },
      },
      {
        name: 'endpoint',
        type: 'text',
        required: true,
        unique: true,
        index: true,
        label: { en: 'Push Endpoint URL', ar: 'رابط نقطة نهاية الدفع (Endpoint)' },
        admin: {
          placeholder: 'https://fcm.googleapis.com/fcm/send/...',
          description: {
            en: 'Unique browser push service URL provided by the browser PushManager API (e.g. FCM, Mozilla Autopush, or Apple Web Push). Populated automatically upon browser subscription.',
            ar: 'الرابط الفريد لخدمة الإشعارات في المتصفح والمُنشأ عبر واجهة PushManager API (مثل خدمات FCM أو Mozilla أو Apple). يُملأ تلقائياً عند اشتراك المتصفح.',
          },
        },
      },
      {
        name: 'keys',
        type: 'group',
        label: { en: 'Encryption Keys', ar: 'مفاتيح التشفير' },
        admin: {
          description: {
            en: 'ECDH encryption keys from the browser PushSubscription payload, required to encrypt Web Push messages end-to-end.',
            ar: 'مفاتيح التشفير المستخرجة من اشتراك المتصفح، وهي مطلوبة لتشفير رسائل إشعارات الدفع من طرف إلى طرف.',
          },
        },
        fields: [
          {
            name: 'p256dh',
            type: 'text',
            required: true,
            label: { en: 'Public Key (p256dh)', ar: 'المفتاح العام (p256dh)' },
            admin: {
              placeholder: 'Base64URL-encoded P-256 ECDH public key',
              description: {
                en: 'Client public P-256 ECDH key (Base64URL-encoded) from PushSubscription.keys.p256dh used by the server to encrypt push payloads.',
                ar: 'المفتاح العام للعميل بصيغة P-256 ECDH (ترميز Base64URL) من اشتراك المتصفح ويُستخدم لتشفير محتوى الإشعار.',
              },
            },
          },
          {
            name: 'auth',
            type: 'text',
            required: true,
            label: { en: 'Auth Secret (auth)', ar: 'مفتاح المصادقة السري (auth)' },
            admin: {
              placeholder: 'Base64URL-encoded authentication secret',
              description: {
                en: 'Authentication secret (Base64URL-encoded 16-byte token) from PushSubscription.keys.auth required alongside p256dh for message encryption.',
                ar: 'رمز المصادقة السري (16 بايت بترميز Base64URL) من اشتراك المتصفح والمطلوب مع مفتاح p256dh لتشفير الرسائل.',
              },
            },
          },
        ],
      },
      {
        name: 'deviceLabel',
        type: 'text',
        label: { en: 'Device / Browser', ar: 'الجهاز / المتصفح' },
        admin: {
          placeholder: 'e.g. Chrome on Windows, Safari on iPhone',
          description: {
            en: 'Human-readable name to help identify which device or browser owns this subscription (for example, "Work Laptop - Chrome").',
            ar: 'اسم توضيحي يساعد على تمييز الجهاز أو المتصفح المرتبط بهذا الاشتراك (مثل: "لابتوب العمل - كروم").',
          },
        },
      },
      {
        name: 'userAgent',
        type: 'text',
        label: { en: 'User Agent', ar: 'معرّف المتصفح (User Agent)' },
        admin: {
          placeholder: 'Mozilla/5.0 (...)',
          description: {
            en: 'Raw browser User-Agent string captured when the subscription was registered, useful for troubleshooting device compatibility.',
            ar: 'سلسلة User-Agent الخام للمتصفح عند تسجيل الاشتراك، وتفيد في تشخيص مشكلات توافق الأجهزة.',
          },
        },
      },
      {
        name: 'active',
        type: 'checkbox',
        defaultValue: true,
        index: true,
        label: { en: 'Active', ar: 'نشط' },
        admin: {
          description: {
            en: 'When enabled, Web Push notifications are sent to this subscription. Automatically disabled when the user unsubscribes or the browser push service reports the endpoint has expired (HTTP 404/410).',
            ar: 'عند تفعيله، يتم إرسال إشعارات الدفع إلى هذا الاشتراك. يتعطل تلقائياً عند إلغاء المستخدم للاشتراك أو انتهاء صلاحية نقطة النهاية لدى المتصفح.',
          },
        },
      },
    ],
  }
}

export const PushSubscriptions: CollectionConfig = createPushSubscriptionsCollection()
