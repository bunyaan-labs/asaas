import type { Block } from 'payload'

export const BookingsList: Block = {
  slug: 'bookingsList',
  imageURL: 'https://cloud.bunyaan.co.uk/bookings-list.png',
  labels: {
    singular: { en: 'Bookings List', ar: 'قائمة الحجوزات' },
    plural: { en: 'Bookings Lists', ar: 'قوائم الحجوزات' },
  },
  interfaceName: 'BookingsListBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [],
}
