import { createBlockLocales } from '@bunyaan/asaas/sdk/schema'

export const platformCheckoutLocales = createBlockLocales({
  singular: {
    en: 'Platform Checkout',
    ar: 'دفع المنصة',
  },
  plural: {
    en: 'Platform Checkouts',
    ar: 'صفحات دفع المنصة',
  },
  returnBookingSlugLabel: {
    en: 'Return Booking Page Slug',
    ar: 'مسار العودة للحجز',
  },
  returnBookingSlugDescription: {
    en: 'Where users are sent when cancelling a pending booking checkout (defaults to "platform-booking").',
    ar: 'المسار الذي يعود إليه العميل عند إلغاء الحجز من صفحة الدفع (الافتراضي: "platform-booking").',
  },
  confirmationSlugLabel: {
    en: 'Confirmation Page Slug (Optional)',
    ar: 'مسار صفحة التأكيد (اختياري)',
  },
  showPromoCodeLabel: {
    en: 'Show Promo Code & Gift Voucher Box',
    ar: 'إظهار حقل كود الخصم وبطاقة الإهداء',
  },
  showTrustStripLabel: {
    en: 'Show Security & Guarantee Strip',
    ar: 'إظهار شريط الضمان والحماية',
  },
})
