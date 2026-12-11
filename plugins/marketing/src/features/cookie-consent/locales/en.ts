/**
 * English locale strings for Cookie Consent feature
 */
export const en = {
  banner: {
    title: 'We Use Cookies',
    description: 'We use cookies to enhance your browsing experience and analyze site traffic.',
    acceptAll: 'Accept All',
    rejectAll: 'Reject All',
    customize: 'Customize',
    privacyPolicy: 'Privacy Policy',
  },
  preferences: {
    title: 'Cookie Preferences',
    save: 'Save Preferences',
    cancel: 'Cancel',
  },
  categories: {
    necessary: {
      label: 'Necessary',
      description: 'Essential cookies required for the website to function properly.',
    },
    analytics: {
      label: 'Analytics',
      description: 'Help us understand how visitors interact with our website.',
    },
    marketing: {
      label: 'Marketing',
      description: 'Used to deliver personalized advertisements.',
    },
    preferences: {
      label: 'Preferences',
      description: 'Remember your preferences and settings.',
    },
  },
} as const

export type CookieConsentLocale = typeof en
