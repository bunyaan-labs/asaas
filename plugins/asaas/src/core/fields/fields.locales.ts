import { asaasEcommerceCurrencies } from '../static/currencies'

export const buttonfieldLocales: Record<string, any> = {
  labelVariant: { en: 'Variant', ar: 'نوع الزر' },
  variant: { en: 'Variant', ar: 'نوع الزر' },
  labelPrimary: { en: 'Primary', ar: 'رئيسي' },
  primary: { en: 'Primary', ar: 'رئيسي' },
  labelSecondary: { en: 'Secondary', ar: 'ثانوي' },
  secondary: { en: 'Secondary', ar: 'ثانوي' },
  labelOutline: { en: 'Outline', ar: 'إطار' },
  outline: { en: 'Outline', ar: 'إطار' },
  labelLink: { en: 'Link', ar: 'رابط' },
  link: { en: 'Link', ar: 'رابط' },
  labelGhost: { en: 'Ghost', ar: 'شفاف' },
  ghost: { en: 'Ghost', ar: 'شفاف' },
  labelSize: { en: 'Size', ar: 'حجم الزر' },
  size: { en: 'Size', ar: 'حجم الزر' },
  labelDefault: { en: 'Medium / Default', ar: 'متوسط / افتراضي' },
  default: { en: 'Medium / Default', ar: 'متوسط / افتراضي' },
  labelSmall: { en: 'Small', ar: 'صغير' },
  small: { en: 'Small', ar: 'صغير' },
  labelLarge: { en: 'Large', ar: 'كبير' },
  large: { en: 'Large', ar: 'كبير' },
  labelIcon: { en: 'Icon Only', ar: 'أيقونة فقط' },
  icon: { en: 'Icon Only', ar: 'أيقونة فقط' },
  labelCustom: { en: 'Custom', ar: 'مخصص' },
  labelCustomColors: { en: 'Custom Colors', ar: 'ألوان مخصصة' },
  customStylesAndIcon: { en: 'Custom Colors & Icon', ar: 'الألوان المخصصة والأيقونة' },
  labelBackground: {
    en: 'Background Color',
    ar: 'لون الخلفية',
  },
  backgroundColor: {
    en: 'Background Color',
    ar: 'لون الخلفية',
  },
  labelForeground: {
    en: 'Text Color',
    ar: 'لون النص',
  },
  textColor: {
    en: 'Text Color',
    ar: 'لون النص',
  },
  labelBorder: {
    en: 'Border Color',
    ar: 'لون الحدود',
  },
  labelIconPosition: {
    en: 'Icon Position',
    ar: 'موضع الأيقونة',
  },
  iconPosition: {
    en: 'Icon Position',
    ar: 'موضع الأيقونة',
  },
  labelLink1: { en: 'Link Settings', ar: 'إعدادات الرابط' },
  labelTriggerActivity: { en: 'Trigger Gamification Activity', ar: 'تشغيل نشاط الألعاب' },
  descriptionSelectAGamificatio: {
    en: 'Select a gamification activity to trigger when this button is clicked.',
    ar: 'اختر نشاط ألعاب لتشغيله عند النقر على هذا الزر.',
  },
  labelButton: { en: 'Button', ar: 'زر' },
  left: { en: 'Left', ar: 'يسار' },
  right: { en: 'Right', ar: 'يمين' },
}

export const buttonFieldLocales = buttonfieldLocales

export const currencyfieldLocales: Record<string, any> = {
  ...asaasEcommerceCurrencies.reduce<Record<string, { en: string; ar: string }>>((acc, c) => {
    const key = `label${c.code.charAt(0).toUpperCase()}${c.code.slice(1).toLowerCase()}`
    acc[key] = {
      en: `${c.code} (${c.symbol}) — ${c.label}`,
      ar: `${c.code} (${c.symbol}) — ${c.labelAr}`,
    }
    return acc
  }, {}),
  labelCurrency: { en: 'Currency', ar: 'العملة' },
  currency: { en: 'Currency', ar: 'العملة' },
}

export const currencyFieldLocales = currencyfieldLocales

export const editableImagefieldLocales: Record<string, any> = {
  labelImage: { en: 'Image / Video', ar: 'صورة / فيديو' },
  labelFit: { en: 'Image Fit', ar: 'ملائمة الصورة' },
  labelImageGroup: { en: 'Image', ar: 'الصورة' },
}

export const editableImageFieldLocales = editableImagefieldLocales

export const iconfieldLocales: Record<string, any> = {
  labelIcon: { en: 'Icon', ar: 'أيقونة' },
  labelType: { en: 'Icon Type', ar: 'نوع الأيقونة' },
  labelNone: { en: 'None', ar: 'بدون أيقونة' },
  labelMedia: { en: 'Upload Image/SVG', ar: 'رفع صورة / SVG' },
  labelName: { en: 'Icon Name', ar: 'اسم أيقونة ' },
  labelMedia1: { en: 'Uploaded Icon', ar: 'الأيقونة المرفوعة' },
  labelName1: { en: 'Icon Name', ar: 'اسم الأيقونة ' },
  descriptionIconName: {
    en: 'Enter a Lucide React icon name (from lucide.dev/icons), e.g. ArrowRight, Sparkles, ExternalLink, Download, Rocket, Check, Star, Zap (PascalCase or kebab-case like arrow-right).',
    ar: 'أدخل اسم أيقونة من مكتبة Lucide React (lucide.dev/icons)، مثل: ArrowRight أو Sparkles أو ExternalLink أو Download أو Rocket أو Check أو Star أو Zap (بصيغة PascalCase أو kebab-case مثل arrow-right).',
  },
  descriptionIconNameFromReact: {
    en: 'Enter a Lucide React icon name (from lucide.dev/icons), e.g. ArrowRight, Sparkles, ExternalLink, Download, Rocket, Check, Star, Zap (PascalCase or kebab-case like arrow-right).',
    ar: 'أدخل اسم أيقونة من مكتبة Lucide React (lucide.dev/icons)، مثل: ArrowRight أو Sparkles أو ExternalLink أو Download أو Rocket أو Check أو Star أو Zap (بصيغة PascalCase أو kebab-case مثل arrow-right).',
  },
  placeholderIconName: {
    en: 'e.g. ArrowRight, Sparkles, Rocket',
    ar: 'مثال: ArrowRight, Sparkles, Rocket',
  },
  labelColor: {
    en: 'Icon Color',
    ar: 'لون الأيقونة',
  },
  icon: { en: 'Icon', ar: 'أيقونة' },
  name: { en: 'Icon Name', ar: 'اسم الأيقونة' },
  pasteFromClipboard: {
    en: 'Paste icon name from clipboard',
    ar: 'لصق اسم الأيقونة من الحافظة',
  },
  pasted: {
    en: 'Icon name pasted',
    ar: 'تم لصق اسم الأيقونة',
  },
  clipboardEmpty: {
    en: 'Clipboard is empty',
    ar: 'الحافظة فارغة',
  },
  clipboardUnavailable: {
    en: 'Clipboard access unavailable — press Ctrl+V to paste',
    ar: 'تعذر الوصول إلى الحافظة — اضغط Ctrl+V للصق',
  },
}

export const iconFieldLocales = iconfieldLocales

export const pasteTextFieldLocales = {
  placeholderText: {
    en: 'Enter or paste value...',
    ar: 'أدخل أو الصق القيمة...',
  },
  pasteFromClipboard: {
    en: 'Paste from clipboard',
    ar: 'لصق من الحافظة',
  },
  pasted: {
    en: 'Pasted from clipboard',
    ar: 'تم اللصق من الحافظة',
  },
  clipboardEmpty: {
    en: 'Clipboard is empty',
    ar: 'الحافظة فارغة',
  },
  clipboardUnavailable: {
    en: 'Clipboard access unavailable — press Ctrl+V to paste',
    ar: 'تعذر الوصول إلى الحافظة — اضغط Ctrl+V للصق',
  },
}

export const linkfieldLocales: Record<string, any> = {
  labelLink: { en: 'Link', ar: 'رابط' },
  labelNewTab: {
    en: 'Open in new tab',
    ar: 'فتح في تبويب جديد',
  },
  labelType: { en: 'Type', ar: 'النوع' },
  labelReference: {
    en: 'Internal link',
    ar: 'رابط داخلي',
  },
  labelCustom: {
    en: 'Custom URL',
    ar: 'رابط مخصص',
  },
  labelNewTab1: {
    en: 'Open in new tab',
    ar: 'فتح في تبويب جديد',
  },
  labelUrl: {
    en: 'Custom URL',
    ar: 'رابط مخصص',
  },
  labelReference1: {
    en: 'Document to link to',
    ar: 'الوثيقة المراد ربطها',
  },
  labelLabel: {
    en: 'Label',
    ar: 'العنوان',
  },
  internal: { en: 'Internal link', ar: 'رابط داخلي' },
  custom: { en: 'Custom URL', ar: 'رابط مخصص' },
  openInNewTab: { en: 'Open in new tab', ar: 'فتح في تبويب جديد' },
  documentToLinkTo: { en: 'Document to link to', ar: 'المستند المرتبط به' },
  customUrl: { en: 'Custom URL', ar: 'رابط مخصص' },
  label: { en: 'Label', ar: 'العنوان' },
  default: { en: 'Default', ar: 'افتراضي' },
  outline: { en: 'Outline', ar: 'مخطط' },
  chooseHowTheLinkShouldBeRendered: { en: 'Choose rendering style', ar: 'اختر طريقة العرض' },
}

export const linkFieldLocales = linkfieldLocales

export const colourPickerFieldLocales: Record<string, any> = {
  clear: { en: 'Clear', ar: 'مسح' },
  selectColor: { en: 'Select Color', ar: 'اختر اللون' },
  colour: { en: 'Color', ar: 'اللون' },
}

export const countryFieldLocales: Record<string, any> = {
  labelCountry: { en: 'Country', ar: 'الدولة' },
  country: { en: 'Country', ar: 'الدولة' },
}

export const phonefieldLocales: Record<string, any> = {
  labelPhone: { en: 'Phone Number', ar: 'رقم الهاتف' },
  placeholderPhone: { en: 'Enter phone number...', ar: 'أدخل رقم الهاتف...' },
  errorRequired: { en: 'Phone number is required', ar: 'رقم الهاتف مطلوب' },
  errorInvalidPhone: { en: 'Please enter a valid phone number', ar: 'يرجى إدخال رقم هاتف صحيح' },
  errorMobileOnly: {
    en: 'Please enter a valid mobile number (landline numbers are not accepted)',
    ar: 'يرجى إدخال رقم جوال صحيح (الهاتف الثابت غير مقبول)',
  },
  errorFixedLineOnly: {
    en: 'Please enter a valid landline / fixed-line number',
    ar: 'يرجى إدخال رقم هاتف ثابت صحيح',
  },
  errorCountryNotAllowed: {
    en: 'Phone numbers from this country are not accepted',
    ar: 'أرقام الهواتف من هذه الدولة غير مقبولة',
  },
  descriptionE164: {
    en: 'Stored in international standard format (e.g. +966 50 123 4567).',
    ar: 'يتم الحفظ بالصيغة الدولية المعتمدة (مثل +966 50 123 4567).',
  },
}

export const phoneFieldLocales = phonefieldLocales

export const fieldLabels = {
  button: buttonfieldLocales,
  currency: currencyfieldLocales,
  editableImage: editableImagefieldLocales,
  icon: iconfieldLocales,
  link: linkfieldLocales,
  colourPicker: colourPickerFieldLocales,
  country: countryFieldLocales,
  phone: phonefieldLocales,
}
