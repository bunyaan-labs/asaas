// NOTE: URL paths here are canonical defaults matching the settings global defaults.
// They cannot be resolved dynamically at module initialization time.
// For runtime URL resolution, use getPageUrl() from core/services/pageUrls.service.
import {
  registerNotificationContent,
  type EmailContentItem,
  type EmailContentMap,
} from '@bunyaan/payload-realtime'
import { getServerSideURL } from '../../core/utils/getURL'

export type { EmailContentItem, EmailContentMap }

export const defaultEmailTranslations = {
  en: {
    'ACCOUNT-DELETION': {
      title: 'Account Deletion',
      content: 'Your account has been successfully deleted.',
      cta: { url: '/', buttonLabel: 'Visit Website' },
    },
    USER_CREATED: {
      title: 'Account Created Successfully',
      content: 'Your account has been created by an administrator. You can now log in.',
      cta: { url: '/login?registered=true', buttonLabel: 'Log In to Your Account' },
    },
    'FORGOT-PASSWORD': {
      title: 'Forgot Your Password?',
      content: 'Let us help you regain access to your account.',
      cta: { url: '/password-reset', buttonLabel: 'Reset Password' },
    },
    'PASSWORD-RESET-SUCCESS': {
      title: 'Password Changed',
      content: 'Your password has been changed successfully.',
      cta: { url: '/login?reset=success', buttonLabel: 'Log In to Your Account' },
    },
    CONTACT_SUBMITTED: {
      title: 'New Message Submitted from the Website',
      content: 'A new message has been submitted from the website.',
      cta: { url: '/contact?status=received', buttonLabel: 'Visit Contact Page' },
    },
    WELCOME_USER: {
      title: 'Welcome to our Platform',
      content: 'We are happy to have you join us! Your account has been created successfully.',
      cta: { url: '/my-account?welcome=true', buttonLabel: 'Go to Your Account' },
    },
    ADMIN_CONTACT: {
      title: 'Reply to Your Inquiry',
      content: 'A reply to your inquiry has been sent.',
      cta: { url: '/contact?inquiry=replied', buttonLabel: 'View Contact Page' },
    },
    NEWSLETTER_SIGNUP: {
      title: 'New Newsletter Signup',
      content: 'A new user has signed up for the newsletter.',
      cta: { url: '/admin/collections/subscribers', buttonLabel: 'View Subscribers' },
    },
    PAGE_PUBLISHED: {
      title: 'Page Published',
      content: 'A page has been published.',
      cta: { url: '/admin/collections/pages', buttonLabel: 'View Pages' },
    },
    PAGE_UNPUBLISHED: {
      title: 'Page Unpublished',
      content: 'A page has been unpublished.',
      cta: { url: '/admin/collections/pages', buttonLabel: 'View Pages' },
    },
    POST_PUBLISHED: {
      title: 'Post Published',
      content: 'A post has been published.',
      cta: { url: '/admin/collections/posts', buttonLabel: 'View Posts' },
    },
    POST_UNPUBLISHED: {
      title: 'Post Unpublished',
      content: 'A post has been unpublished.',
      cta: { url: '/admin/collections/posts', buttonLabel: 'View Posts' },
    },
    USER_APPROVED: {
      title: 'User Approved',
      content: 'A user account has been approved.',
      cta: { url: '/admin/collections/users', buttonLabel: 'View Users' },
    },
    USER_DISAPPROVED: {
      title: 'User Disapproved',
      content: 'A user account has been disapproved/rejected.',
      cta: { url: '/admin/collections/users', buttonLabel: 'View Users' },
    },
    USER_DELETED: {
      title: 'User Deleted',
      content: 'A user has deleted their account.',
      cta: { url: '/admin/collections/users', buttonLabel: 'View Users' },
    },
    TRANSACTION_COMPLETED: {
      title: 'Transaction Completed',
      content: 'A transaction has been successfully completed.',
      cta: { url: '/admin/collections/transactions', buttonLabel: 'View Transactions' },
    },
    TRANSACTION_FAILED: {
      title: 'Transaction Failed',
      content: 'A transaction has failed.',
      cta: { url: '/admin/collections/transactions', buttonLabel: 'View Transactions' },
    },
    ORDER_PLACED: {
      title: 'New Order Placed',
      content: 'A new customer order has been placed.',
      cta: { url: '/admin/collections/orders', buttonLabel: 'View Orders' },
    },
    BOOKING_CREATED: {
      title: 'New Appointment Scheduled',
      content: 'A new reservation has been booked.',
      cta: { url: '/admin/collections/reservations', buttonLabel: 'View Reservations' },
    },
    REFUND_RAISED: {
      title: 'Refund Request Received',
      content: 'A customer has requested a return and refund.',
      cta: { url: '/admin/collections/refunds', buttonLabel: 'View Refunds' },
    },
    REFUND_PROCESSED: {
      title: 'Refund Processed',
      content: 'A refund has been successfully processed.',
      cta: { url: '/admin/collections/refunds', buttonLabel: 'View Refunds' },
    },
    SUBSCRIPTION_CREATED: {
      title: 'Subscription Created',
      content: 'A new subscription has been created and is active.',
      cta: { url: '/admin/collections/subscriptions', buttonLabel: 'View Subscriptions' },
    },
    SUBSCRIPTION_CANCELLED: {
      title: 'Subscription Cancelled',
      content: 'A subscription has been cancelled.',
      cta: { url: '/admin/collections/subscriptions', buttonLabel: 'View Subscriptions' },
    },
  },
  ar: {
    'ACCOUNT-DELETION': {
      title: 'حذف الحساب',
      content: 'تم حذف حسابك بنجاح.',
      cta: { url: '/', buttonLabel: 'زيارة الموقع' },
    },
    USER_CREATED: {
      title: 'تم إنشاء الحساب بنجاح',
      content: 'تم إنشاء حسابك من قِبل مسؤول. يمكنك الآن تسجيل الدخول.',
      cta: { url: '/login?registered=true', buttonLabel: 'تسجيل الدخول إلى حسابك' },
    },
    'FORGOT-PASSWORD': {
      title: 'هل نسيت كلمة المرور؟',
      content: 'دعنا نساعدك في استعادة الوصول إلى حسابك.',
      cta: { url: '/password-reset', buttonLabel: 'إعادة تعيين كلمة المرور' },
    },
    'PASSWORD-RESET-SUCCESS': {
      title: 'تم تغيير كلمة المرور',
      content: 'تم تغيير كلمة المرور الخاصة بك بنجاح.',
      cta: { url: '/login?reset=success', buttonLabel: 'تسجيل الدخول إلى حسابك' },
    },
    CONTACT_SUBMITTED: {
      title: 'تم إرسال رسالة جديدة من الموقع',
      content: 'تم إرسال رسالة جديدة من الموقع.',
      cta: { url: '/contact?status=received', buttonLabel: 'زيارة صفحة التواصل' },
    },
    WELCOME_USER: {
      title: 'مرحباً بك',
      content: 'نحن سعداء بانضمامك إلينا! تم إنشاء حسابك بنجاح.',
      cta: { url: '/my-account?welcome=true', buttonLabel: 'الذهاب إلى حسابك' },
    },
    ADMIN_CONTACT: {
      title: 'رد على استفسارك',
      content: 'تم إرسال رد على استفسارك.',
      cta: { url: '/contact?inquiry=replied', buttonLabel: 'زيارة صفحة التواصل' },
    },
    NEWSLETTER_SIGNUP: {
      title: 'اشتراك جديد في النشرة البريدية',
      content: 'قام مستخدم جديد بالاشتراك في النشرة البريدية.',
      cta: { url: '/admin/collections/subscribers', buttonLabel: 'عرض المشتركين' },
    },
    PAGE_PUBLISHED: {
      title: 'تم نشر صفحة',
      content: 'تم نشر صفحة جديدة بنجاح.',
      cta: { url: '/admin/collections/pages', buttonLabel: 'عرض الصفحات' },
    },
    PAGE_UNPUBLISHED: {
      title: 'تم إلغاء نشر صفحة',
      content: 'تم إلغاء نشر صفحة بنجاح.',
      cta: { url: '/admin/collections/pages', buttonLabel: 'عرض الصفحات' },
    },
    POST_PUBLISHED: {
      title: 'تم نشر مقال',
      content: 'تم نشر مقال جديد بنجاح.',
      cta: { url: '/admin/collections/posts', buttonLabel: 'عرض المقالات' },
    },
    POST_UNPUBLISHED: {
      title: 'تم إلغاء نشر مقال',
      content: 'تم إلغاء نشر مقال بنجاح.',
      cta: { url: '/admin/collections/posts', buttonLabel: 'عرض المقالات' },
    },
    USER_APPROVED: {
      title: 'تمت الموافقة على المستخدم',
      content: 'تمت الموافقة على حساب مستخدم بنجاح.',
      cta: { url: '/admin/collections/users', buttonLabel: 'عرض المستخدمين' },
    },
    USER_DISAPPROVED: {
      title: 'تم رفض المستخدم',
      content: 'تم رفض حساب مستخدم.',
      cta: { url: '/admin/collections/users', buttonLabel: 'عرض المستخدمين' },
    },
    USER_DELETED: {
      title: 'تم حذف مستخدم',
      content: 'قام مستخدم بحذف حسابه.',
      cta: { url: '/admin/collections/users', buttonLabel: 'عرض المستخدمين' },
    },
    TRANSACTION_COMPLETED: {
      title: 'تم إكمال المعاملة',
      content: 'تم إكمال معاملة دفع بنجاح.',
      cta: { url: '/admin/collections/transactions', buttonLabel: 'عرض المعاملات' },
    },
    TRANSACTION_FAILED: {
      title: 'فشلت المعاملة',
      content: 'فشلت معاملة دفع.',
      cta: { url: '/admin/collections/transactions', buttonLabel: 'عرض المعاملات' },
    },
    ORDER_PLACED: {
      title: 'تم تقديم طلب جديد',
      content: 'تم تقديم طلب جديد من قبل أحد العملاء.',
      cta: { url: '/admin/collections/orders', buttonLabel: 'عرض الطلبات' },
    },
    BOOKING_CREATED: {
      title: 'تم حجز موعد جديد',
      content: 'تم حجز موعد جديد بنجاح.',
      cta: { url: '/admin/collections/reservations', buttonLabel: 'عرض الحجوزات' },
    },
    REFUND_RAISED: {
      title: 'طلب استرداد جديد',
      content: 'قام عميل بتقديم طلب استرجاع واسترداد أموال.',
      cta: { url: '/admin/collections/refunds', buttonLabel: 'عرض طلبات الاسترداد' },
    },
    REFUND_PROCESSED: {
      title: 'تم معالجة الاسترداد',
      content: 'تم معالجة عملية استرداد أموال بنجاح.',
      cta: { url: '/admin/collections/refunds', buttonLabel: 'عرض عمليات الاسترداد' },
    },
    SUBSCRIPTION_CREATED: {
      title: 'تم إنشاء اشتراك جديد',
      content: 'تم إنشاء اشتراك جديد وأصبح نشطاً.',
      cta: { url: '/admin/collections/subscriptions', buttonLabel: 'عرض الاشتراكات' },
    },
    SUBSCRIPTION_CANCELLED: {
      title: 'تم إلغاء الاشتراك',
      content: 'تم إلغاء اشتراك.',
      cta: { url: '/admin/collections/subscriptions', buttonLabel: 'عرض الاشتراكات' },
    },
  },
}

// Auto-register Asaas domain translations & rich multi-channel templates
import '../templates/defaultTemplates'
registerNotificationContent(defaultEmailTranslations)

export const getEmailContent = (locale: string = 'en', baseUrl?: string): EmailContentMap => {
  const normLocale = locale.startsWith('ar') ? 'ar' : 'en'
  const dict = defaultEmailTranslations[normLocale] || defaultEmailTranslations.en
  const resolvedBaseUrl = (baseUrl || getServerSideURL()).replace(/\/+$/, '')

  const mapped: EmailContentMap = {}
  for (const [key, val] of Object.entries(dict)) {
    mapped[key] = {
      title: val.title,
      content: val.content,
      cta: {
        url: val.cta.url.startsWith('/') ? `${resolvedBaseUrl}${val.cta.url}` : val.cta.url,
        buttonLabel: val.cta.buttonLabel,
      },
    }
  }

  return mapped
}
