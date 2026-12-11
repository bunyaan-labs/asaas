export { Providers } from '@/essentials/providers'

// eCommerce Providers & Hooks
export { CartProvider, useCart, type CartItem } from '@/ecommerce/providers/Cart.provider'
export { CheckoutProvider, useCheckout } from '@/ecommerce/providers/Checkout.provider'

// i18n & Localization & Currency
export { LocaleProvider, useLocale } from '@/essentials/providers/Locale.provider'
export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from '@/essentials/providers/Currency.provider'

// Theming
export { ThemeProvider, useTheme } from '@/theme/providers/Theme.provider'
export { HeaderThemeProvider, useHeaderTheme } from '@/theme/providers/HeaderTheme.provider'

// Settings & Security
export {
  AppSettingsProvider,
  useAppSettings,
  type AppSettingsContextType,
} from '@/essentials/providers/AppSettings.provider'
export {
  AuthSettingsProvider,
  useAuthSettings,
  type AuthSettingsContextType,
} from '@/auth/AuthSettings.provider'
export {
  PaymentSettingsProvider,
  usePaymentSettings,
  type PublicPaymentSettings,
  type EnabledPaymentMethod,
} from '@/payments/PaymentSettings.provider'
export { ReCaptchaProvider, useReCaptcha } from '@/essentials/providers/Recaptcha.provider'
export {
  CloudflareTurnstileProvider,
  useTurnstile,
} from '@/essentials/providers/CloudflareTurnstile.provider'

// Frontend Inline Editing
export { FrontendEditProvider, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
