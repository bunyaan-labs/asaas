// Feature entry point — re-exports everything from cookie-consent

export { CookieConsentGlobal } from './collections/CookieConsent'

export type {
  CookieCategory,
  ConsentRegion,
  CookieConsentConfig,
  ConsentState,
  CookieConsentBannerProps,
} from './types'

export { CookieConsentProvider, useCookieConsent } from './components/CookieConsentProvider'
export type { CookieConsentProviderProps } from './components/CookieConsentProvider'

export { CookieConsentBanner } from './components/CookieConsentBanner'

export { CookiePreferencesModal } from './components/CookiePreferencesModal'

export { CookieSettingsButton } from './components/CookieSettingsButton'
export type { CookieSettingsButtonProps } from './components/CookieSettingsButton'

export {
  getStoredConsent,
  storeConsent,
  clearNonEssentialCookies,
  isCategoryAllowed,
} from './utils/cookieManager'

export { detectRegion, getRegionRequirements } from './utils/regionDetection'

export { loadScriptIfAllowed, initGoogleAnalytics } from './utils/scriptBlocker'

// Locale constants
export { en, ar, type CookieConsentLocale, type CookieConsentLocaleAr } from './locales'
