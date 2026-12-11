import type { Block } from 'payload'

export const OrderList: Block = {
  slug: 'orderList',
  imageURL: 'https://cloud.bunyaan.co.uk/order-list.png',
  labels: {
    singular: { en: 'Order List', ar: 'قائمة الطلبات' },
    plural: { en: 'Order Lists', ar: 'قوائم الطلبات' },
  },
  interfaceName: 'OrderListBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'enableEcommerce',
      type: 'checkbox',
      label: { en: 'Enable E-Commerce Orders', ar: 'تفعيل طلبات التجارة الإلكترونية' },
      defaultValue: true,
    },
    {
      name: 'enableBookings',
      type: 'checkbox',
      label: { en: 'Enable Booking History', ar: 'تفعيل سجل الحجوزات' },
      defaultValue: true,
    },
  ],
}
