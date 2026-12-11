import { i18n as asaasTranslations } from '../essentials/i18n/asaasLocale'

export function getTwoFactorMessages(lang: 'en' | 'ar'): Record<string, string> {
  const dict = asaasTranslations[lang] ?? asaasTranslations.en
  const twoFactorSection = dict?.twoFactor
  if (twoFactorSection && typeof twoFactorSection === 'object') {
    return twoFactorSection as Record<string, string>
  }
  return (asaasTranslations.en?.twoFactor as Record<string, string>) || {}
}

export function getAccountMessages(lang: 'en' | 'ar'): Record<string, string> {
  const dict = asaasTranslations[lang] ?? asaasTranslations.en
  const accountSection = dict?.account
  if (accountSection && typeof accountSection === 'object') {
    return accountSection as Record<string, string>
  }
  return (asaasTranslations.en?.account as Record<string, string>) || {}
}
