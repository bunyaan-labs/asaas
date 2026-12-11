/**
 * Tax Settings Localization
 *
 * All translatable strings for the Tax Settings global.
 * Supports English and Arabic.
 */

export const taxSettingsLocales = {
  // ─── Global Labels ────────────────────────────────────────────────────────
  globalLabel: { en: 'Tax Settings', ar: 'إعدادات الضرائب' },
  globalDescription: {
    en: 'Configure tax settings for your store. Create multiple taxes with different rates and rules.',
    ar: 'تكوين إعدادات الضرائب لمتجرك. إنشاء ضرائب متعددة بمعدلات وقواعد مختلفة.',
  },

  // ─── Section Headers ──────────────────────────────────────────────────────
  sectionMasterControls: { en: 'Tax Controls', ar: 'تحكم الضرائب' },
  sectionTaxes: { en: 'Taxes', ar: 'الضرائب' },
  sectionApplyTo: { en: 'Apply To', ar: 'تطبيق على' },
  sectionRegionalRates: { en: 'Regional Rates', ar: 'معدلات إقليمية' },
  sectionTaxClasses: { en: 'Tax Classes', ar: 'فئات الضريبة' },
  sectionTaxExemptions: { en: 'Tax Exemptions', ar: 'الإعفاءات الضريبية' },
  sectionTaxIdentification: { en: 'Business Tax Identification', ar: 'تعريف الضريبة التجارية' },
  sectionDisplayOptions: { en: 'Display & Rounding', ar: 'العرض والتقريب' },

  // ─── Master Controls ──────────────────────────────────────────────────────
  labelTaxEnabled: { en: 'Enable Tax', ar: 'تفعيل الضريبة' },
  descriptionTaxEnabled: {
    en: 'Master switch to enable or disable all tax features',
    ar: 'مفتاح رئيسي لتفعيل أو تعطيل جميع ميزات الضريبة',
  },

  // ─── Taxes Array ──────────────────────────────────────────────────────────
  labelTaxes: { en: 'Taxes', ar: 'الضرائب' },
  descriptionTaxes: {
    en: 'Create multiple tax configurations (e.g., VAT, GST, Sales Tax)',
    ar: 'إنشاء تكوينات ضريبية متعددة (مثل: ضريبة القيمة المضافة، ضريبة المبيعات)',
  },

  // ─── Individual Tax Fields ────────────────────────────────────────────────
  labelTaxName: { en: 'Tax Name', ar: 'اسم الضريبة' },
  labelTaxSlug: { en: 'Slug', ar: 'المعرف' },
  labelTaxItemEnabled: { en: 'Enabled', ar: 'مفعّل' },
  labelTaxCalculationMode: { en: 'Calculation Mode', ar: 'طريقة الحساب' },
  descriptionTaxCalculationMode: {
    en: 'How prices are displayed and calculated for this tax',
    ar: 'كيفية عرض الأسعار وحسابها لهذه الضريبة',
  },
  optionInclusive: { en: 'Prices include tax', ar: 'الأسعار شاملة الضريبة' },
  optionExclusive: {
    en: 'Prices exclude tax (added at checkout)',
    ar: 'الأسعار لا تشمل الضريبة (تُضاف عند الدفع)',
  },
  labelTaxRate: { en: 'Default Rate (%)', ar: 'المعدل الافتراضي (%)' },
  descriptionTaxRate: {
    en: 'Default tax rate percentage when no regional rate matches',
    ar: 'نسبة معدل الضريبة الافتراضي عندما لا يتطابق معدل إقليمي',
  },

  // ─── Apply To Section ─────────────────────────────────────────────────────
  labelApplyToPhysicalProducts: { en: 'Physical Products', ar: 'المنتجات المادية' },
  labelApplyToDigitalProducts: { en: 'Digital Products', ar: 'المنتجات الرقمية' },
  labelApplyToServices: { en: 'Services', ar: 'الخدمات' },
  labelApplyToShipping: { en: 'Shipping', ar: 'الشحن' },

  labelShippingTaxBehavior: { en: 'Shipping Tax Behavior', ar: 'سلوك ضريبة الشحن' },
  descriptionShippingTaxBehavior: {
    en: 'How to determine the tax rate for shipping',
    ar: 'كيفية تحديد معدل الضريبة للشحن',
  },
  optionShippingUseTaxRate: { en: "Use this tax's rate", ar: 'استخدام معدل هذه الضريبة' },
  optionShippingHighest: {
    en: 'Use highest product tax rate in cart',
    ar: 'استخدام أعلى معدل ضريبة للمنتج في السلة',
  },
  optionShippingCustom: { en: 'Custom rate', ar: 'معدل مخصص' },
  labelCustomShippingRate: { en: 'Custom Shipping Rate (%)', ar: 'معدل شحن مخصص (%)' },
  descriptionCustomShippingRate: {
    en: 'Custom tax rate applied to shipping costs',
    ar: 'معدل الضريبة المخصص المطبق على تكاليف الشحن',
  },

  // ─── Regional Rates Section ───────────────────────────────────────────────
  labelEnableRegionalRates: { en: 'Enable Regional Rates', ar: 'تفعيل المعدلات الإقليمية' },
  descriptionEnableRegionalRates: {
    en: 'Configure different tax rates based on customer location',
    ar: 'تكوين معدلات ضريبية مختلفة بناءً على موقع العميل',
  },
  labelRegionalRates: { en: 'Regional Rates', ar: 'المعدلات الإقليمية' },
  descriptionRegionalRates: {
    en: 'Configure tax rates for different regions. Higher priority rates are matched first.',
    ar: 'تكوين معدلات الضريبة لمناطق مختلفة. المعدلات ذات الأولوية الأعلى تُطابق أولاً.',
  },
  labelRegionalRateName: { en: 'Name', ar: 'الاسم' },
  labelRegionalRateRate: { en: 'Rate (%)', ar: 'المعدل (%)' },
  labelRegionalRatePriority: { en: 'Priority', ar: 'الأولوية' },
  descriptionRegionalRatePriority: {
    en: 'Higher values matched first',
    ar: 'القيم الأعلى تُطابق أولاً',
  },
  labelRegionalRateIsDefault: { en: 'Default', ar: 'افتراضي' },
  labelRegionalRateCountry: { en: 'Country', ar: 'البلد' },
  descriptionRegionalRateCountry: {
    en: 'ISO country code (e.g., GB, US)',
    ar: 'رمز البلد ISO (مثل: GB، US)',
  },
  labelRegionalRateRegion: { en: 'Region/State', ar: 'المنطقة/الولاية' },
  descriptionRegionalRateRegion: {
    en: 'State or region code (e.g., CA, TX)',
    ar: 'رمز الولاية أو المنطقة (مثل: CA، TX)',
  },
  labelRegionalRatePostalCode: { en: 'Postal Code Pattern', ar: 'نمط الرمز البريدي' },
  descriptionRegionalRatePostalCode: {
    en: 'Regex pattern for matching postal codes',
    ar: 'نمط regex لمطابقة الرموز البريدية',
  },
  labelRegionalRateCompound: { en: 'Compound', ar: 'مركب' },
  descriptionRegionalRateCompound: {
    en: 'Applied after other taxes',
    ar: 'يُطبق بعد الضرائب الأخرى',
  },

  // ─── Tax Classes Section ──────────────────────────────────────────────────
  labelEnableTaxClasses: { en: 'Enable Tax Classes', ar: 'تفعيل فئات الضريبة' },
  descriptionEnableTaxClasses: {
    en: 'Categorize products with different tax rates within this tax',
    ar: 'تصنيف المنتجات بمعدلات ضريبية مختلفة ضمن هذه الضريبة',
  },
  labelTaxClasses: { en: 'Tax Classes', ar: 'فئات الضريبة' },
  descriptionTaxClasses: {
    en: 'Define tax classes for products (e.g., Standard, Reduced, Zero)',
    ar: 'تحديد فئات الضريبة للمنتجات (مثل: قياسي، مخفض، صفر)',
  },
  labelTaxClassSlug: { en: 'Slug', ar: 'المعرف' },
  labelTaxClassName: { en: 'Name', ar: 'الاسم' },
  labelTaxClassRate: { en: 'Rate (%)', ar: 'المعدل (%)' },
  labelTaxClassIsDefault: { en: 'Default', ar: 'افتراضي' },
  labelTaxClassDescription: { en: 'Description', ar: 'الوصف' },

  // ─── Tax Exemptions Section ───────────────────────────────────────────────
  labelEnableExemptions: { en: 'Enable Exemptions', ar: 'تفعيل الإعفاءات' },
  descriptionEnableExemptions: {
    en: 'Allow certain users or roles to be exempt from this tax',
    ar: 'السماح لمستخدمين أو أدوار معينة بالإعفاء من هذه الضريبة',
  },
  labelExemptionRoles: { en: 'Exempt Roles', ar: 'الأدوار المعفاة' },
  descriptionExemptionRoles: {
    en: 'User roles that are exempt from this tax',
    ar: 'أدوار المستخدمين المعفاة من هذه الضريبة',
  },

  // ─── Tax Identification ───────────────────────────────────────────────────
  labelTaxIdLabel: { en: 'Tax ID Label', ar: 'تسمية الرقم الضريبي' },
  descriptionTaxIdLabel: {
    en: 'Label for your tax identification number (e.g., VAT Number, GST Number, Tax ID)',
    ar: 'تسمية رقم التعريف الضريبي (مثل: رقم ضريبة القيمة المضافة، الرقم الضريبي)',
  },
  labelBusinessTaxId: { en: 'Business Tax ID', ar: 'الرقم الضريبي للنشاط' },
  descriptionBusinessTaxId: {
    en: 'Your business tax identification number',
    ar: 'رقم التعريف الضريبي لنشاطك التجاري',
  },
  labelDisplayTaxIdOnInvoices: {
    en: 'Display Tax ID on Invoices',
    ar: 'عرض الرقم الضريبي على الفواتير',
  },
  descriptionDisplayTaxIdOnInvoices: {
    en: 'Show your tax ID on customer invoices and receipts',
    ar: 'عرض الرقم الضريبي على فواتير وإيصالات العملاء',
  },

  // ─── Display Options ──────────────────────────────────────────────────────
  labelShowTaxBreakdown: { en: 'Show Tax Breakdown', ar: 'عرض تفاصيل الضريبة' },
  descriptionShowTaxBreakdown: {
    en: 'Display individual tax lines in cart and checkout',
    ar: 'عرض بنود الضريبة الفردية في السلة وعند الدفع',
  },
  labelRoundPerLine: { en: 'Round Tax Per Line Item', ar: 'تقريب الضريبة لكل بند' },
  descriptionRoundPerLine: {
    en: 'Calculate and round tax for each line item (HMRC compliant)',
    ar: 'حساب وتقريب الضريبة لكل بند (متوافق مع HMRC)',
  },
  labelTaxRoundingMode: { en: 'Rounding Mode', ar: 'طريقة التقريب' },
  descriptionTaxRoundingMode: {
    en: 'How to round tax amounts',
    ar: 'كيفية تقريب مبالغ الضريبة',
  },
  optionRoundingHalfUp: { en: 'Half-up (standard)', ar: 'نصف للأعلى (قياسي)' },
  optionRoundingHalfEven: {
    en: "Half-even (banker's rounding)",
    ar: 'نصف متساوي (تقريب المصرفيين)',
  },
  optionRoundingUp: { en: 'Always round up', ar: 'دائماً للأعلى' },
  optionRoundingDown: { en: 'Always round down', ar: 'دائماً للأسفل' },
  labelTaxRoundingPrecision: { en: 'Decimal Precision', ar: 'دقة الكسور العشرية' },
  descriptionTaxRoundingPrecision: {
    en: 'Number of decimal places for tax amounts (usually 2)',
    ar: 'عدد الخانات العشرية لمبالغ الضريبة (عادةً 2)',
  },
}
