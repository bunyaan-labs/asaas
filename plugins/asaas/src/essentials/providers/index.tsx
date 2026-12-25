'use client'

import React from 'react'

import { HeaderThemeProvider } from '../../theme/providers/HeaderTheme.provider'
import { ThemeProvider } from '../../theme/providers/Theme.provider'
import { ReCaptchaProvider } from './Recaptcha.provider'
import { CloudflareTurnstileProvider } from './CloudflareTurnstile.provider'
import { AppSettingsProvider } from './AppSettings.provider'
import {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from './Currency.provider'
import { LocaleProvider, useLocale } from './Locale.provider'
import type { ThemeGlobalData } from '../../theme/types'
import type { AppLocale } from './types'
import { AuthSettingsProvider } from '../../auth/AuthSettings.provider'
import { FrontendEditProvider } from '@bunyaan/payload-frontend-editor/client'
import {
  PaymentSettingsProvider,
  type PublicPaymentSettings,
} from '../../payments/PaymentSettings.provider'

import type { PublicAuthSettings } from '@/auth/getAuthSettings'
import type { PublicAppSettings } from '@/essentials/actions/getAppSettings'
import { CartProvider } from '@/ecommerce/providers/Cart.provider'
import { CheckoutProvider } from '@/ecommerce/providers/Checkout.provider'
import { Toaster } from '@/ui'
import { CookieConsentProvider, MarketingLocaleProvider } from '@bunyaan/payload-marketing/client'
import { isClientPreviewableBlockType } from '../clientBlockPreviewRegistry'

const FrontendEditBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { locale } = useLocale()
  return (
    <MarketingLocaleProvider locale={locale}>
      <FrontendEditProvider locale={locale} isBlockPreviewable={isClientPreviewableBlockType}>
        {children}
      </FrontendEditProvider>
    </MarketingLocaleProvider>
  )
}

export const Providers: React.FC<{
  children: React.ReactNode
  appSettings: PublicAppSettings | null | undefined
  authSettings: PublicAuthSettings | null | undefined
  paymentSettings?: PublicPaymentSettings | null
  themeData?: ThemeGlobalData
  initialLocale?: AppLocale
  initialCurrency?: string
  cookieConsentAutoDetect?: boolean
  cookieConsentDuration?: number
}> = ({
  children,
  appSettings,
  authSettings,
  paymentSettings,
  themeData,
  initialLocale,
  initialCurrency,
  cookieConsentAutoDetect,
  cookieConsentDuration,
}) => {
  return (
    <AppSettingsProvider settings={appSettings}>
      <AuthSettingsProvider settings={authSettings}>
        <PaymentSettingsProvider settings={paymentSettings}>
          <CurrencyProvider initialCurrency={initialCurrency}>
            <LocaleProvider initialLocale={initialLocale} initialCurrency={initialCurrency}>
              <ThemeProvider themeData={themeData}>
                <ReCaptchaProvider>
                  <CloudflareTurnstileProvider>
                    <HeaderThemeProvider>
                      <CheckoutProvider>
                        <CartProvider>
                          <CookieConsentProvider
                            autoDetectRegion={cookieConsentAutoDetect}
                            consentDuration={cookieConsentDuration}
                          >
                            <FrontendEditBridge>{children}</FrontendEditBridge>
                            <Toaster />
                          </CookieConsentProvider>
                        </CartProvider>
                      </CheckoutProvider>
                    </HeaderThemeProvider>
                  </CloudflareTurnstileProvider>
                </ReCaptchaProvider>
              </ThemeProvider>
            </LocaleProvider>
          </CurrencyProvider>
        </PaymentSettingsProvider>
      </AuthSettingsProvider>
    </AppSettingsProvider>
  )
}

export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
}
