// NOTE: URL paths here are canonical defaults matching the settings global defaults.
// They cannot be resolved dynamically at module initialization time.
// For runtime URL resolution, use getPageUrl() from core/services/pageUrls.service.
import type { Payload } from 'payload'
import {
  registerAdminNotificationEvents,
  registerDefaultEmailLayout,
  registerNotificationEvents,
  registerNotificationTemplates,
  registerSiteInfoResolver,
  type AdminNotificationConfig,
  type EventDefinition,
  type EventTemplateDefinition,
  type NotificationTemplatesMap,
  type SiteInfoResolution,
} from '@bunyaan/payload-realtime'
import { getAsaasEmailTemplate } from '../emails/readEmailTemplate'

// ---------------------------------------------------------------------------
// 1. Asaas Admin Notification Preferences & Events Registry
// ---------------------------------------------------------------------------

export const asaasAdminNotificationsConfig: AdminNotificationConfig[] = [
  {
    prefKey: 'system_alert',
    eventType: 'SYSTEM_ALERT',
    defaultValue: true,
    label: { en: 'System Alerts', ar: 'تنبيهات النظام' },
  },
  {
    prefKey: 'transaction_completed',
    eventType: 'TRANSACTION_COMPLETED',
    defaultValue: true,
    label: { en: 'Order Completed', ar: 'اكتمال الطلب' },
  },
  {
    prefKey: 'transaction_failed',
    eventType: 'TRANSACTION_FAILED',
    defaultValue: true,
    label: { en: 'Transaction Failed', ar: 'فشل المعاملة' },
  },
  {
    prefKey: 'order_placed',
    eventType: 'ORDER_PLACED',
    defaultValue: true,
    label: { en: 'Order Placed', ar: 'طلب جديد' },
  },
  {
    prefKey: 'booking_created',
    eventType: 'BOOKING_CREATED',
    defaultValue: true,
    label: { en: 'New Booking', ar: 'حجز جديد' },
  },
  {
    prefKey: 'booking_rescheduled',
    eventType: 'BOOKING_RESCHEDULED',
    defaultValue: true,
    label: { en: 'Booking Rescheduled', ar: 'تعديل موعد الحجز' },
  },
  {
    prefKey: 'booking_cancelled',
    eventType: 'BOOKING_CANCELLED',
    defaultValue: true,
    label: { en: 'Booking Cancelled', ar: 'إلغاء الحجز' },
  },
  {
    prefKey: 'refund_raised',
    eventType: 'REFUND_RAISED',
    defaultValue: true,
    label: { en: 'Refund Request', ar: 'طلب استرجاع' },
  },
  {
    prefKey: 'refund_processed',
    eventType: 'REFUND_PROCESSED',
    defaultValue: true,
    label: { en: 'Refund Processed', ar: 'معالجة الاسترجاع' },
  },
  {
    prefKey: 'contact_submitted',
    eventType: 'CONTACT_SUBMITTED',
    defaultValue: true,
    label: { en: 'Contact Form', ar: 'نموذج تواصل' },
  },
  {
    prefKey: 'user_created',
    eventType: 'USER_CREATED',
    defaultValue: true,
    label: { en: 'New User Registered', ar: 'مستخدم جديد' },
  },
  {
    prefKey: 'user_deleted',
    eventType: 'USER_DELETED',
    defaultValue: true,
    label: { en: 'User Deleted', ar: 'حذف مستخدم' },
  },
  {
    prefKey: 'testimonial_submitted',
    eventType: 'TESTIMONIAL_SUBMITTED',
    defaultValue: true,
    label: { en: 'New Testimonial', ar: 'تقييم جديد' },
  },
  {
    prefKey: 'newsletter_signup',
    eventType: 'NEWSLETTER_SIGNUP',
    defaultValue: true,
    label: { en: 'Newsletter Signup', ar: 'اشتراك نشرة بريدية' },
  },
  {
    prefKey: 'page_published',
    eventType: 'PAGE_PUBLISHED',
    defaultValue: false,
    label: { en: 'Page Published', ar: 'نشر صفحة' },
  },
  {
    prefKey: 'post_published',
    eventType: 'POST_PUBLISHED',
    defaultValue: false,
    label: { en: 'Post Published', ar: 'نشر مقال' },
  },
  {
    prefKey: 'subscription_created',
    eventType: 'SUBSCRIPTION_CREATED',
    defaultValue: true,
    label: { en: 'Subscription Created', ar: 'اشتراك جديد' },
  },
  {
    prefKey: 'subscription_cancelled',
    eventType: 'SUBSCRIPTION_CANCELLED',
    defaultValue: true,
    label: { en: 'Subscription Cancelled', ar: 'إلغاء اشتراك' },
  },
]

export const asaasEventsList: EventDefinition[] = [
  {
    eventType: 'ORDER_PLACED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert', 'push'],
    prefKey: 'order_placed',
    label: { en: 'Order Placed', ar: 'تم استلام طلب جديد' },
  },
  {
    eventType: 'TRANSACTION_COMPLETED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert', 'push'],
    prefKey: 'transaction_completed',
    label: { en: 'Transaction Completed', ar: 'اكتمال المعاملة المالية' },
  },
  {
    eventType: 'TRANSACTION_FAILED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'transaction_failed',
    label: { en: 'Transaction Failed', ar: 'فشل المعاملة المالية' },
  },
  {
    eventType: 'REFUND_RAISED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'refund_raised',
    label: { en: 'Refund Request', ar: 'طلب استرداد مالي' },
  },
  {
    eventType: 'REFUND_PROCESSED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert', 'push'],
    prefKey: 'refund_processed',
    label: { en: 'Refund Processed', ar: 'تمت معالجة الاسترداد' },
  },
  {
    eventType: 'BOOKING_CREATED',
    category: 'bookings',
    channels: ['email', 'sms', 'realtime', 'alert', 'push'],
    prefKey: 'booking_created',
    label: { en: 'Booking Created', ar: 'حجز موعد جديد' },
  },
  {
    eventType: 'BOOKING_RESCHEDULED',
    category: 'bookings',
    channels: ['email', 'sms', 'realtime', 'alert', 'push'],
    prefKey: 'booking_rescheduled',
    label: { en: 'Booking Rescheduled', ar: 'تعديل موعد الحجز' },
  },
  {
    eventType: 'BOOKING_CANCELLED',
    category: 'bookings',
    channels: ['email', 'sms', 'realtime', 'alert'],
    prefKey: 'booking_cancelled',
    label: { en: 'Booking Cancelled', ar: 'إلغاء الحجز' },
  },
  {
    eventType: 'BOOKING_REMINDER',
    category: 'bookings',
    channels: ['email', 'sms', 'push', 'whatsapp'],
    label: { en: 'Booking Reminder', ar: 'تذكير بالموعد' },
  },
  {
    eventType: 'CONTACT_SUBMITTED',
    category: 'system',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'contact_submitted',
    label: { en: 'Contact Message', ar: 'رسالة تواصل جديدة' },
  },
  {
    eventType: 'CONTACT_RECEIPT',
    category: 'system',
    channels: ['email'],
    label: { en: 'Contact Receipt', ar: 'تأكيد استلام رسالة التواصل' },
  },
  {
    eventType: 'TESTIMONIAL_SUBMITTED',
    category: 'social',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'testimonial_submitted',
    label: { en: 'Testimonial Submitted', ar: 'تقييم جديد للمراجعة' },
  },
  {
    eventType: 'USER_CREATED',
    category: 'security',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'user_created',
    label: { en: 'New User Registered', ar: 'تسجيل مستخدم جديد' },
  },
  {
    eventType: 'USER_APPROVED',
    category: 'security',
    channels: ['email', 'sms', 'push'],
    label: { en: 'Account Approved', ar: 'الموافقة على الحساب' },
  },
  {
    eventType: 'USER_DISAPPROVED',
    category: 'security',
    channels: ['email', 'sms'],
    label: { en: 'Account Disapproved', ar: 'إيقاف الحساب' },
  },
  {
    eventType: 'USER_DELETED',
    category: 'security',
    channels: ['email', 'realtime'],
    prefKey: 'user_deleted',
    label: { en: 'User Deleted', ar: 'حذف مستخدم' },
  },
  {
    eventType: 'WELCOME_USER',
    category: 'security',
    channels: ['email', 'push'],
    label: { en: 'Welcome User', ar: 'أهلاً بك معنا' },
  },
  {
    eventType: 'FORGOT-PASSWORD',
    category: 'security',
    channels: ['email'],
    label: { en: 'Reset Password', ar: 'إعادة تعيين كلمة المرور' },
  },
  {
    eventType: 'PASSWORD-RESET-SUCCESS',
    category: 'security',
    channels: ['email', 'alert'],
    label: { en: 'Password Changed', ar: 'تم تغيير كلمة المرور' },
  },
  {
    eventType: 'ADMIN_RESET_PASSWORD',
    category: 'security',
    channels: ['email', 'sms'],
    label: { en: 'Admin Password Reset Link', ar: 'رابط تعيين كلمة المرور' },
  },
  {
    eventType: 'VERIFY_EMAIL',
    category: 'security',
    channels: ['email'],
    label: { en: 'Verify Email Address', ar: 'تأكيد البريد الإلكتروني' },
  },
  {
    eventType: 'MAGIC_LINK_LOGIN',
    category: 'security',
    channels: ['email'],
    label: { en: 'Magic Sign-In Link', ar: 'رابط الدخول السريع' },
  },
  {
    eventType: 'OTP_VERIFICATION',
    category: 'security',
    channels: ['sms', 'whatsapp'],
    label: { en: 'Verification Code (OTP)', ar: 'رمز التحقق' },
  },
  {
    eventType: 'NEWSLETTER_SIGNUP',
    category: 'marketing',
    channels: ['email', 'realtime'],
    prefKey: 'newsletter_signup',
    label: { en: 'Newsletter Subscription', ar: 'اشتراك في النشرة البريدية' },
  },
  {
    eventType: 'SUBSCRIPTION_CREATED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'subscription_created',
    label: { en: 'Subscription Created', ar: 'اشتراك جديد' },
  },
  {
    eventType: 'SUBSCRIPTION_CANCELLED',
    category: 'orders',
    channels: ['email', 'realtime', 'alert'],
    prefKey: 'subscription_cancelled',
    label: { en: 'Subscription Cancelled', ar: 'إلغاء الاشتراك' },
  },
  {
    eventType: 'PAGE_PUBLISHED',
    category: 'system',
    channels: ['email', 'realtime'],
    prefKey: 'page_published',
    label: { en: 'Page Published', ar: 'تم نشر الصفحة' },
  },
  {
    eventType: 'PAGE_UNPUBLISHED',
    category: 'system',
    channels: ['email', 'realtime'],
    label: { en: 'Page Unpublished', ar: 'تم إيقاف نشر الصفحة' },
  },
  {
    eventType: 'POST_PUBLISHED',
    category: 'system',
    channels: ['email', 'realtime'],
    prefKey: 'post_published',
    label: { en: 'Post Published', ar: 'تم نشر المقال' },
  },
  {
    eventType: 'POST_UNPUBLISHED',
    category: 'system',
    channels: ['email', 'realtime'],
    label: { en: 'Post Unpublished', ar: 'تم إيقاف نشر المقال' },
  },
]

// ---------------------------------------------------------------------------
// 2. Helper Utilities for Dynamic Omnichannel Templates
// ---------------------------------------------------------------------------

function makeTemplate(
  category: EventTemplateDefinition['category'],
  en: {
    subject: string
    body: string | ((data: Record<string, any>) => string)
    sms?: string | ((data: Record<string, any>) => string)
    url?: string | ((data: Record<string, any>) => string)
    ctaLabel?: string
  },
  ar: {
    subject: string
    body: string | ((data: Record<string, any>) => string)
    sms?: string | ((data: Record<string, any>) => string)
    url?: string | ((data: Record<string, any>) => string)
    ctaLabel?: string
  },
): { en: EventTemplateDefinition; ar: EventTemplateDefinition } {
  const buildDef = (cfg: typeof en): EventTemplateDefinition => ({
    category,
    email: ({ data, serverUrl }) => {
      const text = typeof cfg.body === 'function' ? cfg.body(data) : cfg.body
      const relUrl = typeof cfg.url === 'function' ? cfg.url(data) : cfg.url
      const fullUrl =
        relUrl && relUrl.startsWith('/') && serverUrl ? `${serverUrl}${relUrl}` : relUrl
      return {
        subject: cfg.subject,
        headline: cfg.subject,
        title: cfg.subject,
        content: text,
        body: text,
        ...(fullUrl
          ? {
              cta: {
                url: fullUrl,
                label: cfg.ctaLabel || cfg.subject,
                buttonLabel: cfg.ctaLabel || cfg.subject,
              },
            }
          : {}),
      }
    },
    sms: ({ data }) => {
      if (cfg.sms) return typeof cfg.sms === 'function' ? cfg.sms(data) : cfg.sms
      const text = typeof cfg.body === 'function' ? cfg.body(data) : cfg.body
      return `${cfg.subject}: ${text}`
    },
    push: ({ data, serverUrl }) => {
      const text = typeof cfg.body === 'function' ? cfg.body(data) : cfg.body
      const relUrl = typeof cfg.url === 'function' ? cfg.url(data) : cfg.url
      const fullUrl =
        relUrl && relUrl.startsWith('/') && serverUrl ? `${serverUrl}${relUrl}` : relUrl
      return {
        title: cfg.subject,
        body: text,
        url: fullUrl,
      }
    },
    whatsapp: ({ data, serverUrl }) => {
      const text = typeof cfg.body === 'function' ? cfg.body(data) : cfg.body
      const relUrl = typeof cfg.url === 'function' ? cfg.url(data) : cfg.url
      const fullUrl =
        relUrl && relUrl.startsWith('/') && serverUrl ? `${serverUrl}${relUrl}` : relUrl
      return `*${cfg.subject}*\n${text}${fullUrl ? `\n${fullUrl}` : ''}`
    },
    telegram: ({ data, serverUrl }) => {
      const text = typeof cfg.body === 'function' ? cfg.body(data) : cfg.body
      const relUrl = typeof cfg.url === 'function' ? cfg.url(data) : cfg.url
      const fullUrl =
        relUrl && relUrl.startsWith('/') && serverUrl ? `${serverUrl}${relUrl}` : relUrl
      return {
        title: cfg.subject,
        body: `${text}${fullUrl ? `\n[Open Link](${fullUrl})` : ''}`,
      }
    },
    realtime: ({ data }) => ({
      title: cfg.subject,
      body: typeof cfg.body === 'function' ? cfg.body(data) : cfg.body,
      url: typeof cfg.url === 'function' ? cfg.url(data) : cfg.url,
    }),
    alert: ({ data }) => ({
      title: cfg.subject,
      body: typeof cfg.body === 'function' ? cfg.body(data) : cfg.body,
      url: typeof cfg.url === 'function' ? cfg.url(data) : cfg.url,
    }),
  })

  return { en: buildDef(en), ar: buildDef(ar) }
}

const TEMPLATE_ENTRIES = {
  CONTACT_SUBMITTED: makeTemplate(
    'system',
    {
      subject: 'New Contact Inquiry Received',
      body: (d) => `A new contact message was submitted${d?.name ? ` by ${d.name}` : ''}.`,
      url: '/admin/collections/contacts',
      ctaLabel: 'View Messages',
    },
    {
      subject: 'تم استلام رسالة تواصل جديدة',
      body: (d) => `تم إرسال رسالة جديدة${d?.name ? ` من ${d.name}` : ''} عبر نموذج التواصل.`,
      url: '/admin/collections/contacts',
      ctaLabel: 'عرض الرسائل',
    },
  ),
  CONTACT_RECEIPT: makeTemplate(
    'system',
    {
      subject: 'We Received Your Message',
      body: (d) =>
        `Hello${d?.name ? ` ${d.name}` : ''}, thank you for reaching out. Our team will reply shortly.`,
      url: '/contact',
      ctaLabel: 'Visit Website',
    },
    {
      subject: 'تم استلام رسالتك بنجاح',
      body: (d) =>
        `مرحباً${d?.name ? ` ${d.name}` : ''}، شكراً لتواصلك معنا. سيقوم فريقنا بالرد عليك قريباً.`,
      url: '/contact',
      ctaLabel: 'زيارة الموقع',
    },
  ),
  ORDER_PLACED: makeTemplate(
    'orders',
    {
      subject: 'Order Confirmation',
      body: (d) =>
        `Thank you for your order${d?.orderNumber || d?.orderId ? ` #${d.orderNumber || d.orderId}` : ''}.`,
      sms: (d) => `Your order #${d?.orderNumber || d?.orderId || ''} has been received.`,
      url: (d) => `/my-account/orders?tab=ecommerce${d?.orderId ? `&orderId=${d.orderId}` : ''}`,
      ctaLabel: 'View Your Order',
    },
    {
      subject: 'تأكيد استلام الطلب',
      body: (d) =>
        `شكراً لطلبك${d?.orderNumber || d?.orderId ? ` #${d.orderNumber || d.orderId}` : ''}.`,
      sms: (d) => `تم استلام طلبك رقم #${d?.orderNumber || d?.orderId || ''} بنجاح.`,
      url: (d) => `/my-account/orders?tab=ecommerce${d?.orderId ? `&orderId=${d.orderId}` : ''}`,
      ctaLabel: 'عرض الطلب',
    },
  ),
  TRANSACTION_COMPLETED: makeTemplate(
    'orders',
    {
      subject: 'Order & Payment Completed',
      body: (d) => `Transaction ${d?.transactionId || ''} completed successfully.`,
      url: '/admin/collections/orders',
      ctaLabel: 'View Order',
    },
    {
      subject: 'تمت عملية الدفع بنجاح',
      body: (d) => `تم إتمام المعاملة ${d?.transactionId || ''} بنجاح.`,
      url: '/admin/collections/orders',
      ctaLabel: 'عرض الطلب',
    },
  ),
  TRANSACTION_FAILED: makeTemplate(
    'orders',
    {
      subject: 'Payment Transaction Failed',
      body: (d) => `A payment attempt failed${d?.reason ? `: ${d.reason}` : ''}. Please review.`,
      url: '/admin/collections/transactions',
      ctaLabel: 'Review Transactions',
    },
    {
      subject: 'فشل في عملية الدفع',
      body: (d) => `تعذر إتمام عملية الدفع${d?.reason ? `: ${d.reason}` : ''}. يرجى المراجعة.`,
      url: '/admin/collections/transactions',
      ctaLabel: 'مراجعة المعاملات',
    },
  ),
  BOOKING_CREATED: makeTemplate(
    'bookings',
    {
      subject: 'Booking Confirmed',
      body: (d) =>
        `Your booking${d?.resourceTitle ? ` for ${d.resourceTitle}` : ''} has been confirmed${d?.dateLabel ? ` (${d.dateLabel})` : ''}.`,
      sms: (d) =>
        `Booking confirmed${d?.resourceTitle ? ` for ${d.resourceTitle}` : ''}${d?.dateLabel ? ` on ${d.dateLabel}` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'View Booking',
    },
    {
      subject: 'تم تأكيد الحجز',
      body: (d) =>
        `تم تأكيد حجزك${d?.resourceTitle ? ` لـ ${d.resourceTitle}` : ''}${d?.dateLabel ? ` (${d.dateLabel})` : ''}.`,
      sms: (d) =>
        `تم تأكيد حجزك${d?.resourceTitle ? ` لـ ${d.resourceTitle}` : ''}${d?.dateLabel ? ` بتاريخ ${d.dateLabel}` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'عرض الحجز',
    },
  ),
  BOOKING_RESCHEDULED: makeTemplate(
    'bookings',
    {
      subject: 'Booking Rescheduled',
      body: (d) =>
        `Your booking${d?.resourceTitle ? ` for ${d.resourceTitle}` : ''} has been rescheduled.`,
      sms: (d) =>
        `Your booking${d?.resourceTitle ? ` (${d.resourceTitle})` : ''} has been rescheduled.`,
      url: '/my-account/bookings',
      ctaLabel: 'View Schedule',
    },
    {
      subject: 'تم تعديل موعد الحجز',
      body: (d) => `تم إعادة جدولة حجزك${d?.resourceTitle ? ` لـ ${d.resourceTitle}` : ''}.`,
      sms: (d) => `تم تعديل موعد حجزك${d?.resourceTitle ? ` (${d.resourceTitle})` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'عرض الجدول',
    },
  ),
  BOOKING_CANCELLED: makeTemplate(
    'bookings',
    {
      subject: 'Booking Cancelled',
      body: (d) =>
        `Your booking${d?.resourceTitle ? ` for ${d.resourceTitle}` : ''} has been cancelled.`,
      sms: (d) => `Your booking${d?.resourceTitle ? ` (${d.resourceTitle})` : ''} was cancelled.`,
      url: '/my-account/bookings',
      ctaLabel: 'View Bookings',
    },
    {
      subject: 'تم إلغاء الحجز',
      body: (d) => `تم إلغاء حجزك${d?.resourceTitle ? ` لـ ${d.resourceTitle}` : ''}.`,
      sms: (d) => `تم إلغاء حجزك${d?.resourceTitle ? ` (${d.resourceTitle})` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'عرض الحجوزات',
    },
  ),
  BOOKING_REMINDER: makeTemplate(
    'bookings',
    {
      subject: 'Upcoming Booking Reminder',
      body: (d) =>
        `Reminder: You have an upcoming booking${d?.resourceTitle ? ` for ${d.resourceTitle}` : ''}${d?.dateLabel ? ` at ${d.dateLabel}` : ''}.`,
      sms: (d) =>
        `Reminder: Upcoming booking${d?.resourceTitle ? ` (${d.resourceTitle})` : ''}${d?.dateLabel ? ` at ${d.dateLabel}` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'View Booking',
    },
    {
      subject: 'تذكير بموعدك القادم',
      body: (d) =>
        `تذكير: لديك حجز قادم${d?.resourceTitle ? ` لـ ${d.resourceTitle}` : ''}${d?.dateLabel ? ` في ${d.dateLabel}` : ''}.`,
      sms: (d) =>
        `تذكير بحجزك القادم${d?.resourceTitle ? ` (${d.resourceTitle})` : ''}${d?.dateLabel ? ` في ${d.dateLabel}` : ''}.`,
      url: '/my-account/bookings',
      ctaLabel: 'عرض الحجز',
    },
  ),
  REFUND_RAISED: makeTemplate(
    'orders',
    {
      subject: 'New Refund Request',
      body: (d) =>
        `A refund request has been raised${d?.referenceNumber ? ` (${d.referenceNumber})` : ''}.`,
      url: '/admin/collections/refund-requests',
      ctaLabel: 'Process Refund',
    },
    {
      subject: 'طلب استرجاع مالي جديد',
      body: (d) => `تم رفع طلب استرداد مالي${d?.referenceNumber ? ` (${d.referenceNumber})` : ''}.`,
      url: '/admin/collections/refund-requests',
      ctaLabel: 'معالجة الطلب',
    },
  ),
  REFUND_PROCESSED: makeTemplate(
    'orders',
    {
      subject: 'Refund Issued',
      body: (d) =>
        `Your refund${d?.referenceNumber ? ` (${d.referenceNumber})` : ''} has been processed.`,
      url: '/my-account/orders',
      ctaLabel: 'View Details',
    },
    {
      subject: 'تمت معالجة الاسترجاع المالي',
      body: (d) =>
        `تمت معالجة طلب الاسترداد${d?.referenceNumber ? ` (${d.referenceNumber})` : ''} بنجاح.`,
      url: '/my-account/orders',
      ctaLabel: 'عرض التفاصيل',
    },
  ),
  USER_CREATED: makeTemplate(
    'security',
    {
      subject: 'New Account Registration',
      body: (d) => `A new user${d?.email ? ` (${d.email})` : ''} registered.`,
      url: '/admin/collections/users',
      ctaLabel: 'View Users',
    },
    {
      subject: 'تسجيل مستخدم جديد',
      body: (d) => `قام مستخدم جديد${d?.email ? ` (${d.email})` : ''} بالتسجيل.`,
      url: '/admin/collections/users',
      ctaLabel: 'عرض المستخدمين',
    },
  ),
  USER_APPROVED: makeTemplate(
    'security',
    {
      subject: 'Account Approved',
      body: 'Congratulations! Your account has been approved by our team and is now active.',
      sms: 'Your account has been approved and is now active.',
      url: '/login',
      ctaLabel: 'Sign In',
    },
    {
      subject: 'تم تفعيل حسابك',
      body: 'تهانينا! تمت الموافقة على حسابك وأصبح نشطاً الآن.',
      sms: 'تمت الموافقة على حسابك ويمكنك الآن تسجيل الدخول.',
      url: '/login',
      ctaLabel: 'تسجيل الدخول',
    },
  ),
  USER_DISAPPROVED: makeTemplate(
    'security',
    {
      subject: 'Account Update Notice',
      body: 'Your account approval status has changed. Please contact support for details.',
      sms: 'Your account access requires review. Please contact support.',
      url: '/contact',
      ctaLabel: 'Contact Support',
    },
    {
      subject: 'تحديث حالة الحساب',
      body: 'تم تحديث حالة حسابك. يرجى التواصل مع الدعم الفني لمزيد من التفاصيل.',
      sms: 'تم تحديث حالة حسابك. يرجى التواصل مع الدعم الفني.',
      url: '/contact',
      ctaLabel: 'تواصل مع الدعم',
    },
  ),
  USER_DELETED: makeTemplate(
    'security',
    {
      subject: 'User Account Deleted',
      body: 'A user account was removed from the system.',
      url: '/admin/collections/users',
      ctaLabel: 'View Users',
    },
    {
      subject: 'تم حذف حساب مستخدم',
      body: 'تمت إزالة حساب مستخدم من النظام.',
      url: '/admin/collections/users',
      ctaLabel: 'عرض المستخدمين',
    },
  ),
  WELCOME_USER: makeTemplate(
    'security',
    {
      subject: 'Welcome to Our Community',
      body: 'Welcome! Your account has been successfully created. Explore your profile to get started.',
      url: '/my-account',
      ctaLabel: 'My Account',
    },
    {
      subject: 'أهلاً بك معنا',
      body: 'مرحباً بك! تم إنشاء حسابك بنجاح. استكشف ملفك الشخصي للبدء.',
      url: '/my-account',
      ctaLabel: 'حسابي',
    },
  ),
  'FORGOT-PASSWORD': makeTemplate(
    'security',
    {
      subject: 'Reset Your Password',
      body: (d) => `Click the button below to set a new password.${d?.resetUrl ? '' : ''}`,
      url: (d) => d?.resetUrl || '/forgot-password',
      ctaLabel: 'Reset Password',
    },
    {
      subject: 'إعادة تعيين كلمة المرور',
      body: 'اضغط على الزر أدناه لتعيين كلمة مرور جديدة.',
      url: (d) => d?.resetUrl || '/forgot-password',
      ctaLabel: 'إعادة التعيين',
    },
  ),
  'PASSWORD-RESET-SUCCESS': makeTemplate(
    'security',
    {
      subject: 'Password Changed Successfully',
      body: 'Your account password was recently changed. If you did not perform this change, please contact support immediately.',
      url: '/my-account?section=security&updated=password',
      ctaLabel: 'Go to Security Settings',
    },
    {
      subject: 'تم تغيير كلمة المرور بنجاح',
      body: 'تم تحديث كلمة المرور الخاصة بحسابك بنجاح.',
      url: '/my-account?section=security&updated=password',
      ctaLabel: 'إعدادات الأمان',
    },
  ),
  ADMIN_RESET_PASSWORD: makeTemplate(
    'security',
    {
      subject: 'Set Your Account Password',
      body: (d) =>
        `An administrator has generated a secure login link for your account.${d?.magicResetUrl ? '' : ''}`,
      sms: (d) =>
        `You can log in and set your new password using this secure link: ${d?.magicResetUrl || ''}`,
      url: (d) => d?.magicResetUrl || '/reset-password',
      ctaLabel: 'Set New Password',
    },
    {
      subject: 'تعيين كلمة مرور حسابك',
      body: 'قام مسؤول النظام بإنشاء رابط آمن لتعيين كلمة المرور الخاصة بحسابك.',
      sms: (d) =>
        `يمكنك الدخول وتعيين كلمة المرور من خلال الرابط التالي: ${d?.magicResetUrl || ''}`,
      url: (d) => d?.magicResetUrl || '/reset-password',
      ctaLabel: 'تعيين كلمة المرور',
    },
  ),
  VERIFY_EMAIL: makeTemplate(
    'security',
    {
      subject: 'Verify your email address',
      body: 'Please confirm your email address by clicking the link below.',
      url: (d) => d?.url || '/verify-email',
      ctaLabel: 'Verify Email Address',
    },
    {
      subject: 'تأكيد البريد الإلكتروني',
      body: 'يرجى تأكيد عنوان بريدك الإلكتروني عبر الرابط أدناه.',
      url: (d) => d?.url || '/verify-email',
      ctaLabel: 'تأكيد البريد',
    },
  ),
  MAGIC_LINK_LOGIN: makeTemplate(
    'security',
    {
      subject: 'Your Sign-In Link',
      body: 'Click the link below to sign in to your account instantly.',
      url: (d) => d?.url || '/login',
      ctaLabel: 'Sign In Now',
    },
    {
      subject: 'رابط تسجيل الدخول السريع',
      body: 'اضغط على الرابط أدناه لتسجيل الدخول إلى حسابك مباشرة.',
      url: (d) => d?.url || '/login',
      ctaLabel: 'تسجيل الدخول',
    },
  ),
  OTP_VERIFICATION: makeTemplate(
    'security',
    {
      subject: 'Verification Code',
      body: (d) => `Your verification code is: ${d?.code || ''}`,
      sms: (d) => `Your verification code is: ${d?.code || ''}`,
    },
    {
      subject: 'رمز التحقق',
      body: (d) => `رمز التحقق الخاص بك هو: ${d?.code || ''}`,
      sms: (d) => `رمز التحقق الخاص بك هو: ${d?.code || ''}`,
    },
  ),
  TESTIMONIAL_SUBMITTED: makeTemplate(
    'social',
    {
      subject: 'New Testimonial Submitted for Review',
      body: (d) =>
        `A new ${d?.rating || 5}-star testimonial was submitted by ${d?.authorName || 'a customer'}.`,
      url: (d) =>
        d?.testimonialDocId
          ? `/admin/collections/testimonials/${d.testimonialDocId}`
          : '/admin/collections/testimonials',
      ctaLabel: 'Review Testimonial',
    },
    {
      subject: 'تقييم جديد بانتظار المراجعة',
      body: (d) =>
        `أرسل ${d?.authorName || 'أحد العملاء'} تقييماً جديداً بـ ${d?.rating || 5} نجوم.`,
      url: (d) =>
        d?.testimonialDocId
          ? `/admin/collections/testimonials/${d.testimonialDocId}`
          : '/admin/collections/testimonials',
      ctaLabel: 'مراجعة التقييم',
    },
  ),
  NEWSLETTER_SIGNUP: makeTemplate(
    'marketing',
    {
      subject: 'New Newsletter Subscription',
      body: 'Thank you for subscribing to our updates and news!',
      url: '/',
      ctaLabel: 'Visit Website',
    },
    {
      subject: 'اشتراك في النشرة البريدية',
      body: 'شكراً لاشتراكك في نشرتنا البريدية!',
      url: '/',
      ctaLabel: 'زيارة الموقع',
    },
  ),
  PAGE_PUBLISHED: makeTemplate(
    'system',
    {
      subject: 'Page Published',
      body: 'A page has been published to the live website.',
      url: '/admin/collections/pages',
      ctaLabel: 'View Pages',
    },
    {
      subject: 'تم نشر صفحة',
      body: 'تم نشر صفحة جديدة على الموقع.',
      url: '/admin/collections/pages',
      ctaLabel: 'عرض الصفحات',
    },
  ),
  PAGE_UNPUBLISHED: makeTemplate(
    'system',
    {
      subject: 'Page Unpublished',
      body: 'A page has been moved back to drafts.',
      url: '/admin/collections/pages',
      ctaLabel: 'View Pages',
    },
    {
      subject: 'تم إلغاء نشر صفحة',
      body: 'تمت إعادة الصفحة إلى المسودات.',
      url: '/admin/collections/pages',
      ctaLabel: 'عرض الصفحات',
    },
  ),
  POST_PUBLISHED: makeTemplate(
    'system',
    {
      subject: 'Post Published',
      body: 'A new blog post has been published.',
      url: '/admin/collections/posts',
      ctaLabel: 'View Posts',
    },
    {
      subject: 'تم نشر مقال',
      body: 'تم نشر مقال جديد في المدونة.',
      url: '/admin/collections/posts',
      ctaLabel: 'عرض المقالات',
    },
  ),
  POST_UNPUBLISHED: makeTemplate(
    'system',
    {
      subject: 'Post Unpublished',
      body: 'A blog post was unpublished.',
      url: '/admin/collections/posts',
      ctaLabel: 'View Posts',
    },
    {
      subject: 'تم إلغاء نشر مقال',
      body: 'تم إيقاف نشر المقال.',
      url: '/admin/collections/posts',
      ctaLabel: 'عرض المقالات',
    },
  ),
  SUBSCRIPTION_CREATED: makeTemplate(
    'orders',
    {
      subject: 'New Subscription Activated',
      body: 'A subscription has been activated.',
      url: '/admin/collections/subscriptions',
      ctaLabel: 'View Subscriptions',
    },
    {
      subject: 'تم تفعيل الاشتراك',
      body: 'تم إنشاء وتفعيل اشتراك جديد.',
      url: '/admin/collections/subscriptions',
      ctaLabel: 'عرض الاشتراكات',
    },
  ),
  SUBSCRIPTION_CANCELLED: makeTemplate(
    'orders',
    {
      subject: 'Subscription Cancelled',
      body: 'A subscription has been cancelled.',
      url: '/admin/collections/subscriptions',
      ctaLabel: 'View Subscriptions',
    },
    {
      subject: 'تم إلغاء الاشتراك',
      body: 'تم إلغاء الاشتراك.',
      url: '/admin/collections/subscriptions',
      ctaLabel: 'عرض الاشتراكات',
    },
  ),
}

export const asaasDefaultNotificationTemplates: {
  en: NotificationTemplatesMap
  ar: NotificationTemplatesMap
} = {
  en: Object.fromEntries(Object.entries(TEMPLATE_ENTRIES).map(([k, v]) => [k, v.en])),
  ar: Object.fromEntries(Object.entries(TEMPLATE_ENTRIES).map(([k, v]) => [k, v.ar])),
}

/**
 * Allows developers using `@bunyaan/asaas` to easily override any default event or channel
 * template from their own code while preserving untouched channels & events.
 */
export function overrideAsaasNotificationTemplates(
  overrides: NotificationTemplatesMap | Record<string, NotificationTemplatesMap>,
  options?: { locale?: string; overwrite?: boolean },
): void {
  registerNotificationTemplates(overrides, options)
}

// ---------------------------------------------------------------------------
// 3. Asaas Site Info Resolver (decoupled from @bunyaan/payload-realtime)
// ---------------------------------------------------------------------------

function pickLocalizedString(val: any, locale?: string): string | undefined {
  if (!val) return undefined
  if (typeof val === 'string' && val.trim()) return val.trim()
  if (typeof val === 'object') {
    if (locale && typeof val[locale] === 'string' && val[locale].trim()) return val[locale].trim()
    if (typeof val.en === 'string' && val.en.trim()) return val.en.trim()
    if (typeof val.ar === 'string' && val.ar.trim()) return val.ar.trim()
  }
  return undefined
}

/**
 * Resolves `siteName`, `logoUrl`, and `contactEmail` from Asaas's `settings` /
 * `website-settings` globals and `page-media` / `media` collections.
 */
export async function asaasSiteInfoResolver(
  payload: Payload,
  locale?: string,
): Promise<SiteInfoResolution> {
  try {
    const rawServerUrl =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.PAYLOAD_PUBLIC_SERVER_URL ||
      'http://localhost:3000'
    const serverUrl = rawServerUrl.replace(/\/+$/, '')
    let domain: string | undefined
    try {
      domain = new URL(serverUrl).host
    } catch {
      domain = serverUrl.replace(/^https?:\/\//, '').split('/')[0] || undefined
    }

    let settings: any = await (payload as any)
      .findGlobal({
        slug: 'settings',
        depth: 1,
        overrideAccess: true,
        ...(locale ? { locale } : {}),
      })
      .catch(() => null)

    if (!settings) {
      settings = await (payload as any)
        .findGlobal({
          slug: 'website-settings',
          depth: 1,
          overrideAccess: true,
          ...(locale ? { locale } : {}),
        })
        .catch(() => null)
    }

    if (!settings) return { serverUrl, domain }

    const siteName =
      pickLocalizedString(settings.siteName, locale) ||
      pickLocalizedString(settings.siteTitle, locale) ||
      pickLocalizedString(settings.title, locale) ||
      pickLocalizedString(settings.ogTitle, locale)

    const contactEmail = pickLocalizedString(settings.email, locale)
    let logoUrl: string | undefined

    const resolvedLogo = settings.logo || settings.darkLogo || settings.ogImage
    if (resolvedLogo) {
      if (typeof resolvedLogo === 'object' && typeof resolvedLogo.url === 'string') {
        logoUrl = resolvedLogo.url
      } else if (typeof resolvedLogo === 'string' || typeof resolvedLogo === 'number') {
        const mediaDoc: any = await (payload as any)
          .findByID({ collection: 'page-media', id: resolvedLogo, depth: 0, overrideAccess: true })
          .catch(() =>
            (payload as any)
              .findByID({ collection: 'media', id: resolvedLogo, depth: 0, overrideAccess: true })
              .catch(() => null),
          )
        if (mediaDoc?.url) logoUrl = mediaDoc.url
      }
    }

    if (logoUrl && logoUrl.startsWith('/')) {
      logoUrl = `${serverUrl}${logoUrl}`
    }

    const faviconVersion = settings.faviconUpdatedAt
    const iconUrl = faviconVersion
      ? `${serverUrl}/favicon.ico?v=${faviconVersion}`
      : `${serverUrl}/favicon.ico`

    return {
      siteName,
      brandName: siteName,
      logoUrl,
      iconUrl,
      contactEmail,
      serverUrl,
      domain,
    }
  } catch {
    return {}
  }
}

// Auto-register Asaas defaults on module import
let defaultsRegistered = false
export function ensureAsaasNotificationDefaultsRegistered(): void {
  if (defaultsRegistered) return
  defaultsRegistered = true

  registerAdminNotificationEvents(asaasAdminNotificationsConfig)
  registerNotificationEvents(asaasEventsList)
  registerNotificationTemplates(asaasDefaultNotificationTemplates)
  registerSiteInfoResolver(asaasSiteInfoResolver)

  const layout = getAsaasEmailTemplate()
  if (layout) {
    registerDefaultEmailLayout(layout)
  }
}

ensureAsaasNotificationDefaultsRegistered()
