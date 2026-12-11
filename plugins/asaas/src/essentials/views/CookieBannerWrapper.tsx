import {
  CookieConsentBanner,
  CookiePreferencesModal,
  CookieSettingsButton,
} from '@bunyaan/payload-marketing/client'

// Local interface that covers every field read from the cookie-consent global.
// Kept here rather than imported from payload-types because `payload generate:types`
// is unavailable in this environment.
export interface CookieConsentGlobalData {
  bannerTitle?: string | null
  bannerDescription?: string | null
  privacyPolicyLink?: string | null
  acceptAllLabel?: string | null
  rejectAllLabel?: string | null
  customizeLabel?: string | null
  categoryDescriptions?: {
    necessary?: string | null
    analytics?: string | null
    marketing?: string | null
    preferences?: string | null
  } | null
  settings?: {
    enabled?: boolean | null
    showRejectAll?: boolean | null
    autoDetectRegion?: boolean | null
    consentDuration?: number | null
  } | null
  styling?: {
    position?: 'bottom' | 'top' | 'bottom-left' | 'bottom-right' | null
  } | null
}

interface CookieBannerWrapperProps {
  /** Pre-fetched cookie-consent global data (fetched by the parent server component). */
  consentData: CookieConsentGlobalData | null
}

export function CookieBannerWrapper({ consentData }: CookieBannerWrapperProps) {
  if (!consentData?.settings?.enabled) return null

  return (
    <>
      <CookieConsentBanner
        useAsaasTheming
        position={consentData.styling?.position ?? 'bottom'}
        title={consentData.bannerTitle ?? undefined}
        description={consentData.bannerDescription ?? undefined}
        acceptAllLabel={consentData.acceptAllLabel ?? undefined}
        rejectAllLabel={consentData.rejectAllLabel ?? undefined}
        customizeLabel={consentData.customizeLabel ?? undefined}
        privacyPolicyLink={consentData.privacyPolicyLink ?? undefined}
        showRejectAll={consentData.settings?.showRejectAll ?? true}
      />
      <CookiePreferencesModal
        useAsaasTheming
        categoryDescriptions={{
          necessary: consentData.categoryDescriptions?.necessary ?? undefined,
          analytics: consentData.categoryDescriptions?.analytics ?? undefined,
          marketing: consentData.categoryDescriptions?.marketing ?? undefined,
          preferences: consentData.categoryDescriptions?.preferences ?? undefined,
        }}
      />
      {/* Floating button to reopen preferences after consent (GDPR compliance) */}
      <CookieSettingsButton
        useAsaasTheming
        variant="icon"
        floating="bottom-left"
        ariaLabel="Open cookie preferences"
      />
    </>
  )
}
