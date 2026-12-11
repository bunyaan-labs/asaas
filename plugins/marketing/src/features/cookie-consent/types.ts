export type CookieCategory = 'necessary' | 'analytics' | 'marketing' | 'preferences'

export type ConsentRegion = 'gdpr' | 'ccpa' | 'lgpd' | 'pipeda' | 'other'

export interface CookieConsentConfig {
  enabled: boolean
  categories: CookieCategory[]
  autoDetectRegion: boolean
  defaultRegion: ConsentRegion
  consentDuration: number
  classPrefix?: string
}

export interface ConsentState {
  hasConsented: boolean
  categories: Record<CookieCategory, boolean>
  region: ConsentRegion
  timestamp: number
}

export interface CookieConsentBannerProps {
  position?: 'bottom' | 'top' | 'bottom-left' | 'bottom-right'
  useAsaasTheming?: boolean
  className?: string
}
