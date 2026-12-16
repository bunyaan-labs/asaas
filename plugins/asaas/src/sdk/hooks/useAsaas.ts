'use client'

import { useCallback, useMemo } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { useHeaderTheme } from '@/theme/providers/HeaderTheme.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useOptionalAuthSettings } from '@/auth/AuthSettings.provider'
import { useOptionalPaymentSettings } from '@/payments/PaymentSettings.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import {
  useCart,
  buildCartCheckoutPayload,
  type CartItem,
} from '@/ecommerce/providers/Cart.provider'
import { useOptionalCheckout } from '@/ecommerce/providers/Checkout.provider'
import { usePageDocument } from '@/essentials/providers/PageDocument.client'
import {
  useSession,
  signIn,
  signOut,
  signUp,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  emailOtp,
  phoneNumber,
  twoFactor,
} from '@/auth/client'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'
import {
  getSupportedLocales,
  normalizeLocaleConfig,
  normalizeToLocaleCode,
  switchLocale as switchLocaleCookie,
} from '@/core/utils/localeRegistry'
import { formatAmount } from '@/core/utils/formatPrice'
import { resolveItemPrice } from '@/payments/currency/resolveItemPrice'
import { asaasClient } from '../client/createAsaasClient'
import {
  ASAAS_THEME_TOKENS,
  buildExtendedPageUrls,
  getSectionBgClass,
  localizeText,
} from '../themeTokens'
import type {
  AsaasEditableFieldProps,
  AvailableLocaleItem,
  ExtendedPageUrls,
} from '../types'

/**
 * Resolves the public URL for a single collection item (`posts`, `products`, `services`,
 * `users`, or custom collections) using Website Settings slugs and `templateSlugFields`.
 */
export function resolveDetailUrl(args: {
  collection: string
  docOrSlug: string | Record<string, any>
  urls: ExtendedPageUrls
  templateSlugFields?: Record<string, string> | null
}): string {
  const { collection, docOrSlug, urls, templateSlugFields } = args
  const col = String(collection || '').trim().toLowerCase()

  let prefix = `/${col}`
  if (col === 'posts') prefix = urls.posts
  else if (col === 'products') prefix = urls.products
  else if (col === 'services') prefix = urls.services
  else if (col === 'users') prefix = urls.publicProfile

  let identifier = ''
  if (typeof docOrSlug === 'string' || typeof docOrSlug === 'number') {
    identifier = String(docOrSlug)
  } else if (docOrSlug && typeof docOrSlug === 'object') {
    const preferredField = templateSlugFields?.[col] || 'slug'
    const rawVal =
      docOrSlug[preferredField] ??
      docOrSlug.slug ??
      docOrSlug.id
    identifier = rawVal != null ? String(rawVal) : ''
  }

  if (!identifier) return prefix
  const cleanPrefix = prefix.replace(/\/+$/, '')
  return `${cleanPrefix}/${encodeURIComponent(identifier)}`
}

/**
 * Single platform hook unifying everything a custom block, header, or footer needs
 * in Client Components: locale & i18n, semantic theme & dark mode, multi-currency pricing,
 * sanitized Website/Auth/Payment Settings, dynamic CMS Page URLs, current template document,
 * authentication session, cart + checkout transition, Frontend Inline Editor, and the
 * imperative `asaas` client API.
 */
export function useAsaas() {
  const router = useRouter()
  const pathname = usePathname()

  const localeCtx = useLocale()
  const themeCtx = useTheme()
  const headerThemeCtx = useHeaderTheme()
  const currencyCtx = useOptionalCurrency()
  const appSettings = useOptionalAppSettings()
  const authSettings = useOptionalAuthSettings()
  const paymentSettingsCtx = useOptionalPaymentSettings()
  const pageUrlsCtx = useOptionalPageUrls()
  const cartCtx = useCart()
  const checkoutCtx = useOptionalCheckout()
  const frontendEditCtx = useFrontendEdit()
  const pageDocument = usePageDocument()
  const sessionResult = useSession()
  const redirectAfterLogin = useRedirectAfterLogin()

  const { locale, dir, setLocale, t, dateFormat, formatDate } = localeCtx

  const availableLocales: AvailableLocaleItem[] = useMemo(() => {
    const rawLangs = appSettings?.languages
    if (Array.isArray(rawLangs) && rawLangs.length > 0) {
      const seen = new Set<string>()
      const list: AvailableLocaleItem[] = []
      for (const item of rawLangs) {
        if (!item) continue
        const norm = normalizeLocaleConfig(item)
        if (!seen.has(norm.code)) {
          seen.add(norm.code)
          list.push({
            code: norm.code,
            label: typeof norm.label === 'string' ? norm.label : localizeText(norm.label, locale),
            rtl: Boolean(norm.rtl),
          })
        }
      }
      if (list.length > 0) return list
    }

    return getSupportedLocales().map((loc) => ({
      code: loc.code,
      label: typeof loc.label === 'string' ? loc.label : localizeText(loc.label, locale),
      rtl: Boolean(loc.rtl),
    }))
  }, [appSettings?.languages, locale])

  const switchLocale = useCallback(
    (nextLocale: string, options?: { reload?: boolean }) => {
      const normalized = normalizeToLocaleCode(nextLocale)
      if (options?.reload) {
        switchLocaleCookie(normalized, { reload: true })
        return normalized
      }
      setLocale(normalized)
      try {
        router.refresh()
      } catch {
        // Ignore outside mounted Next App Router (e.g. unit tests)
      }
      return normalized
    },
    [setLocale, router],
  )

  const urls = useMemo(
    () => buildExtendedPageUrls(pageUrlsCtx, appSettings),
    [pageUrlsCtx, appSettings],
  )

  const navigate = useCallback(
    (target: keyof ExtendedPageUrls | (string & {}), options?: { replace?: boolean }) => {
      const resolved =
        target in urls ? urls[target as keyof ExtendedPageUrls] : String(target)
      if (options?.replace) {
        router.replace(resolved)
      } else {
        router.push(resolved)
      }
    },
    [router, urls],
  )

  const detailUrl = useCallback(
    (collection: string, docOrSlug: string | Record<string, any>) =>
      resolveDetailUrl({
        collection,
        docOrSlug,
        urls,
        templateSlugFields: appSettings?.templateSlugFields,
      }),
    [urls, appSettings?.templateSlugFields],
  )

  // Currency adapter works cleanly even if rendered outside CurrencyProvider
  const activeCurrency = currencyCtx?.currency || localeCtx.currency || appSettings?.defaultCurrency || 'USD'
  const setActiveCurrency = currencyCtx?.setCurrency || localeCtx.setCurrency
  const defaultCurrency = currencyCtx?.defaultCurrency || appSettings?.defaultCurrency || 'USD'
  const supportedCurrencies =
    currencyCtx?.supportedCurrencies || appSettings?.supportedCurrencies || [defaultCurrency]
  const conversionMode = currencyCtx?.conversionMode || appSettings?.currencyConversionMode || 'manual'
  const fxRates = currencyCtx?.rates || appSettings?.rates || {}

  const resolvePrice = useCallback(
    (itemOrAmount: unknown, options?: Parameters<typeof resolveItemPrice>[1]) => {
      if (currencyCtx) {
        return currencyCtx.resolvePrice(itemOrAmount, options)
      }
      return resolveItemPrice(itemOrAmount, {
        targetCurrency: activeCurrency,
        baseCurrency: defaultCurrency,
        conversionMode: conversionMode as any,
        rates: fxRates,
        ...options,
      })
    },
    [currencyCtx, activeCurrency, defaultCurrency, conversionMode, fxRates],
  )

  const formatPrice = useCallback(
    (itemOrAmount: unknown, options?: Parameters<typeof resolveItemPrice>[1] & { isSmallestUnit?: boolean }) => {
      if (currencyCtx) {
        return currencyCtx.formatPrice(itemOrAmount, options)
      }
      if (typeof itemOrAmount === 'number') {
        return formatAmount(
          options?.isSmallestUnit ? Math.round(itemOrAmount) : Math.round(itemOrAmount * 100),
          options?.targetCurrency || activeCurrency,
          locale,
        )
      }
      const res = resolvePrice(itemOrAmount, options)
      return res.formatted
    },
    [currencyCtx, activeCurrency, locale, resolvePrice],
  )

  const proceedToCheckout = useCallback(
    async (explicitItems?: CartItem[]) => {
      const itemsToCheckout = explicitItems ?? cartCtx.items
      if (!itemsToCheckout || itemsToCheckout.length === 0) return

      const payload = buildCartCheckoutPayload(itemsToCheckout, activeCurrency)
      const includesShipping = itemsToCheckout.some(
        (item) => item.shippable === true || item.requiresShipping === true,
      )
      const productTypes: Array<'physical' | 'digital' | 'service'> = [
        includesShipping ? 'physical' : 'digital',
      ]

      let taxes: any[] = []
      try {
        const taxRes = await asaasClient.commerce.getCheckoutTaxes({
          productTypes,
          includesShipping,
        })
        if (taxRes?.success && taxRes.data?.taxes) {
          taxes = taxRes.data.taxes
        }
      } catch {
        taxes = []
      }

      if (checkoutCtx) {
        checkoutCtx.replaceCartItems(payload.checkoutItems)
        checkoutCtx.startCheckout({
          ...payload.checkoutData,
          taxes,
        })
      }

      cartCtx.closeDrawer()
      router.push(urls.checkout)
    },
    [cartCtx, checkoutCtx, activeCurrency, router, urls.checkout],
  )

  const editableProps = useCallback(
    (pageId: string | undefined | null, blockId: string | undefined | null, field: string): AsaasEditableFieldProps => ({
      pageId: pageId || '',
      blockId: blockId || '',
      field,
      locale,
    }),
    [locale],
  )

  const featureFlags = useMemo(
    () => ({
      ecommerceEnabled: appSettings?.enableEcommerce !== false,
      bookingsEnabled:
        appSettings?.enableEcommerce !== false && appSettings?.enableBookings !== false,
      gamificationEnabled: Boolean(appSettings?.enableGamification),
      analyticsEnabled: Boolean(appSettings?.enableAnalyticsDashboard),
      liveVisitorsEnabled: Boolean(appSettings?.enableLiveVisitors),
      maintenanceMode: Boolean(appSettings?.maintenanceMode),
    }),
    [appSettings],
  )

  const user = sessionResult?.data?.user ?? null

  return useMemo(
    () => ({
      /** Imperative backend client covering collections, globals, bookings, commerce, social, etc. */
      api: asaasClient,

      /** Localization & RTL/LTR direction */
      i18n: {
        locale,
        dir,
        isRtl: dir === 'rtl',
        availableLocales,
        t,
        switchLocale,
        dateFormat,
        formatDate,
        localizeText: (value: unknown) => localizeText(value, locale),
      },

      /** Semantic theme tokens, Light/Dark mode, and active CMS palette */
      theme: {
        mode: themeCtx.themeMode ?? 'light',
        isDark: themeCtx.isDark,
        toggle: themeCtx.toggleTheme,
        setMode: themeCtx.setThemeMode,
        headerTheme: headerThemeCtx.headerTheme ?? null,
        setHeaderTheme: headerThemeCtx.setHeaderTheme,
        palette: themeCtx.palette,
        buttons: themeCtx.buttons,
        typography: themeCtx.typography,
        light: themeCtx.light,
        dark: themeCtx.dark,
        tokens: ASAAS_THEME_TOKENS,
        sectionBg: getSectionBgClass,
      },

      /** Multi-currency resolution & formatting matching the Money Contract */
      currency: {
        code: activeCurrency,
        defaultCurrency,
        supported: supportedCurrencies,
        conversionMode,
        rates: fxRates,
        set: setActiveCurrency,
        resolve: resolvePrice,
        format: formatPrice,
      },

      /** Sanitized Website Settings, Auth Settings, Payment Settings & module toggles */
      settings: {
        site: appSettings ?? null,
        auth: authSettings ?? null,
        payments: paymentSettingsCtx?.settings ?? null,
        enabledPaymentMethods: paymentSettingsCtx?.enabledMethods ?? [],
        hasPaymentMethod: paymentSettingsCtx?.hasPaymentMethod ?? false,
        stripeReady: paymentSettingsCtx?.stripeReady ?? false,
        features: featureFlags,
      },

      /** Dynamic CMS route slugs from Website Settings & navigation helpers */
      routing: {
        pathname,
        urls,
        detailUrl,
        navigate,
        refresh: () => router.refresh(),
        back: () => router.back(),
        redirectAfterLogin,
      },

      /** Current Better Auth user & helpers */
      auth: {
        user,
        session: sessionResult?.data ?? null,
        isAuthenticated: Boolean(user),
        isPending: Boolean(sessionResult?.isPending),
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        resetPassword,
        sendVerificationEmail,
        emailOtp,
        phoneNumber,
        twoFactor,
        refetch: sessionResult?.refetch,
      },

      /** Reactive shopping cart + Checkout handoff */
      cart: {
        ...cartCtx,
        checkout: checkoutCtx,
        proceedToCheckout,
      },

      /** Frontend Visual Inline Editor state & field helpers */
      editor: {
        canEdit: Boolean(frontendEditCtx.canEdit),
        editModeActive: Boolean(frontendEditCtx.editModeActive),
        isEditModeActive: Boolean(
          frontendEditCtx.editModeActive || frontendEditCtx.isEditModeActive,
        ),
        isActive: Boolean(
          frontendEditCtx.canEdit &&
            (frontendEditCtx.editModeActive || frontendEditCtx.isEditModeActive),
        ),
        user: (frontendEditCtx.user ?? null) as {
          id: string
          roles: string[]
          email?: string
        } | null,
        toggleEditMode: frontendEditCtx.toggleEditMode,
        editableProps,
      },

      /** Underlying template document on `/products/[slug]`, `/services/[slug]`, `/posts/[slug]`, etc. */
      page: {
        document: pageDocument,
      },
    }),
    [
      locale,
      dir,
      availableLocales,
      t,
      switchLocale,
      dateFormat,
      formatDate,
      themeCtx,
      headerThemeCtx,
      activeCurrency,
      defaultCurrency,
      supportedCurrencies,
      conversionMode,
      fxRates,
      setActiveCurrency,
      resolvePrice,
      formatPrice,
      appSettings,
      authSettings,
      paymentSettingsCtx,
      featureFlags,
      pathname,
      urls,
      detailUrl,
      navigate,
      router,
      redirectAfterLogin,
      user,
      sessionResult,
      cartCtx,
      checkoutCtx,
      proceedToCheckout,
      frontendEditCtx,
      editableProps,
      pageDocument,
    ],
  )
}

export type UseAsaasReturn = ReturnType<typeof useAsaas>
