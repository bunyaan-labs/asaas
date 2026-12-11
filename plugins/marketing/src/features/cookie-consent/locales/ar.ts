/**
 * Arabic locale strings for Cookie Consent feature
 */
export const ar = {
  banner: {
    title: 'نستخدم ملفات تعريف الارتباط',
    description:
      'نستخدم ملفات تعريف الارتباط لتحسين تجربة التصفح الخاصة بك وتحليل حركة المرور على الموقع.',
    acceptAll: 'قبول الكل',
    rejectAll: 'رفض الكل',
    customize: 'تخصيص',
    privacyPolicy: 'سياسة الخصوصية',
  },
  preferences: {
    title: 'تفضيلات ملفات تعريف الارتباط',
    save: 'حفظ التفضيلات',
    cancel: 'إلغاء',
  },
  categories: {
    necessary: {
      label: 'ضرورية',
      description: 'ملفات تعريف الارتباط الأساسية المطلوبة لعمل الموقع بشكل صحيح.',
    },
    analytics: {
      label: 'التحليلات',
      description: 'تساعدنا على فهم كيفية تفاعل الزوار مع موقعنا.',
    },
    marketing: {
      label: 'التسويق',
      description: 'تُستخدم لتقديم إعلانات مخصصة.',
    },
    preferences: {
      label: 'التفضيلات',
      description: 'تذكر تفضيلاتك وإعداداتك.',
    },
  },
} as const

export type CookieConsentLocaleAr = typeof ar
