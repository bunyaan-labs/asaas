import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { orderHistoryLocales } from './config.locales'

export const OrderHistory: Block = {
  slug: 'orderHistory',
  imageURL: 'https://cloud.bunyaan.co.uk/order-history.png',
  labels: {
    singular: orderHistoryLocales.singular,
    plural: orderHistoryLocales.plural,
  },
  interfaceName: 'OrderHistoryBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: orderHistoryLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: orderHistoryLocales.bannerImage,
      },
    }) as Field,
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: orderHistoryLocales.title,
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'سجل طلباتي' : 'My Order History'),
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: orderHistoryLocales.subtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'عرض ومتابعة كافة المشتريات والطلبات السابقة وإدارتها بسهولة.'
          : 'View and manage your previous product purchases, shipments, and orders.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'itemsPerPage',
          type: 'number',
          label: orderHistoryLocales.itemsPerPage,
          defaultValue: 5,
          min: 1,
          max: 50,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'showSearchAndFilters',
          type: 'checkbox',
          label: orderHistoryLocales.showSearchAndFilters,
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'allowClaimGuestOrders',
          type: 'checkbox',
          label: orderHistoryLocales.allowClaimGuestOrders,
          defaultValue: true,
          admin: {
            width: '34%',
          },
        },
      ],
    },
  ],
}
