/**
 * Shared locales for account-related blocks
 */
export const accountBlockLocales = {
  // Sign-in messages for blocks requiring authentication
  signInRequired: {
    en: 'Please',
    ar: 'من فضلك',
  },
  signInLink: {
    en: 'sign in',
    ar: 'سجل الدخول',
  },
  toViewOrders: {
    en: 'to view your orders.',
    ar: 'لعرض طلباتك.',
  },
  toViewAddresses: {
    en: 'to view your addresses.',
    ar: 'لعرض عناوينك.',
  },
  toViewNotifications: {
    en: 'to view your notifications.',
    ar: 'لعرض إشعاراتك.',
  },
  toViewSecurity: {
    en: 'to manage your two-factor security settings.',
    ar: 'لإدارة إعدادات الأمان والمصادقة الثنائية.',
  },
  toViewBookings: {
    en: 'to view your bookings.',
    ar: 'لعرض حجوزاتك.',
  },
  toViewFavourites: {
    en: 'to view your favourites.',
    ar: 'لعرض المفضلة لديك.',
  },
  toViewReviews: {
    en: 'to view your reviews.',
    ar: 'لعرض تقييماتك.',
  },
}

export type AccountBlockLocaleKey = keyof typeof accountBlockLocales
