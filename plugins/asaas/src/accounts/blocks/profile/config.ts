import { Block } from 'payload'

export const Profile: Block = {
  slug: 'profile',
  imageURL: 'https://cloud.bunyaan.co.uk/user-profile.png',
  labels: {
    singular: { en: 'User Profile', ar: 'الملف الشخصي' },
    plural: { en: 'User Profiles', ar: 'الملفات الشخصية' },
  },
  interfaceName: 'ProfileBlockProps',
  admin: {
    group: 'Accounts',
  },
  fields: [
    {
      name: 'showBadges',
      type: 'checkbox',
      label: { en: 'Show Gamification Badges', ar: 'عرض شارات المكافآت' },
      defaultValue: true,
    },
    {
      name: 'showActivity',
      type: 'checkbox',
      label: { en: 'Show Activity Timeline', ar: 'عرض سجل النشاط' },
      defaultValue: true,
    },
  ],
}
