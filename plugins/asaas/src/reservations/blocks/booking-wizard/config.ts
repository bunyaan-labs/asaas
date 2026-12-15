import type { Block } from 'payload'

/**
 * booking-wizard block
 *
 * Embeds the full interactive booking wizard directly inside any page.
 * Admins can configure a pre-selected default service, custom heading,
 * and subheading.
 */
export const BookingWizardBlock: Block = {
  slug: 'booking-wizard',
  imageURL: 'https://cloud.bunyaan.co.uk/booking-wizard-form.png',
  labels: {
    singular: { en: 'Booking Wizard Form', ar: 'نموذج الحجز والمواعيد' },
    plural: { en: 'Booking Wizard Forms', ar: 'نماذج الحجز والمواعيد' },
  },
  admin: {},
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: {
        en: 'Use Alternate Background Color',
        ar: 'استخدام لون خلفية بديل',
      },
      defaultValue: false,
    },
    {
      name: 'heading',
      type: 'text',
      localized: true,
      label: { en: 'Section Heading', ar: 'عنوان القسم' },
      defaultValue: 'Book Your Appointment',
    },
    {
      name: 'subheading',
      type: 'textarea',
      localized: true,
      label: { en: 'Section Subheading', ar: 'النص المساعد' },
      defaultValue:
        'Choose your preferred service, specialist, and time slot to book online instantly.',
    },
    {
      name: 'allowResourceSelection',
      type: 'checkbox',
      defaultValue: true,
      label: {
        en: 'Allow Resource / Staff Selection',
        ar: 'السماح باختيار المتخصص / المورد',
      },
      admin: {
        description: {
          en: 'When unchecked, the specialist/resource step is hidden and any available resource is assigned automatically.',
          ar: 'عند إلغاء التحديد، يتم إخفاء خطوة اختيار المتخصص وتعيين أي مورد متاح تلقائياً.',
        },
      },
    },
    {
      name: 'defaultService',
      type: 'relationship',
      relationTo: 'services' as any,
      label: {
        en: 'Default Pre-Selected Service (Optional)',
        ar: 'الخدمة المختارة مسبقاً (اختياري)',
      },
      admin: {
        description: {
          en: 'If selected, the wizard opens directly to the date/time step for this service',
          ar: 'في حال التحديد، سيفتح نموذج الحجز مباشرة على خطوة التاريخ والوقت لهذه الخدمة',
        },
      },
    },
  ],
}
