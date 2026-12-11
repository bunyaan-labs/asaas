import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { bookingHistoryLocales } from './config.locales'

export const BookingHistoryBlockConfig: Block = {
  slug: 'bookingHistory',
  imageURL: 'https://cloud.bunyaan.co.uk/my-appointments-and-booking.png',
  labels: {
    singular: bookingHistoryLocales.singular,
    plural: bookingHistoryLocales.plural,
  },
  interfaceName: 'BookingHistoryBlockProps',
  admin: {
    group: 'Reservations',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: bookingHistoryLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: bookingHistoryLocales.bannerImage,
      },
    }) as Field,
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: bookingHistoryLocales.title,
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'مواعيدي وحجوزاتي' : 'My Appointments'),
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: bookingHistoryLocales.subtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'استعراض مواعيدك القادمة، إعادة جدولتها أو إلغاؤها، ومراجعة سجل الحجوزات السابقة.'
          : 'View upcoming appointments, reschedule or cancel with ease, and review your booking history.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'defaultTab',
          type: 'select',
          label: bookingHistoryLocales.defaultTab,
          defaultValue: 'upcoming',
          options: [
            { label: 'Upcoming', value: 'upcoming' },
            { label: 'Past', value: 'past' },
            { label: 'All', value: 'all' },
          ],
          admin: {
            width: '25%',
          },
        },
        {
          name: 'itemsPerPage',
          type: 'number',
          label: bookingHistoryLocales.itemsPerPage,
          defaultValue: 5,
          min: 1,
          max: 50,
          admin: {
            width: '25%',
          },
        },
        {
          name: 'allowReschedule',
          type: 'checkbox',
          label: bookingHistoryLocales.allowReschedule,
          defaultValue: true,
          admin: {
            width: '25%',
          },
        },
        {
          name: 'allowCancel',
          type: 'checkbox',
          label: bookingHistoryLocales.allowCancel,
          defaultValue: true,
          admin: {
            width: '25%',
          },
        },
      ],
    },
  ],
}
