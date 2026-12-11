import type { Block } from 'payload'
import { link } from '@/core'

export const Account: Block = {
  slug: 'account',
  imageURL: 'https://cloud.bunyaan.co.uk/account-dashboard.png',
  labels: {
    singular: { en: 'Account Dashboard', ar: 'لوحة تحكم الحساب' },
    plural: { en: 'Account Dashboards', ar: 'لوحات تحكم الحسابات' },
  },
  interfaceName: 'AccountBlockProps',
  admin: {
    group: 'Accounts',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: { en: 'Alternate Background Color', ar: 'لون خلفية بديل' },
      defaultValue: false,
    },
    // ── Orders Tile ──────────────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Orders Tile', ar: 'بطاقة الطلبات' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showOrders',
          type: 'checkbox',
          label: { en: 'Show Orders Tile', ar: 'إظهار بطاقة الطلبات' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'ordersLink',
            label: { en: 'Orders Page Link', ar: 'رابط صفحة الطلبات' },
            admin: {
              condition: (_, siblingData) => siblingData?.showOrders !== false,
            },
          },
        }),
      ],
    },
    // ── Appointments / Bookings Tile ──────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Appointments History Tile', ar: 'بطاقة سجل المواعيد' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showBookings',
          type: 'checkbox',
          label: { en: 'Show Appointments Tile', ar: 'إظهار بطاقة الحجوزات' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'bookingsLink',
            label: { en: 'Appointments Page Link', ar: 'رابط صفحة الحجوزات' },
            admin: {
              condition: (_, siblingData) => siblingData?.showBookings !== false,
            },
          },
        }),
      ],
    },
    // ── My Favourites / Wishlist Tile ─────────────────────────
    {
      type: 'collapsible',
      label: { en: 'My Favourites Tile', ar: 'بطاقة مفضلاتي' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showFavourites',
          type: 'checkbox',
          label: { en: 'Show My Favourites Tile', ar: 'إظهار بطاقة مفضلاتي' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'favouritesLink',
            label: { en: 'Favourites Page Link', ar: 'رابط صفحة مفضلاتي' },
            admin: {
              condition: (_, siblingData) => siblingData?.showFavourites !== false,
            },
          },
        }),
      ],
    },
    // ── User Profile Tile ─────────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Profile Tile', ar: 'بطاقة الملف الشخصي' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showProfile',
          type: 'checkbox',
          label: { en: 'Show Profile Tile', ar: 'إظهار بطاقة الملف الشخصي' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'profileLink',
            label: { en: 'Profile Page Link', ar: 'رابط صفحة الملف الشخصي' },
            admin: {
              condition: (_, siblingData) => siblingData?.showProfile !== false,
            },
          },
        }),
      ],
    },
    // ── Saved Addresses Tile ──────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Saved Addresses Tile', ar: 'بطاقة العناوين المحفوظة' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showAddresses',
          type: 'checkbox',
          label: { en: 'Show Saved Addresses Tile', ar: 'إظهار بطاقة العناوين' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'addressesLink',
            label: { en: 'Addresses Page Link', ar: 'رابط صفحة العناوين' },
            admin: {
              condition: (_, siblingData) => siblingData?.showAddresses !== false,
            },
          },
        }),
      ],
    },
    // ── My Reviews Tile ───────────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'My Reviews Tile', ar: 'بطاقة تقييماتي' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showReviews',
          type: 'checkbox',
          label: { en: 'Show My Reviews Tile', ar: 'إظهار بطاقة تقييماتي' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'reviewsLink',
            label: { en: 'Reviews Page Link', ar: 'رابط صفحة التقييمات' },
            admin: {
              condition: (_, siblingData) => siblingData?.showReviews !== false,
            },
          },
        }),
      ],
    },
    // ── Track Order Tile ──────────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Track Order Tile', ar: 'بطاقة تتبع الطلب' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showOrderTracker',
          type: 'checkbox',
          label: { en: 'Show Track Order Tile', ar: 'إظهار بطاقة تتبع الطلب' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'orderTrackerLink',
            label: { en: 'Track Order Page Link', ar: 'رابط صفحة تتبع الطلب' },
            admin: {
              condition: (_, siblingData) => siblingData?.showOrderTracker !== false,
            },
          },
        }),
      ],
    },
    // ── Notification Preferences Tile ─────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Notification Preferences Tile', ar: 'بطاقة تفضيلات الإشعارات' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showNotifications',
          type: 'checkbox',
          label: { en: 'Show Notifications Tile', ar: 'إظهار بطاقة تفضيلات الإشعارات' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'notificationsLink',
            label: { en: 'Notifications Page Link', ar: 'رابط صفحة الإشعارات' },
            admin: {
              condition: (_, siblingData) => siblingData?.showNotifications !== false,
            },
          },
        }),
      ],
    },
    // ── Security & Two-Factor Auth Tile ───────────────────────
    {
      type: 'collapsible',
      label: { en: 'Security & Two-Factor Auth Tile', ar: 'بطاقة الأمان والمصادقة الثنائية' },
      admin: {
        initCollapsed: true,
      },
      fields: [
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
    },
    // ── Book Appointment Tile ─────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Book Appointment Tile', ar: 'بطاقة حجز موعد جديد' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showBookAppointment',
          type: 'checkbox',
          label: { en: 'Show Book Appointment Tile', ar: 'إظهار بطاقة حجز موعد' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'bookAppointmentLink',
            label: { en: 'Book Appointment Page Link', ar: 'رابط صفحة حجز موعد' },
            admin: {
              condition: (_, siblingData) => siblingData?.showBookAppointment !== false,
            },
          },
        }),
      ],
    },
    // ── Browse Services Tile ──────────────────────────────────
    {
      type: 'collapsible',
      label: { en: 'Browse Services Tile', ar: 'بطاقة تصفح الخدمات' },
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'showServices',
          type: 'checkbox',
          label: { en: 'Show Browse Services Tile', ar: 'إظهار بطاقة تصفح الخدمات' },
          defaultValue: true,
        },
        link({
          disableLabel: true,
          appearances: false,
          overrides: {
            name: 'servicesLink',
            label: { en: 'Services Directory Page Link', ar: 'رابط صفحة دليل الخدمات' },
            admin: {
              condition: (_, siblingData) => siblingData?.showServices !== false,
            },
          },
        }),
      ],
    },
    // ── Gamification Progress ─────────────────────────────────
    {
      name: 'showGamification',
      type: 'checkbox',
      label: { en: 'Show Gamification Progress', ar: 'إظهار تقدم نظام المكافآت' },
      defaultValue: true,
    },
  ],
}
