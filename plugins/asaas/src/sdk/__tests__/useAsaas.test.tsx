import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const { mockPush, mockRefresh } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: mockRefresh,
    back: vi.fn(),
  }),
  usePathname: () => '/services/deep-clean',
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({
    data: { user: { id: 'usr_1', email: 'noor@example.com', role: 'member' } },
    isPending: false,
    refetch: vi.fn(),
  }),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  sendVerificationEmail: vi.fn(),
  emailOtp: { sendVerificationOtp: vi.fn() },
  phoneNumber: { sendOtp: vi.fn() },
  twoFactor: { verifyTotp: vi.fn() },
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: true, isEditModeActive: true }),
  EditableText: ({ value }: any) => <span>{value}</span>,
  EditableImage: () => null,
  EditableBackground: ({ children }: any) => <div>{children}</div>,
  FrontendEditToolbar: () => null,
}))

import { AppSettingsProvider } from '@/essentials/providers/AppSettings.provider'
import { CurrencyProvider } from '@/essentials/providers/Currency.provider'
import { LocaleProvider } from '@/essentials/providers/Locale.provider'
import { ThemeProvider } from '@/theme/providers/Theme.provider'
import { PageUrlsContext } from '@/core/hooks/usePageUrls'
import { PageDocumentProvider } from '@/essentials/providers/PageDocument.client'
import { useAsaas, type UseAsaasReturn } from '../hooks/useAsaas'

function Probe({ onRender }: { onRender: (ctx: UseAsaasReturn) => void }) {
  const ctx = useAsaas()
  onRender(ctx)
  return <div dir={ctx.i18n.dir}>{ctx.currency.code}</div>
}

describe('useAsaas()', () => {
  it('works cleanly even when rendered standalone without providers', () => {
    let captured: UseAsaasReturn | null = null
    renderToStaticMarkup(<Probe onRender={(ctx) => (captured = ctx)} />)

    expect(captured).not.toBeNull()
    expect(captured!.i18n.locale).toBe('en')
    expect(captured!.theme.tokens.card).toContain('bg-card')
    expect(captured!.routing.urls.checkout).toBe('/checkout')
    expect(captured!.auth.isAuthenticated).toBe(true)
    expect(typeof captured!.auth.requestPasswordReset).toBe('function')
    expect(typeof captured!.auth.resetPassword).toBe('function')
    expect(typeof captured!.auth.sendVerificationEmail).toBe('function')
    expect(captured!.editor.isActive).toBe(true)
  })

  it('reads full platform providers, URL templates, theme tokens, and localization helpers', () => {
    let captured: UseAsaasReturn | null = null

    renderToStaticMarkup(
      <AppSettingsProvider
        settings={{
          siteName: 'Clinic Pro',
          languages: ['en', 'ar'],
          defaultCurrency: 'SAR',
          supportedCurrencies: ['SAR', 'USD'],
          productsSlug: 'store',
          servicesSlug: 'treatments',
          bookingSlug: 'book-now',
          templateSlugFields: { services: 'slug', products: 'id' },
        }}
      >
        <CurrencyProvider
          initialCurrency="SAR"
          defaultCurrency="SAR"
          supportedCurrencies={['SAR', 'USD']}
          conversionMode="manual"
        >
          <LocaleProvider initialLocale="ar" initialCurrency="SAR">
            <ThemeProvider>
              <PageUrlsContext.Provider
                value={{
                  home: '/',
                  signIn: '/login',
                  twoFactor: '/two-factor',
                  twoFactorSetup: '/two-factor/setup',
                  cart: '/cart',
                  checkout: '/checkout',
                  account: '/account',
                  accountOrders: '/account/orders',
                  accountAddresses: '/account/addresses',
                  accountNotifications: '/account/notifications',
                  accountSecurity: '/account/security',
                  accountBookings: '/account/bookings',
                  accountFavourites: '/account/favourites',
                  accountReviews: '/account/reviews',
                  accountGiftCards: '/account/gift-cards',
                  posts: '/articles',
                  products: '/store',
                  services: '/treatments',
                  search: '/search',
                  newsletterUnsubscribe: '/newsletter/unsubscribe',
                  publicProfile: '/u',
                  notFound: '/404',
                  offline: '/offline',
                }}
              >
                <PageDocumentProvider document={{ id: 'svc_5', slug: 'deep-clean', name: 'Deep Clean' }}>
                  <Probe onRender={(ctx) => (captured = ctx)} />
                </PageDocumentProvider>
              </PageUrlsContext.Provider>
            </ThemeProvider>
          </LocaleProvider>
        </CurrencyProvider>
      </AppSettingsProvider>,
    )

    expect(captured).not.toBeNull()
    expect(captured!.i18n.locale).toBe('ar')
    expect(captured!.i18n.isRtl).toBe(true)
    expect(captured!.i18n.availableLocales.map((l) => l.code)).toEqual(['en', 'ar'])
    expect(captured!.i18n.localizeText({ en: 'Hello', ar: 'مرحبا' })).toBe('مرحبا')

    expect(captured!.currency.code).toBe('SAR')
    expect(captured!.routing.urls.booking).toBe('/book-now')
    expect(captured!.routing.detailUrl('services', { id: 'svc_5', slug: 'deep-clean' })).toBe(
      '/treatments/deep-clean',
    )
    expect(captured!.routing.detailUrl('products', { id: 'prod_8', slug: 'serum' })).toBe(
      '/store/prod_8',
    )

    expect(captured!.page.document).toEqual({
      id: 'svc_5',
      slug: 'deep-clean',
      name: 'Deep Clean',
    })
    expect(captured!.theme.sectionBg(true)).toBe('bg-surface theme-alt-bg text-foreground')
    expect(captured!.editor.editableProps('page_1', 'blk_1', 'title')).toEqual({
      pageId: 'page_1',
      blockId: 'blk_1',
      field: 'title',
      locale: 'ar',
    })
  })
})
