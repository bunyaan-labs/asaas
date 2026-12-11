// Layout & Shell
export { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@/essentials/views/AsaasLayout'
export {
  RenderBlocks,
  PageDocumentContext,
  usePageDocument,
  PageDocumentProvider,
} from '@/essentials/RenderBlocks'

// Core routing infrastructure
export {
  default as AsaasCatchAllPage,
  type AsaasCatchAllPageProps,
  asaasCatchAllGenerateMetadata,
  asaasCatchAllGenerateStaticParams,
} from '@/content/catch-all/page'
export {
  default as AsaasPage,
  type AsaasPageProps,
  generateMetadata as asaasPageGenerateMetadata,
  generateStaticParams as asaasPageGenerateStaticParams,
} from '@/content/views/pages/slug/page'
export { default as SinglePage } from '@/content/views/pages/slug/SinglePage'

// System pages
export { default as AsaasNotFoundPage } from '@/essentials/views/not-found/page'
export { default as AsaasOfflinePage } from '@/essentials/views/offline/page'

// Hooks and providers
export { useCart } from '@/ecommerce/providers/Cart.provider'
export { useCheckout } from '@/ecommerce/providers/Checkout.provider'
export { useSession, signIn, signOut, signUp } from '@/auth/client'
export { useAuthSettings } from '@/auth/AuthSettings.provider'
export { usePaymentSettings } from '@/payments/PaymentSettings.provider'
export { useLocale } from '@/essentials/providers/Locale.provider'
export { useCurrency, useOptionalCurrency } from '@/essentials/providers/Currency.provider'
export { useTheme } from '@/theme/providers/Theme.provider'
export { useHeaderTheme } from '@/theme/providers/HeaderTheme.provider'
export {
  useAppSettings,
  useOptionalAppSettings,
} from '@/essentials/providers/AppSettings.provider'
export { usePageUrl, usePageUrls, useOptionalPageUrls, type PageUrls } from '@/core/hooks/usePageUrls'
export { useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
export { FloatingCartDrawer } from '@/ecommerce/components/cart/FloatingCartDrawer'
export { LivePresenceTracker } from '@/analytics'
