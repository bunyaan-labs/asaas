export const transactionsLocales = {
  labelStripePaymentIntentId: { en: 'Stripe Payment Intent ID', ar: 'معرّف نية الدفع' },
  labelPaypalOrderId: { en: 'PayPal Order ID', ar: 'معرف طلب بايبال' },
  labelMolliePaymentId: { en: 'Mollie Payment ID', ar: 'معرف دفع Mollie' },
  labelMollieRefundId: { en: 'Mollie Refund ID', ar: 'معرف استرجاع Mollie' },
  labelMetadata: { en: 'Metadata', ar: 'بيانات إضافية' },
  labelUser: { en: 'User', ar: 'المستخدم' },
  descriptionTheUserWhoMadeTh: {
    en: 'The user who made this transaction.',
    ar: 'المستخدم الذي قام بهذه الحركة المالية.',
  },
  labelType: { en: 'Type', ar: 'النوع' },
  descriptionCharge__MoneyIn: {
    en: 'charge = money in | refund = money back | withdrawal = cash out',
    ar: 'charge = دخول أموال | refund = إرجاع | withdrawal = سحب',
  },
  labelAmount: { en: 'Amount', ar: 'المبلغ' },
  descriptionPositiveForIncome: {
    en: 'Positive for income (charge), negative for outgoing (refund/withdrawal). In base currency unit (e.g. 50.00).',
    ar: 'موجب للدخل (charge)، سالب للخروج (refund/withdrawal). بالوحدة الأساسية للعملة (مثال: 50.00).',
  },
  labelStatus: { en: 'Status', ar: 'الحالة' },
  labelPaymentGateway: { en: 'Payment Gateway', ar: 'بوابة الدفع' },
  labelPaymentMethod: { en: 'Payment Method', ar: 'طريقة الدفع' },
  descriptionTheSpecificMethod: {
    en: 'The specific method used (card, Apple Pay, bank, etc.).',
    ar: 'الطريقة المحددة (بطاقة، Apple Pay، بنك، إلخ).',
  },
  labelReference: { en: 'Reference', ar: 'الرقم المرجعي' },
  descriptionHumanReadableRefer: {
    en: 'Human-readable reference (e.g. LTX-2024-00001).',
    ar: 'رقم مرجعي مقروء (مثل LTX-2024-00001).',
  },
  labelProcessedAt: { en: 'Processed At', ar: 'وقت المعالجة' },
  descriptionWhenTheTransaction: {
    en: 'When the transaction was actually completed (may differ from createdAt).',
    ar: 'وقت اكتمال العملية فعلياً (قد يختلف عن وقت الإنشاء).',
  },
  labelAcceptTerms: { en: 'Accept Terms and Conditions', ar: 'الموافقة على الشروط والأحكام' },
  singularTransaction: { en: 'Transaction', ar: 'حركة مالية' },
  pluralTransactions: { en: 'Transactions', ar: 'الحركات المالية' },
  groupPayments: { en: 'Payments', ar: 'المدفوعات' },
  descriptionFinancialLedger_Re: {
    en: 'Financial ledger. Records can only be updated by admins to confirm pending offline transactions.',
    ar: 'السجل المالي. يمكن للمسؤولين فقط تحديث السجلات لتأكيد الحركات المالية المعلقة عبر الإنترنت.',
  },
}
