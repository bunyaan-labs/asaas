import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { orderDetailLocales } from './config.locales'

export const OrderDetail: Block = {
  slug: 'orderDetail',
  imageURL: 'https://cloud.bunyaan.co.uk/order-details-view.png',
  labels: {
    singular: orderDetailLocales.singular,
    plural: orderDetailLocales.plural,
  },
  interfaceName: 'OrderDetailBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: orderDetailLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: orderDetailLocales.bannerImage,
      },
    }) as Field,
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: orderDetailLocales.title,
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'تفاصيل الطلب' : 'Order Details'),
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: orderDetailLocales.subtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'متابعة تفاصيل الشحنة، المنتجات، وإجراء التغييرات أو طلب الاسترداد.'
          : 'Track shipment status, view order breakdown, and request changes or refunds.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'allowCancellation',
          type: 'checkbox',
          label: orderDetailLocales.allowCancellation,
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'allowRefundRequest',
          type: 'checkbox',
          label: orderDetailLocales.allowRefundRequest,
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'allowReportIssue',
          type: 'checkbox',
          label: orderDetailLocales.allowReportIssue,
          defaultValue: true,
          admin: {
            width: '34%',
          },
        },
      ],
    },
  ],
}
