import type { GlobalConfig, Option, FieldAccess, Field, TextField } from 'payload'
import { revalidateSettings } from './hooks/revalidateSettings'
import { encryptSettingsFields, decryptSettingsFields } from './hooks/encryptFields'
import {
  coerceStringArray,
  hydrateSettingsCurrenciesAfterRead,
  syncSettingsCurrenciesBeforeValidate,
  validateStaticRatesRows,
} from './hooks/syncCurrencies'
import {
  telephoneField,
  countryField,
  adminOrEditor,
  iconField,
  pasteTextField,
  validateUrl,
  validateTextLength,
} from '@/core'
import {
  hydrateSocialLinksAfterRead,
  normalizeSocialLinksBeforeValidate,
} from './normalizeSocialLinks'
import { timezoneOptions, DEFAULT_TIMEZONE } from '@/core/static/timezones'
import { settingsLocales } from './config.locales'
import { getRoleChecks } from '@/auth/roleChecks'
import { currencySelectOptions, CURRENCY_OPTIONS } from '@/core/static/currencies'

/**
 * Helper to construct page slug fields with real-time existence validation badge and messages
 */
const createSlugField = ({
  name,
  label,
  defaultValue,
  width = '50%',
  description,
  readOnly = false,
  hooks,
}: {
  name: string
  label: any
  defaultValue: string
  width?: string
  description?: any
  readOnly?: boolean
  hooks?: TextField['hooks']
}): Field =>
  ({
    name,
    type: 'text',
    label,
    defaultValue,
    hooks,
    admin: {
      width,
      description,
      readOnly,
      components: {
        afterInput: ['@bunyaan/asaas/admin/PageSlugStatus#PageSlugStatus'],
      },
    },
  }) as Field

/**
 * Mirrors the schema default in `payload-config/plugins/payloadOfficial.ts` so a
 * fresh install seeds the currency from the environment rather than a hardcoded code.
 */
const envDefaultCurrency = (
  process.env['ASAAS_DEFAULT_CURRENCY'] ||
  process.env['DEFAULT_CURRENCY'] ||
  'GBP'
).toUpperCase()

const onlyAdminFieldAccess: FieldAccess = ({ req }) => {
  if (!req.user) return false
  return Boolean(getRoleChecks().isAdmin(req.user))
}

import {
  getLanguageSelectOptions,
  registerLocales,
  type LocaleConfig,
} from '../../../core/utils/localeRegistry'

export const getActiveLanguageOptions = (extraLocales?: (string | LocaleConfig)[]): Option[] => {
  if (extraLocales && extraLocales.length > 0) {
    registerLocales(extraLocales)
  }
  return getLanguageSelectOptions() as Option[]
}

export const languageOptions: Option[] = getActiveLanguageOptions()

/**
 * Currency options for the settings selects.
 *
 * Derived from the canonical currency registry (`core/static/currencies.ts`, 31 currencies)
 * instead of a hardcoded list — see `docs/money-contract.md` §2 and §7.
 *
 * Values are **lowercase** because the legacy `settings.currencies` field persists them that
 * way (`getActiveCurrencyFromPayload` uppercases on read). The new `defaultCurrency` field
 * uses {@link CURRENCY_OPTIONS}, which stores **uppercase** ISO codes.
 */
export const currencyOptions: Option[] = currencySelectOptions as Option[]

export function buildSettingsGlobal(extraLocales?: (string | LocaleConfig)[]): GlobalConfig {
  return {
    slug: 'settings',
    label: settingsLocales.labelWebsiteSettings,
    admin: {
      group: settingsLocales.groupGlobals,
    },
    access: {
      read: () => true,
      update: ({ req }) => Boolean(adminOrEditor({ req })),
    },
    fields: [
      {
        type: 'tabs',
        tabs: [
          {
            label: settingsLocales.labelIdentity,
            fields: [
              {
                name: 'logo',
                label: settingsLocales.labelLogo,
                type: 'upload',
                relationTo: 'page-media',
                admin: {
                  description: settingsLocales.descriptionTheSiteLogoUsedI,
                },
              },
              {
                name: 'darkLogo',
                label: settingsLocales.labelDarkLogo,
                type: 'upload',
                relationTo: 'page-media',
                admin: {
                  description: settingsLocales.descriptionOptional_TheSiteL,
                },
              },
              {
                name: 'siteName',
                label: settingsLocales.labelSiteName,
                type: 'text',
                localized: true,
                maxLength: 100,
                validate: validateTextLength(100, 1, 'Site Name'),
                defaultValue: 'Asaas Foundation',
                admin: {
                  description: settingsLocales.descriptionDisplayedNextToTh,
                },
              },
              {
                name: 'faviconUpload',
                type: 'ui',
                admin: {
                  components: {
                    Field: '@bunyaan/asaas/admin/FaviconUploader#FaviconUploader',
                  },
                },
              },
              {
                name: 'faviconUpdatedAt',
                type: 'number',
                admin: {
                  hidden: true,
                },
              },
            ],
          },
          {
            label: settingsLocales.labelOpenGraph,
            fields: [
              {
                name: 'ogImage',
                label: settingsLocales.labelOgImage,
                type: 'upload',
                relationTo: 'page-media',
                admin: {
                  description: settingsLocales.descriptionTheDefaultImageUs,
                },
              },
              {
                name: 'ogTitle',
                label: settingsLocales.labelOgTitle,
                type: 'text',
                localized: true,
                maxLength: 120,
                validate: validateTextLength(120, 0, 'OG Title'),
                defaultValue: 'Asaas Foundation',
                admin: {
                  description: settingsLocales.descriptionTheDefaultTitleUs,
                },
              },
              {
                name: 'ogDescription',
                label: settingsLocales.labelOgDescription,
                type: 'textarea',
                localized: true,
                maxLength: 500,
                validate: validateTextLength(500, 0, 'OG Description'),
                defaultValue:
                  'A modern, high-performance website template built with Next.js and Payload CMS by Bunyaan Technologies.',
                admin: {
                  description: settingsLocales.descriptionTheDefaultDescript,
                },
              },
            ],
          },
          {
            label: settingsLocales.labelSiteStatus,
            fields: [
              {
                name: 'maintenanceMode',
                type: 'checkbox',
                label: settingsLocales.labelMaintenanceMode,
                defaultValue: false,
                admin: {
                  description: settingsLocales.descriptionEnableThisToShow,
                },
              },
              {
                name: 'maintenancePage',
                label: settingsLocales.labelMaintenancePage,
                type: 'relationship',
                relationTo: 'pages',
                required: true,
                admin: {
                  description: settingsLocales.descriptionTheMaintenancePage,
                  condition: (_, siblingData) => siblingData?.maintenanceMode === true,
                },
              },
              {
                name: 'announcementInterval',
                type: 'number',
                label: settingsLocales.labelAnnouncementInterval,
                defaultValue: 8,
                admin: {
                  description: settingsLocales.descriptionTimeToWaitBefore,
                },
              },
              {
                name: 'enableAnalyticsDashboard',
                label: settingsLocales.labelEnableAnalyticsDashboard,
                type: 'checkbox',
                defaultValue: true,
                admin: {
                  description: settingsLocales.descriptionIfDisabled_TheAna,
                },
              },
              {
                name: 'enableLiveVisitors',
                label: settingsLocales.labelEnableLiveVisitors,
                type: 'checkbox',
                defaultValue: true,
                admin: {
                  description: settingsLocales.descriptionIfDisabled_LiveVisitors,
                },
              },
              {
                name: 'sitemapGenerator',
                type: 'ui',
                admin: {
                  components: {
                    Field:
                      '@bunyaan/asaas/admin/GenerateSitemapButton.client#GenerateSitemapButton',
                  },
                },
              },
              {
                name: 'enableGamification',
                label: settingsLocales.labelEnableGamification,
                type: 'checkbox',
                defaultValue: true,
                admin: {
                  description: settingsLocales.descriptionIfDisabled_AllGam,
                },
              },
              {
                name: 'enableEcommerce',
                label: settingsLocales.labelEnableEcommerce,
                type: 'checkbox',
                defaultValue: true,
                admin: {
                  description: settingsLocales.descriptionIfDisabled_Ecommerce,
                },
              },
              {
                name: 'enableBookings',
                label: settingsLocales.labelEnableBookings,
                type: 'checkbox',
                defaultValue: true,
                admin: {
                  condition: (data, siblingData) => {
                    const isEcommerce = siblingData?.enableEcommerce ?? data?.enableEcommerce
                    return isEcommerce !== false
                  },
                  description: settingsLocales.descriptionIfDisabled_Bookings,
                },
                validate: (value: any, { siblingData, data, req }: any) => {
                  const isEcommerce = siblingData?.enableEcommerce ?? data?.enableEcommerce
                  if (value && isEcommerce === false) {
                    const locale = req?.locale === 'ar' ? 'ar' : 'en'
                    return settingsLocales.validationBookingRequiresEcommerce[locale]
                  }
                  return true
                },
              },
              {
                name: 'seedSampleContent',
                type: 'ui',
                admin: {
                  components: {
                    Field: '@bunyaan/asaas/admin/SeedContentButtons.client#SeedContentButtons',
                  },
                },
              },
            ],
          },
          {
            label: settingsLocales.labelPageSlugs,
            description: settingsLocales.descriptionPageSlugs,
            fields: [
              {
                name: 'seedPagesAction',
                type: 'ui',
                admin: {
                  components: {
                    Field: '@bunyaan/asaas/admin/SeedPagesButton.client#SeedPagesButton',
                  },
                },
              },
              // ── 1. Core Website, Content & Legal ───────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugCoreContent,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugCoreContent,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'homeSlug',
                        label: settingsLocales.labelHomeSlug,
                        defaultValue: 'home',
                        description: settingsLocales.descriptionHomeSlug,
                        readOnly: true,
                        width: '33%',
                        hooks: {
                          beforeValidate: [() => 'home'],
                        },
                      }),
                      createSlugField({
                        name: 'postsSlug',
                        label: settingsLocales.labelPostsSlug,
                        defaultValue: 'posts',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'searchSlug',
                        label: settingsLocales.labelSearchSlug,
                        defaultValue: 'search',
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'contactSlug',
                        label: settingsLocales.labelContactSlug,
                        defaultValue: 'contact',
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'faqSlug',
                        label: settingsLocales.labelFaqSlug,
                        defaultValue: 'faq',
                        width: '50%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'termsSlug',
                        label: settingsLocales.labelTermsSlug,
                        defaultValue: 'terms',
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'privacySlug',
                        label: settingsLocales.labelPrivacySlug,
                        defaultValue: 'privacy',
                        width: '50%',
                      }),
                    ],
                  },
                ],
              },
              // ── 2. Authentication & Two-Factor Security ────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugAuth,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugAuth,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'loginSlug',
                        label: settingsLocales.labelLoginSlug,
                        defaultValue: 'login',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'registerSlug',
                        label: settingsLocales.labelRegisterSlug,
                        defaultValue: 'register',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'forgotPasswordSlug',
                        label: settingsLocales.labelForgotPasswordSlug,
                        defaultValue: 'forgot-password',
                        description: settingsLocales.descriptionForgotPasswordSlug,
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'passwordResetSlug',
                        label: settingsLocales.labelPasswordResetSlug,
                        defaultValue: 'password-reset',
                        description: settingsLocales.descriptionPasswordResetSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'twoFactorSlug',
                        label: settingsLocales.labelTwoFactorSlug,
                        defaultValue: 'two-factor',
                        description: settingsLocales.descriptionTwoFactorSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'twoFactorSetupSlug',
                        label: settingsLocales.labelTwoFactorSetupSlug,
                        defaultValue: 'two-factor/setup',
                        description: settingsLocales.descriptionTwoFactorSetupSlug,
                        width: '33%',
                      }),
                    ],
                  },
                ],
              },
              // ── 3. Accounts & User Area ────────────────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugAccounts,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugAccounts,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'accountSlug',
                        label: settingsLocales.labelAccountSlug,
                        defaultValue: 'my-account',
                        description: settingsLocales.descriptionAccountSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'profileSlug',
                        label: settingsLocales.labelProfileSlug,
                        defaultValue: 'my-profile',
                        description: settingsLocales.descriptionProfileSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'publicProfileSlug',
                        label: settingsLocales.labelPublicProfileSlug,
                        defaultValue: 'u',
                        description: settingsLocales.descriptionPublicProfileSlug,
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'addressesSlug',
                        label: settingsLocales.labelAddressesSlug,
                        defaultValue: 'addresses',
                        description: settingsLocales.descriptionAddressesSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'notificationsSlug',
                        label: settingsLocales.labelNotificationsSlug,
                        defaultValue: 'notifications',
                        description: settingsLocales.descriptionNotificationsSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'securitySlug',
                        label: settingsLocales.labelSecuritySlug,
                        defaultValue: 'security',
                        description: settingsLocales.descriptionSecuritySlug,
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'reviewsSlug',
                        label: settingsLocales.labelReviewsSlug,
                        defaultValue: 'reviews',
                        description: settingsLocales.descriptionReviewsSlug,
                        width: '33%',
                      }),
                    ],
                  },
                ],
              },
              // ── 4. eCommerce & Orders ──────────────────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugEcommerce,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugEcommerce,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'productsSlug',
                        label: settingsLocales.labelProductsSlug,
                        defaultValue: 'products',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'cartSlug',
                        label: settingsLocales.labelCartSlug,
                        defaultValue: 'cart',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'checkoutSlug',
                        label: settingsLocales.labelCheckoutSlug,
                        defaultValue: 'checkout',
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'orderConfirmationSlug',
                        label: settingsLocales.labelOrderConfirmationSlug,
                        defaultValue: 'order-confirmation',
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'ordersSlug',
                        label: settingsLocales.labelOrdersSlug,
                        defaultValue: 'orders',
                        description: settingsLocales.descriptionOrdersSlug,
                        width: '33%',
                      }),
                      createSlugField({
                        name: 'orderDetailSlug',
                        label: settingsLocales.labelOrderDetailSlug,
                        defaultValue: 'my-order-detail',
                        description: settingsLocales.descriptionOrderDetailSlug,
                        width: '33%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'favouritesSlug',
                        label: settingsLocales.labelFavouritesSlug,
                        defaultValue: 'favourites',
                        description: settingsLocales.descriptionFavouritesSlug,
                        width: '33%',
                      }),
                    ],
                  },
                ],
              },
              // ── 5. Bookings & Services ─────────────────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugBookings,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugBookings,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'servicesSlug',
                        label: settingsLocales.labelServicesSlug,
                        defaultValue: 'services',
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'bookingSlug',
                        label: settingsLocales.labelBookingSlug,
                        defaultValue: 'booking',
                        width: '50%',
                      }),
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'bookingsSlug',
                        label: settingsLocales.labelBookingsSlug,
                        defaultValue: 'bookings',
                        description: settingsLocales.descriptionBookingsSlug,
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'bookingDetailSlug',
                        label: settingsLocales.labelBookingDetailSlug,
                        defaultValue: 'my-booking-detail',
                        description: settingsLocales.descriptionBookingDetailSlug,
                        width: '50%',
                      }),
                    ],
                  },
                ],
              },
              // ── 6. Engagement & Marketing ──────────────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugEngagement,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugEngagement,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'submitTestimonialSlug',
                        label: settingsLocales.labelSubmitTestimonialSlug,
                        defaultValue: 'submit-testimonial',
                        description: settingsLocales.descriptionSubmitTestimonialSlug,
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'newsletterUnsubscribeSlug',
                        label: settingsLocales.labelNewsletterUnsubscribeSlug,
                        defaultValue: 'newsletter/unsubscribe',
                        description: settingsLocales.descriptionNewsletterUnsubscribeSlug,
                        width: '50%',
                      }),
                    ],
                  },
                ],
              },
              // ── 7. System & Error Pages ────────────────────────────────────────
              {
                type: 'collapsible',
                label: settingsLocales.groupSlugSystem,
                admin: {
                  initCollapsed: false,
                  description: settingsLocales.descriptionSlugSystem,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      createSlugField({
                        name: 'notFoundSlug',
                        label: settingsLocales.labelNotFoundSlug,
                        defaultValue: '404',
                        width: '50%',
                      }),
                      createSlugField({
                        name: 'offlineSlug',
                        label: settingsLocales.labelOfflineSlug,
                        defaultValue: 'offline',
                        width: '50%',
                      }),
                    ],
                  },
                ],
              },
            ],
          },
          {
            label: settingsLocales.labelLocales__Currencies,
            fields: [
              {
                name: 'languages',
                label: settingsLocales.labelLanguages,
                type: 'select',
                options: getActiveLanguageOptions(extraLocales),
                defaultValue: ['en'],
                hasMany: true,
                admin: {
                  description: settingsLocales.descriptionSelectTheLanguages,
                },
              },
              countryField({
                name: 'defaultCountry',
                label: settingsLocales.labelDefaultCountry,
                overrides: {
                  defaultValue: 'united_kingdom',
                  admin: {
                    description: settingsLocales.descriptionDefaultCountry,
                  },
                },
              }),
              {
                name: 'timezone',
                label: settingsLocales.labelTimezone,
                type: 'select',
                defaultValue: DEFAULT_TIMEZONE,
                options: timezoneOptions,
                admin: {
                  description: settingsLocales.descriptionTimezone,
                },
              },
              {
                name: 'defaultCurrency',
                label: settingsLocales.labelDefaultCurrency,
                type: 'select',
                required: true,
                // Uppercase ISO code — the canonical form used by the currency engine.
                options: CURRENCY_OPTIONS as Option[],
                defaultValue: envDefaultCurrency,
                admin: {
                  description: settingsLocales.descriptionDefaultCurrency,
                },
              },
              {
                name: 'supportedCurrencies',
                label: settingsLocales.labelSupportedCurrencies,
                type: 'select',
                hasMany: true,
                options: CURRENCY_OPTIONS as Option[],
                defaultValue: [envDefaultCurrency],
                admin: {
                  description: settingsLocales.descriptionSupportedCurrencies,
                },
              },
              {
                name: 'currencies',
                label: settingsLocales.labelCurrencies,
                type: 'select',
                options: [...currencyOptions],
                defaultValue: [envDefaultCurrency.toLowerCase()],
                hasMany: true,
                admin: {
                  // Kept synchronized bidirectionally with `supportedCurrencies` for backward compatibility.
                  hidden: true,
                  description: settingsLocales.descriptionSelectTheCurrencie,
                },
              },
              {
                name: 'currencyConversionMode',
                label: settingsLocales.labelCurrencyConversionMode,
                type: 'select',
                defaultValue: 'manual',
                options: [
                  { label: settingsLocales.optionConversionManual, value: 'manual' },
                  { label: settingsLocales.optionConversionStaticRates, value: 'static_rates' },
                  { label: settingsLocales.optionConversionLiveApi, value: 'live_api' },
                ],
                admin: {
                  description: settingsLocales.descriptionCurrencyConversionMode,
                },
              },
              {
                name: 'staticRates',
                label: settingsLocales.labelStaticRates,
                type: 'array',
                validate: validateStaticRatesRows as any,
                admin: {
                  condition: (_, siblingData) =>
                    siblingData?.currencyConversionMode === 'static_rates',
                  description: settingsLocales.descriptionStaticRates,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      {
                        name: 'currency',
                        label: settingsLocales.labelStaticRateCurrency,
                        type: 'select',
                        options: CURRENCY_OPTIONS as Option[],
                        required: true,
                        admin: { width: '50%' },
                      },
                      {
                        name: 'rate',
                        label: settingsLocales.labelStaticRateMultiplier,
                        type: 'number',
                        required: true,
                        min: 0.000001,
                        admin: {
                          width: '50%',
                          step: 0.0001,
                          description: settingsLocales.descriptionStaticRateMultiplier,
                        },
                      },
                    ],
                  },
                ],
              },
              {
                name: 'fxApiConfig',
                label: settingsLocales.labelFxApiConfig,
                type: 'group',
                admin: {
                  condition: (_, siblingData) => siblingData?.currencyConversionMode === 'live_api',
                  description: settingsLocales.descriptionFxApiConfig,
                },
                fields: [
                  {
                    name: 'provider',
                    label: settingsLocales.labelFxProvider,
                    type: 'select',
                    defaultValue: 'frankfurter',
                    options: [
                      {
                        label: settingsLocales.optionFxProviderFrankfurter,
                        value: 'frankfurter',
                      },
                      {
                        label: settingsLocales.optionFxProviderOpenExchangeRates,
                        value: 'open_exchange_rates',
                      },
                      {
                        label: settingsLocales.optionFxProviderExchangeRateApi,
                        value: 'exchange_rate_api',
                      },
                      {
                        label: settingsLocales.optionFxProviderCustom,
                        value: 'custom',
                      },
                    ],
                    admin: {
                      description: settingsLocales.descriptionFxProvider,
                    },
                  },
                  {
                    name: 'apiKey',
                    label: settingsLocales.labelFxApiKey,
                    type: 'text',
                    access: {
                      read: onlyAdminFieldAccess,
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      condition: (_, siblingData, { user }) =>
                        Boolean(getRoleChecks().isAdmin(user)) &&
                        (siblingData?.provider === 'open_exchange_rates' ||
                          siblingData?.provider === 'exchange_rate_api' ||
                          siblingData?.provider === 'custom'),
                      description: settingsLocales.descriptionFxApiKey,
                    },
                  },
                  {
                    name: 'customEndpoint',
                    label: settingsLocales.labelFxCustomEndpoint,
                    type: 'text',
                    admin: {
                      condition: (_, siblingData) => siblingData?.provider === 'custom',
                      placeholder: 'https://api.exchangerate-api.com/v4/latest/{BASE}',
                      description: settingsLocales.descriptionFxCustomEndpoint,
                    },
                  },
                  {
                    type: 'row',
                    fields: [
                      {
                        name: 'fxSpreadPercent',
                        label: settingsLocales.labelFxSpreadPercent,
                        type: 'number',
                        defaultValue: 2.0,
                        min: 0,
                        max: 100,
                        admin: {
                          width: '50%',
                          step: 0.1,
                          description: settingsLocales.descriptionFxSpreadPercent,
                        },
                      },
                      {
                        name: 'cacheTtlHours',
                        label: settingsLocales.labelFxCacheTtlHours,
                        type: 'number',
                        defaultValue: 6,
                        min: 0.25,
                        max: 168,
                        admin: {
                          width: '50%',
                          step: 1,
                          description: settingsLocales.descriptionFxCacheTtlHours,
                        },
                      },
                    ],
                  },
                  {
                    type: 'row',
                    fields: [
                      {
                        name: 'lastFetchedAt',
                        label: settingsLocales.labelFxLastFetchedAt,
                        type: 'date',
                        access: {
                          update: onlyAdminFieldAccess,
                        },
                        admin: {
                          width: '50%',
                          readOnly: true,
                          description: settingsLocales.descriptionFxLastFetchedAt,
                        },
                      },
                      {
                        name: 'rateCount',
                        label: settingsLocales.labelFxRateCount,
                        type: 'number',
                        access: {
                          update: onlyAdminFieldAccess,
                        },
                        admin: {
                          width: '50%',
                          readOnly: true,
                          description: settingsLocales.descriptionFxRateCount,
                        },
                      },
                    ],
                  },
                  {
                    name: 'lastSyncError',
                    label: settingsLocales.labelFxLastSyncError,
                    type: 'text',
                    access: {
                      read: onlyAdminFieldAccess,
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      condition: (_, __, { user }) => Boolean(getRoleChecks().isAdmin(user)),
                      readOnly: true,
                      description: settingsLocales.descriptionFxLastSyncError,
                    },
                  },
                  {
                    name: 'cachedBaseCurrency',
                    label: settingsLocales.labelFxCachedBaseCurrency,
                    type: 'text',
                    access: {
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      hidden: true,
                      readOnly: true,
                    },
                  },
                  {
                    name: 'cachedRates',
                    label: settingsLocales.labelFxCachedRates,
                    type: 'json',
                    access: {
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      hidden: true,
                      readOnly: true,
                    },
                  },
                ],
              },
              {
                name: 'roundingMode',
                label: settingsLocales.labelRoundingMode,
                type: 'select',
                defaultValue: 'roundTo99',
                options: [
                  { label: settingsLocales.optionRoundingNone, value: 'none' },
                  { label: settingsLocales.optionRoundingNearestUnit, value: 'nearestUnit' },
                  { label: settingsLocales.optionRounding99, value: 'roundTo99' },
                  { label: settingsLocales.optionRounding95, value: 'roundTo95' },
                  { label: settingsLocales.optionRoundingNearestInteger, value: 'nearestInteger' },
                ],
                admin: {
                  description: settingsLocales.descriptionRoundingMode,
                },
              },
            ],
          },
          {
            label: settingsLocales.labelContactInfo,
            fields: [
              ...telephoneField({
                name: 'phone',
                label: 'Primary Phone',
              }),

              {
                name: 'email',
                type: 'text',
                label: 'Primary Email',
              },
              ...telephoneField({
                name: 'whatsapp',
                label: 'WhatsApp Number',
                config: {
                  allowedTypes: 'mobile',
                },
                admin: {
                  description: 'Include country code (e.g., +966...)',
                },
              }),
              {
                name: 'address',
                type: 'textarea',
                label: 'Physical Address',
              },
            ],
          },
          {
            label: settingsLocales.labelSocialMedia,
            fields: [
              {
                name: 'socialLinks',
                label: settingsLocales.labelSocialLinks,
                type: 'array',
                admin: {
                  initCollapsed: true,
                  description: settingsLocales.descriptionSocialLinks,
                },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      {
                        name: 'name',
                        label: settingsLocales.labelSocialMediaName,
                        type: 'text',
                        required: true,
                        localized: true,
                        admin: {
                          width: '50%',
                          placeholder: settingsLocales.placeholderSocialMediaName,
                        },
                      },
                      pasteTextField({
                        name: 'url',
                        label: settingsLocales.labelSocialMediaUrl,
                        placeholder: settingsLocales.placeholderSocialMediaUrl,
                        required: true,
                        validate: validateUrl('URL'),
                        overrides: {
                          admin: {
                            width: '50%',
                          },
                        },
                      }),
                    ],
                  },
                  iconField({
                    name: 'icon',
                    label: settingsLocales.labelSocialMediaIcon,
                    description: settingsLocales.descriptionSocialMediaIcon,
                    placeholder: settingsLocales.placeholderSocialMediaIcon,
                  }),
                ],
              },
            ],
          },
          {
            label: settingsLocales.labelGoogleServices,
            fields: [
              {
                name: 'googleAnalyticsId',
                type: 'text',
                access: {
                  read: onlyAdminFieldAccess,
                  update: onlyAdminFieldAccess,
                },
                admin: {
                  condition: (_, __, { user }) => getRoleChecks().isAdmin(user),
                },
                label: settingsLocales.labelGoogleAnalyticsId,
              },
              {
                name: 'googleTagManagerId',
                type: 'text',
                access: {
                  read: onlyAdminFieldAccess,
                  update: onlyAdminFieldAccess,
                },
                admin: {
                  condition: (_, __, { user }) => getRoleChecks().isAdmin(user),
                },
                label: settingsLocales.labelGoogleTagManagerId,
              },
              {
                name: 'adsenseId',
                type: 'text',
                access: {
                  read: onlyAdminFieldAccess,
                  update: onlyAdminFieldAccess,
                },
                label: settingsLocales.labelAdsenseId,
                admin: {
                  condition: (_, __, { user }) => getRoleChecks().isAdmin(user),
                  description: settingsLocales.descriptionEnterYourPublisher,
                },
              },
              {
                name: 'recaptcha',
                type: 'group',
                label: settingsLocales.labelRecaptcha,
                access: {
                  read: onlyAdminFieldAccess,
                  update: onlyAdminFieldAccess,
                },
                admin: {
                  condition: (_, __, { user }) => getRoleChecks().isAdmin(user),
                },
                fields: [
                  {
                    name: 'enabled',
                    type: 'checkbox',
                    label: settingsLocales.labelEnableRecaptcha,
                    defaultValue: false,
                    admin: {
                      description: settingsLocales.descriptionEnableRecaptcha,
                    },
                  },
                  {
                    name: 'projectId',
                    type: 'text',
                    label: settingsLocales.labelProjectId,
                    admin: {
                      condition: (_, siblingData) => siblingData?.enabled === true,
                    },
                  },
                  {
                    name: 'apiKey',
                    type: 'text',
                    label: settingsLocales.labelApiKey,
                    access: {
                      read: onlyAdminFieldAccess,
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      condition: (_, siblingData) => siblingData?.enabled === true,
                    },
                  },
                  {
                    name: 'siteKey',
                    type: 'text',
                    label: settingsLocales.labelSiteKey,
                    admin: {
                      condition: (_, siblingData) => siblingData?.enabled === true,
                    },
                  },
                ],
              },
              {
                name: 'cloudflareTurnstile',
                type: 'group',
                label: settingsLocales.labelCloudflareTurnstile,
                access: {
                  read: onlyAdminFieldAccess,
                  update: onlyAdminFieldAccess,
                },
                admin: {
                  condition: (_, __, { user }) => getRoleChecks().isAdmin(user),
                },
                fields: [
                  {
                    name: 'enabled',
                    type: 'checkbox',
                    label: settingsLocales.labelEnableTurnstile,
                    defaultValue: false,
                    admin: {
                      description: settingsLocales.descriptionEnableTurnstile,
                    },
                  },
                  {
                    name: 'siteKey',
                    type: 'text',
                    label: settingsLocales.labelTurnstileSiteKey,
                    admin: {
                      description: settingsLocales.descriptionTurnstileSiteKey,
                      condition: (_, siblingData) => siblingData?.enabled === true,
                    },
                  },
                  {
                    name: 'secretKey',
                    type: 'text',
                    label: settingsLocales.labelTurnstileSecretKey,
                    access: {
                      read: onlyAdminFieldAccess,
                      update: onlyAdminFieldAccess,
                    },
                    admin: {
                      description: settingsLocales.descriptionTurnstileSecretKey,
                      condition: (_, siblingData) => siblingData?.enabled === true,
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    hooks: {
      beforeChange: [encryptSettingsFields],
      beforeValidate: [
        ({ data, originalDoc }) => {
          if (!data) return data

          if ('languages' in data) {
            ;(data as Record<string, unknown>).languages = coerceStringArray(
              (data as Record<string, unknown>).languages,
            )
          }

          if ('socialLinks' in data) {
            normalizeSocialLinksBeforeValidate(data as Record<string, unknown>)
          }

          syncSettingsCurrenciesBeforeValidate(
            data as Record<string, unknown>,
            (originalDoc as Record<string, unknown> | undefined) ?? null,
            envDefaultCurrency,
          )

          if ((data as Record<string, unknown>).enableEcommerce === false) {
            ;(data as Record<string, unknown>).enableBookings = false
          }

          return data
        },
      ],
      afterRead: [
        decryptSettingsFields,
        ({ doc }) => {
          if (!doc) return doc

          if ('languages' in doc) {
            ;(doc as Record<string, unknown>).languages = coerceStringArray(
              (doc as Record<string, unknown>).languages,
            )
          }

          hydrateSocialLinksAfterRead(doc as Record<string, unknown>)
          hydrateSettingsCurrenciesAfterRead(doc as Record<string, unknown>, envDefaultCurrency)

          return doc
        },
      ],
      afterChange: [revalidateSettings],
    },
  }
}

export const Settings: GlobalConfig = buildSettingsGlobal()
