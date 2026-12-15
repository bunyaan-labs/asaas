import { createBlockLocales } from '@bunyaan/asaas/sdk/schema'

export const platformBookingLocales = createBlockLocales({
  singular: {
    en: 'Platform Booking',
    ar: 'حجز المنصة',
  },
  plural: {
    en: 'Platform Bookings',
    ar: 'حجوزات المنصة',
  },
  defaultServiceLabel: {
    en: 'Preselected Service (Optional)',
    ar: 'الخدمة المحددة مسبقاً (اختياري)',
  },
  defaultServiceDescription: {
    en: 'Optionally lock or preselect a featured service when this block loads.',
    ar: 'يمكنك تحديد خدمة مسبقاً عند تحميل هذا القسم.',
  },
  allowResourceSelectionLabel: {
    en: 'Allow Specialist / Resource Selection',
    ar: 'السماح للعميل باختيار المختص أو المورد',
  },
  allowResourceSelectionDescription: {
    en: 'When unchecked, the specialist selector is hidden and availability automatically picks the best match.',
    ar: 'عند التعطيل، يتم إخفاء قسم اختيار المختص وتعيين المتاح تلقائياً.',
  },
  showSearchFilterLabel: {
    en: 'Show Service Search Filter',
    ar: 'إظهار شريط البحث عن الخدمات',
  },
  checkoutSlugLabel: {
    en: 'Checkout Page Slug',
    ar: 'مسار صفحة الدفع',
  },
  checkoutSlugDescription: {
    en: 'Custom or built-in checkout route slug for paid bookings (defaults to "platform-checkout").',
    ar: 'مسار صفحة الدفع للحجوزات المدفوعة (الافتراضي: "platform-checkout").',
  },
  confirmationSlugLabel: {
    en: 'Confirmation Page Slug (Optional)',
    ar: 'مسار صفحة التأكيد (اختياري)',
  },
  confirmationSlugDescription: {
    en: 'Overrides the Website Settings order confirmation slug for instant/free bookings.',
    ar: 'لتخصيص مسار صفحة تأكيد الحجز الفوري بدلاً من المسار الافتراضي في إعدادات الموقع.',
  },
})
