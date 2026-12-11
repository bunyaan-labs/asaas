import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { orderConfirmationLocales } from './config.locales'

export const OrderConfirmation: Block = {
  slug: 'orderConfirmation',
  imageURL: 'https://cloud.bunyaan.co.uk/order-confirmation.png',
  labels: {
    singular: orderConfirmationLocales.singular,
    plural: orderConfirmationLocales.plural,
  },
  interfaceName: 'OrderConfirmationBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: orderConfirmationLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: orderConfirmationLocales.bannerImage,
      },
    }) as Field,
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: orderConfirmationLocales.title,
          defaultValue: ({ locale }: any) =>
            locale === 'ar' ? 'تم تأكيد طلبك بنجاح! 🎉' : 'Order Confirmed! 🎉',
          admin: { width: '50%' },
        },
        {
          name: 'failTitle',
          type: 'text',
          localized: true,
          label: orderConfirmationLocales.failTitle,
          defaultValue: ({ locale }: any) =>
            locale === 'ar' ? 'فشلت المعاملة' : 'Transaction Failed',
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'subtitle',
          type: 'text',
          localized: true,
          label: orderConfirmationLocales.subtitle,
          defaultValue: ({ locale }: any) =>
            locale === 'ar'
              ? 'شكراً لك. تم تأكيد تفاصيل طلبك وإرسال إشعار كامل إلى بريدك الإلكتروني.'
              : 'Thank you. Your order details have been confirmed and sent to your email.',
          admin: { width: '50%' },
        },
        {
          name: 'failMessage',
          type: 'text',
          localized: true,
          label: orderConfirmationLocales.failMessage,
          defaultValue: ({ locale }: any) =>
            locale === 'ar'
              ? 'حدثت مشكلة أثناء المعالجة. يرجى إعادة المحاولة أو التواصل مع الدعم الفني.'
              : 'There was a problem processing your request. Please try again or contact support.',
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'homeSlug',
          type: 'text',
          label: orderConfirmationLocales.homeSlug,
          defaultValue: '/',
          admin: { width: '25%' },
        },
        {
          name: 'ordersSlug',
          type: 'text',
          label: orderConfirmationLocales.ordersSlug,
          defaultValue: 'orders',
          admin: { width: '25%' },
        },
        {
          name: 'bookingsSlug',
          type: 'text',
          label: orderConfirmationLocales.bookingsSlug,
          defaultValue: 'bookings',
          admin: { width: '25%' },
        },
        {
          name: 'servicesSlug',
          type: 'text',
          label: orderConfirmationLocales.servicesSlug,
          defaultValue: 'services',
          admin: { width: '25%' },
        },
      ],
    },
  ],
}

