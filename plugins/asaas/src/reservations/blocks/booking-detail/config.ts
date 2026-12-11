import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { bookingDetailLocales } from './config.locales'

export const BookingDetailBlockConfig: Block = {
  slug: 'bookingDetail',
  imageURL: 'https://cloud.bunyaan.co.uk/appointment-details-view.png',
  labels: {
    singular: bookingDetailLocales.singular,
    plural: bookingDetailLocales.plural,
  },
  interfaceName: 'BookingDetailBlockProps',
  admin: {
    group: 'Reservations',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: bookingDetailLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: bookingDetailLocales.bannerImage,
      },
    }) as Field,
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: bookingDetailLocales.title,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'تفاصيل الموعد' : 'Appointment Details',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: bookingDetailLocales.subtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'استعراض بيانات الحجز، معلومات الاختصاصي، إضافة للتقويم أو إدارة الموعد.'
          : 'Review appointment schedule, specialist information, add to calendar, or manage your booking.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'allowReschedule',
          type: 'checkbox',
          label: bookingDetailLocales.allowReschedule,
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'allowCancel',
          type: 'checkbox',
          label: bookingDetailLocales.allowCancel,
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'showAddToCalendar',
          type: 'checkbox',
          label: bookingDetailLocales.showAddToCalendar,
          defaultValue: true,
          admin: {
            width: '34%',
          },
        },
      ],
    },
  ],
}
