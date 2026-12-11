import type { Block } from 'payload'

export const NotificationsList: Block = {
  slug: 'notificationsList',
  imageURL: 'https://cloud.bunyaan.co.uk/notifications-list.png',
  labels: {
    singular: { en: 'Notifications List', ar: 'قائمة الإشعارات' },
    plural: { en: 'Notifications Lists', ar: 'قوائم الإشعارات' },
  },
  interfaceName: 'NotificationsListBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [],
}
