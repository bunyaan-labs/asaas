export const vouchersLocales = {
  singularVoucher: { en: 'Voucher', ar: 'قسيمة هدية' },
  pluralVouchers: { en: 'Vouchers', ar: 'قسائم الهدايا' },
  groupMarketing: { en: 'Marketing', ar: 'التسويق' },

  // Code field
  labelCode: { en: 'Voucher Code', ar: 'كود القسيمة' },
  descriptionCode: {
    en: 'Unique 8-character code. Click "Generate" for a secure random code, or enter manually.',
    ar: 'كود فريد مكون من 8 أحرف. انقر على "توليد" للحصول على كود عشوائي آمن، أو أدخله يدوياً.',
  },

  // Multi-currency guidance
  currencyGuidanceTitle: {
    en: 'Multi-Currency Voucher Configuration',
    ar: 'إعداد القسيمة متعددة العملات',
  },
  currencyGuidanceMessage: {
    en: `Select the currencies this voucher should support and enter initial values for each.

• After creation, currencies and initial values cannot be changed
• When redeemed, all currency balances are updated proportionally using current exchange rates
• A currency becomes unavailable when its balance reaches zero or negative
• The voucher is fully exhausted only when ALL currencies have zero or negative balance`,
    ar: `اختر العملات التي يجب أن تدعمها هذه القسيمة وأدخل القيم الأولية لكل منها.

• بعد الإنشاء، لا يمكن تغيير العملات أو القيم الأولية
• عند الاستخدام، يتم تحديث أرصدة جميع العملات بشكل متناسب باستخدام أسعار الصرف الحالية
• تصبح العملة غير متاحة عندما يصل رصيدها إلى صفر أو أقل
• تُستنفد القسيمة بالكامل فقط عندما يكون رصيد جميع العملات صفراً أو سالباً`,
  },

  // Currencies array field
  labelCurrencies: { en: 'Supported Currencies', ar: 'العملات المدعومة' },
  descriptionCurrencies: {
    en: 'Configure the currencies and values this voucher supports. Each currency has independent balance tracking.',
    ar: 'قم بتكوين العملات والقيم التي تدعمها هذه القسيمة. كل عملة لها تتبع رصيد مستقل.',
  },

  // Per-currency fields
  labelCurrency: { en: 'Currency', ar: 'العملة' },
  labelCurrencyInitialValue: { en: 'Initial Value', ar: 'القيمة الأولية' },
  descriptionCurrencyInitialValue: {
    en: 'The starting value for this currency. Cannot be changed after creation.',
    ar: 'القيمة البدائية لهذه العملة. لا يمكن تغييرها بعد الإنشاء.',
  },
  labelCurrencyRemainingBalance: { en: 'Remaining Balance', ar: 'الرصيد المتبقي' },
  descriptionCurrencyRemainingBalance: {
    en: 'Current balance. Can become negative due to exchange rate fluctuations.',
    ar: 'الرصيد الحالي. قد يصبح سالباً بسبب تقلبات أسعار الصرف.',
  },

  // Status fields
  labelIsActive: { en: 'Active', ar: 'نشطة' },
  descriptionIsActive: {
    en: 'Inactive vouchers cannot be redeemed regardless of balance or dates.',
    ar: 'القسائم غير النشطة لا يمكن استخدامها بغض النظر عن الرصيد أو التواريخ.',
  },
  labelIsUsed: { en: 'Fully Exhausted', ar: 'مُستنفدة بالكامل' },
  descriptionIsUsed: {
    en: 'Automatically set when all currency balances reach zero or negative.',
    ar: 'يُضبط تلقائياً عندما تصل أرصدة جميع العملات إلى صفر أو أقل.',
  },

  // Date fields
  labelStartsAt: { en: 'Valid From', ar: 'صالحة من' },
  descriptionStartsAt: {
    en: 'Optional. Leave blank to allow immediate use. Before this date, the voucher cannot be redeemed.',
    ar: 'اختياري. اتركه فارغاً للسماح بالاستخدام فوراً. قبل هذا التاريخ لا يمكن استخدام القسيمة.',
  },
  labelExpiresAt: { en: 'Expires On', ar: 'تنتهي في' },
  descriptionExpiresAt: {
    en: 'Optional. Leave blank for no expiration. After this date, the voucher cannot be redeemed.',
    ar: 'اختياري. اتركه فارغاً لعدم تحديد تاريخ انتهاء. بعد هذا التاريخ لا يمكن استخدام القسيمة.',
  },

  // User assignment
  labelUser: { en: 'Assigned To', ar: 'مخصصة لـ' },
  descriptionUser: {
    en: 'When a user is assigned, ONLY they can redeem this voucher (non-transferable). Leave empty to allow anyone with the code to redeem.',
    ar: 'عند تحديد مستخدم، هو فقط من يمكنه استخدام هذه القسيمة (غير قابلة للتحويل). اتركه فارغاً للسماح لأي شخص لديه الكود بالاستخدام.',
  },
  labelRedeemedBy: { en: 'Redeemed By', ar: 'استُخدِمت بواسطة' },
  descriptionRedeemedBy: {
    en: 'The user who actually redeemed this voucher. Automatically set on first redemption.',
    ar: 'المستخدم الذي استخدم هذه القسيمة فعلياً. يُضبط تلقائياً عند أول استخدام.',
  },

  // Redemption history
  labelRedemptionHistory: { en: 'Redemption History', ar: 'سجل الاستخدام' },
  descriptionRedemptionHistory: {
    en: 'Complete history of all partial and full redemptions for this voucher.',
    ar: 'السجل الكامل لجميع الاستخدامات الجزئية والكلية لهذه القسيمة.',
  },
  labelRedemptionAmount: { en: 'Amount', ar: 'المبلغ' },
  labelRedemptionCurrency: { en: 'Currency', ar: 'العملة' },
  labelRedemptionDate: { en: 'Redeemed At', ar: 'تاريخ الاستخدام' },
  labelRedemptionOrderCollection: { en: 'Order Collection', ar: 'مجموعة الطلب' },
  labelRedemptionOrderId: { en: 'Order ID', ar: 'معرّف الطلب' },
  labelRedemptionUser: { en: 'Redeemed By', ar: 'بواسطة' },
  labelBalancesBefore: { en: 'Balances Before', ar: 'الأرصدة قبل' },
  labelBalancesAfter: { en: 'Balances After', ar: 'الأرصدة بعد' },

  // Tabs
  labelTabDetails: { en: 'Details', ar: 'التفاصيل' },
  labelTabRedemptions: { en: 'Redemptions', ar: 'الاستخدامات' },

  // Validation messages
  errorCodeRequired: { en: 'Voucher code is required.', ar: 'كود القسيمة مطلوب.' },
  errorCodeLength: {
    en: 'Voucher code must be exactly 8 characters.',
    ar: 'كود القسيمة يجب أن يكون 8 أحرف بالضبط.',
  },
  errorCodeFormat: {
    en: 'Voucher code can only contain letters A-Z (excluding B, I, L, O) and numbers 2-9.',
    ar: 'كود القسيمة يمكن أن يحتوي فقط على الأحرف A-Z (باستثناء B, I, L, O) والأرقام 2-9.',
  },
  errorCurrenciesRequired: {
    en: 'At least one currency must be configured with an initial value.',
    ar: 'يجب تكوين عملة واحدة على الأقل بقيمة أولية.',
  },
  errorValuePositive: {
    en: 'Initial value must be greater than zero.',
    ar: 'القيمة الأصلية يجب أن تكون أكبر من صفر.',
  },
  errorExpiresBeforeStarts: {
    en: 'Expiration date must be on or after the start date.',
    ar: 'تاريخ الانتهاء يجب أن يكون في أو بعد تاريخ البدء.',
  },
  errorCurrenciesImmutable: {
    en: 'Currencies and initial values cannot be modified after creation.',
    ar: 'لا يمكن تعديل العملات أو القيم الأولية بعد الإنشاء.',
  },
  errorDuplicateCurrency: {
    en: 'Each currency can only be added once.',
    ar: 'لا يمكن إضافة نفس العملة أكثر من مرة.',
  },
}
