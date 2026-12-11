export const couponsLocales = {
  singularCoupon: { en: 'Coupon', ar: 'كوبون خصم' },
  pluralCoupons: { en: 'Coupons', ar: 'كوبونات الخصم' },
  groupMarketing: { en: 'Marketing', ar: 'التسويق' },
  labelCode: { en: 'Coupon Code', ar: 'كود الخصم' },
  descriptionCode: {
    en: 'Unique discount code entered at checkout (automatically trimmed and uppercased).',
    ar: 'كود خصم فريد يُدخل عند إتمام الدفع (يُحول تلقائياً إلى أحرف كبيرة بدون مسافات).',
  },
  labelType: { en: 'Discount Type', ar: 'نوع الخصم' },
  optionPercentage: { en: 'Percentage (%)', ar: 'نسبة مئوية (%)' },
  optionFixed: { en: 'Fixed Amount', ar: 'مبلغ ثابت' },
  labelValue: { en: 'Discount Value', ar: 'قيمة الخصم' },
  descriptionValue: {
    en: 'Percentage (0–100) or fixed discount amount applied in the checkout currency.',
    ar: 'نسبة مئوية (0–100) أو مبلغ خصم ثابت يُطبّق بعملة إتمام الدفع.',
  },
  labelIsActive: { en: 'Active', ar: 'نشط' },
  labelStartsAt: { en: 'Start Date', ar: 'تاريخ البدء' },
  descriptionStartsAt: {
    en: 'Optional. Leave blank to allow immediate use; before this date/time the coupon cannot be redeemed.',
    ar: 'اختياري. اتركه فارغاً للسماح بالاستخدام فوراً؛ وقبل هذا التاريخ والوقت لا يمكن استخدام الكوبون.',
  },
  labelExpiresAt: { en: 'Expiration Date', ar: 'تاريخ الانتهاء' },
  descriptionExpiresAt: {
    en: 'Optional. Leave blank for no expiration.',
    ar: 'اختياري. اتركه فارغاً لعدم تحديد تاريخ انتهاء.',
  },
  labelMaxUses: { en: 'Max Uses', ar: 'الحد الأقصى للاستخدام' },
  descriptionMaxUses: {
    en: 'Optional global usage cap. Leave blank for unlimited uses.',
    ar: 'اختياري. الحد الأقصى الإجمالي للاستخدام؛ اتركه فارغاً للاستخدام غير المحدود.',
  },
  labelMinOrderAmount: { en: 'Minimum Order Amount', ar: 'الحد الأدنى لقيمة الطلب' },
  descriptionMinOrderAmount: {
    en: 'Optional minimum checkout subtotal required to apply this coupon.',
    ar: 'اختياري. الحد الأدنى للمجموع الفرعي للطلب لتطبيق الكوبون.',
  },
  labelUsedCount: { en: 'Times Used', ar: 'عدد مرات الاستخدام' },
  // Relationship fields (for extended implementations)
  labelUsedBy: { en: 'Used By', ar: 'استُخدم من قِبل' },
  descriptionUsedBy: {
    en: 'Users who have used this coupon.',
    ar: 'المستخدمون الذين استخدموا هذا الكوبون.',
  },
}
