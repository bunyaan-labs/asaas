'use client'

export {
  MarketingLocaleProvider,
  type MarketingLocaleProviderProps,
} from './utils/useLocale'
export { AnnouncementBar, type AnnouncementBarProps } from './components/AnnouncementBar'
export { CountdownTimer, type CountdownTimerProps } from './components/CountdownTimer'
export { SubscriptionBlock } from './blocks/subscription-block/SubscriptionBlock'
export {
  SubscriptionForm,
  type SubscriptionFormProps,
} from './blocks/subscription-block/SubscriptionForm'
export { AdsenseBlock } from './blocks/adsense-block/AdsenseBlock'
export { NewsletterSender } from './admin/send-newsletter/NewsletterSender'
export {
  UnsubscribeView,
  type UnsubscribeViewProps,
  type UnsubscribeStatus,
} from './views/unsubscribe/UnsubscribeView'

// Cookie Consent exports
export {
  CookieConsentProvider,
  useCookieConsent,
} from './features/cookie-consent/components/CookieConsentProvider'
export { CookieConsentBanner } from './features/cookie-consent/components/CookieConsentBanner'
export { CookiePreferencesModal } from './features/cookie-consent/components/CookiePreferencesModal'
export { CookieSettingsButton } from './features/cookie-consent/components/CookieSettingsButton'
export type {
  CookieCategory,
  ConsentRegion,
  ConsentState,
  CookieConsentBannerProps,
} from './features/cookie-consent/types'
export {
  isCategoryAllowed,
  loadScriptIfAllowed,
  initGoogleAnalytics,
} from './features/cookie-consent/utils/scriptBlocker'
