import type { Block } from 'payload'
import { bookingWizardPageLocales } from './config.locales'

export const BookingWizardPage: Block = {
  slug: 'bookingWizardPage',
  imageURL: 'https://cloud.bunyaan.co.uk/booking-wizerd-full-page.png',
  labels: {
    singular: bookingWizardPageLocales.singular,
    plural: bookingWizardPageLocales.plural,
  },
  interfaceName: 'BookingWizardPageBlockProps',
  admin: { group: 'Reservations' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.title,
        },
        {
          name: 'subtitle',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.subtitle,
        },
      ],
    },
    {
      name: 'steps',
      type: 'select',
      hasMany: true,
      defaultValue: ['service', 'date-time', 'details', 'payment', 'summary'],
      label: bookingWizardPageLocales.steps,
      options: [
        { label: bookingWizardPageLocales.stepService, value: 'service' },
        { label: bookingWizardPageLocales.stepDateTime, value: 'date-time' },
        { label: bookingWizardPageLocales.stepDetails, value: 'details' },
        { label: bookingWizardPageLocales.stepPayment, value: 'payment' },
        { label: bookingWizardPageLocales.stepSummary, value: 'summary' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'allowServiceSelection',
          type: 'checkbox',
          defaultValue: true,
          label: bookingWizardPageLocales.allowServiceSelection,
        },
        {
          name: 'showStepIndicator',
          type: 'checkbox',
          defaultValue: true,
          label: bookingWizardPageLocales.showStepIndicator,
        },
        {
          name: 'showSummaryPanel',
          type: 'checkbox',
          defaultValue: true,
          label: bookingWizardPageLocales.showSummaryPanel,
        },
      ],
    },
    {
      name: 'confirmationSlug',
      type: 'text',
      defaultValue: 'order-confirmation',
      label: bookingWizardPageLocales.confirmationSlug,
      admin: {
        description: bookingWizardPageLocales.confirmationSlugDescription,
      },
    },
    {
      name: 'checkoutSlug',
      type: 'text',
      defaultValue: 'checkout',
      label: bookingWizardPageLocales.checkoutSlug,
      admin: {
        description: bookingWizardPageLocales.checkoutSlugDescription,
      },
    },
    {
      name: 'stepLabels',
      type: 'group',
      label: bookingWizardPageLocales.stepLabels,
      fields: [
        {
          name: 'service',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.stepService,
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'اختر الخدمة' : 'Choose Service'),
        },
        {
          name: 'dateTime',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.stepDateTime,
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'اختر الوقت' : 'Pick a Time'),
        },
        {
          name: 'details',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.stepDetails,
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'بياناتك الشخصية' : 'Your Details'),
        },
        {
          name: 'payment',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.stepPayment,
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'الدفع' : 'Payment'),
        },
        {
          name: 'summary',
          type: 'text',
          localized: true,
          label: bookingWizardPageLocales.stepSummary,
          defaultValue: ({ locale }: any) => (locale === 'ar' ? 'تأكيد' : 'Confirm'),
        },
      ],
    },
  ],
}
