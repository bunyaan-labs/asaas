import { createBlockLocales } from '@bunyaan/asaas/sdk/schema'

export const learningHeroLocales = createBlockLocales({
  singular: {
    en: 'Learning Hero (Inline Editor Demo)',
    ar: 'واجهة تعليمية (عرض المحرر المباشر)',
  },
  plural: {
    en: 'Learning Heroes',
    ar: 'واجهات تعليمية',
  },
  headlineLabel: {
    en: 'Primary Headline',
    ar: 'العنوان الرئيسي',
  },
  headlineDescription: {
    en: 'Main display title shown above the highlighted accent line. Supports line breaks and live inline editing.',
    ar: 'العنوان الرئيسي المعروض قبل السطر المميز، ويدعم تعدد الأسطر والتعديل المباشر من الواجهة.',
  },
  headlineAccentLabel: {
    en: 'Highlighted Headline Accent',
    ar: 'السطر المميز من العنوان',
  },
  subtitleLabel: {
    en: 'Subtitle / Lead Paragraph',
    ar: 'الوصف التوضيحي',
  },
  ctaButtonLabel: {
    en: 'Call-to-Action Button',
    ar: 'زر الإجراء الرئيسي',
  },
  primaryStatValueLabel: {
    en: 'Primary Stat Number',
    ar: 'رقم الإحصائية الأولى',
  },
  primaryStatLabelLabel: {
    en: 'Primary Stat Label',
    ar: 'وصف الإحصائية الأولى',
  },
  secondaryStatValueLabel: {
    en: 'Secondary Stat Number',
    ar: 'رقم الإحصائية الثانية',
  },
  secondaryStatLabelLabel: {
    en: 'Secondary Stat Label',
    ar: 'وصف الإحصائية الثانية',
  },
  heroImageLabel: {
    en: 'Hero Portrait / Visual (Localized)',
    ar: 'الصورة الرئيسية (مترجمة حسب اللغة)',
  },
  heroImageDescription: {
    en: 'Supports independent EN and AR images via Frontend Editor (<EditableImage locale={...} />).',
    ar: 'تدعم رفع صورة مستقلة لكل لغة عبر المحرر المرئي المباشر.',
  },
  floatingStatValueLabel: {
    en: 'Floating Card Metric',
    ar: 'رقم البطاقة العائمة',
  },
  floatingStatLabelLabel: {
    en: 'Floating Card Label',
    ar: 'عنوان البطاقة العائمة',
  },
  showChartCardLabel: {
    en: 'Show Floating Learning Chart Card',
    ar: 'إظهار بطاقة الرسم البياني العائمة',
  },
  chartTitleLabel: {
    en: 'Chart Card Title',
    ar: 'عنوان بطاقة الرسم البياني',
  },
  chartScaleTopLabel: {
    en: 'Top Y-Axis Label',
    ar: 'التسمية العليا للمحور',
  },
  chartScaleMidLabel: {
    en: 'Middle Y-Axis Label',
    ar: 'التسمية الوسطى للمحور',
  },
  chartScaleLowLabel: {
    en: 'Lower Y-Axis Label',
    ar: 'التسمية السفلى للمحور',
  },
  chartBarsLabel: {
    en: 'Chart Bars',
    ar: 'أعمدة الرسم البياني',
  },
  chartBarLabelLabel: {
    en: 'Bar Accessible Label',
    ar: 'وصف العمود',
  },
  chartBarPercentLabel: {
    en: 'Bar Height (%)',
    ar: 'نسبة ارتفاع العمود (%)',
  },
})
