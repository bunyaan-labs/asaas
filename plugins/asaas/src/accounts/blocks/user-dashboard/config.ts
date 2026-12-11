import type { Block } from 'payload'
import { link } from '@/core'

export const UserDashboard: Block = {
  slug: 'userDashboard',
  imageURL: 'https://cloud.bunyaan.co.uk/user-dashboard.png',
  labels: {
    singular: { en: 'User Dashboard', ar: 'لوحة تحكم المستخدم' },
    plural: { en: 'User Dashboards', ar: 'لوحات تحكم المستخدمين' },
  },
  interfaceName: 'UserDashboardBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'enableEcommerce',
      type: 'checkbox',
      label: { en: 'Enable E-Commerce Features', ar: 'تفعيل ميزات التجارة الإلكترونية' },
      defaultValue: true,
    },
    {
      name: 'enableBookings',
      type: 'checkbox',
      label: { en: 'Enable Bookings Features', ar: 'تفعيل ميزات الحجوزات' },
      defaultValue: true,
    },
    {
      name: 'showSecurity',
      type: 'checkbox',
      label: { en: 'Show Security & 2FA Tile', ar: 'إظهار بطاقة الأمان والمصادقة الثنائية' },
      defaultValue: true,
    },
    link({
      disableLabel: true,
      appearances: false,
      overrides: {
        name: 'securityLink',
        label: { en: 'Security Page Link', ar: 'رابط صفحة الأمان' },
        admin: {
          condition: (_, siblingData) => siblingData?.showSecurity !== false,
        },
      },
    }),
  ],
}
