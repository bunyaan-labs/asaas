import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const { mockAsaasState, mockBookingFlowState, mockCheckoutFlowState } = vi.hoisted(() => ({
  mockAsaasState: {
    current: null as any,
  },
  mockBookingFlowState: {
    current: null as any,
  },
  mockCheckoutFlowState: {
    current: null as any,
  },
}))

vi.mock('@bunyaan/asaas/sdk', () => ({
  useAsaas: () => mockAsaasState.current,
  useBookingFlow: () => mockBookingFlowState.current,
  useCheckoutFlow: () => mockCheckoutFlowState.current,
  PaymentMethodTabs: ({ amount, currency }: any) =>
    React.createElement('div', {
      'data-testid': 'mock-payment-tabs',
      'data-amount': amount,
      'data-currency': currency,
    }),
  EditableText: ({ value }: any) => React.createElement('span', null, value),
  EditableImage: ({ alt }: any) => React.createElement('img', { alt }),
  resolveButtonFieldProps: (btn: any, defaults: any) => ({ ...defaults, ...(btn || {}) }),
  resolveLink: (linkObj: any) => (linkObj?.url ? { href: linkObj.url, newTab: Boolean(linkObj.newTab) } : null),
  cn: (...inputs: any[]) => inputs.filter(Boolean).join(' '),
  getMediaUrl: (media: any) => (typeof media === 'string' ? media : media?.url || null),
  formatAmount: (amount: number, currency: string) =>
    `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`,
}))

vi.mock('@bunyaan/asaas/ui', () => ({
  AsaasButton: ({
    label,
    href,
    disabled,
    loading: _loading,
    icon: _icon,
    iconPosition: _iconPosition,
    ...rest
  }: any) =>
    href
      ? React.createElement('a', { href, ...rest }, label)
      : React.createElement('button', { type: 'button', disabled, ...rest }, label),
  AsaasIcon: ({ name }: any) => React.createElement('span', { 'data-icon': name }),
  Badge: ({ children }: any) => React.createElement('span', null, children),
  Calendar: () => React.createElement('div', { 'data-testid': 'mock-calendar' }),
  Input: (props: any) => React.createElement('input', props),
  Label: ({ children, ...props }: any) => React.createElement('label', props, children),
  Textarea: (props: any) => React.createElement('textarea', props),
  Skeleton: (props: any) => React.createElement('div', props),
}))

import { PlatformBookingBlock } from '../../src/blocks/platform-booking/config'
import { PlatformCheckoutBlock } from '../../src/blocks/platform-checkout/config'
import { demoExtraBlocks } from '../../src/blocks/config'
import { demoBlockComponents } from '../../src/blocks/components'
import { PlatformBookingBlockComponent } from '../../src/blocks/platform-booking/Component'
import { PlatformCheckoutBlockComponent } from '../../src/blocks/platform-checkout/Component'

function createMockAsaas(locale: 'en' | 'ar') {
  const isRtl = locale === 'ar'
  return {
    i18n: {
      locale,
      dir: isRtl ? 'rtl' : 'ltr',
      isRtl,
      localizeText: (val: any) => {
        if (!val) return ''
        if (typeof val === 'string') return val
        return val[locale] || val.en || val.ar || ''
      },
    },
    currency: {
      code: 'SAR',
      format: (amount: number) => `${(amount / 100).toFixed(2)} SAR`,
      resolve: () => ({ amount: 200, formatted: '200.00 SAR', available: true }),
    },
    theme: {
      sectionBg: (alt?: boolean) =>
        alt ? 'bg-surface theme-alt-bg text-foreground' : 'bg-background text-foreground',
      tokens: {
        card: 'bg-card text-card-foreground border border-border',
        badgeDestructive: 'bg-destructive/10 text-destructive border border-destructive/20',
      },
    },
    routing: {
      urls: {
        cart: '/cart',
        signIn: '/login',
      },
    },
    auth: {
      isAuthenticated: true,
    },
    editor: {
      isActive: false,
      editableProps: (pageId: string, blockId: string, field: string) => ({
        pageId,
        blockId,
        field,
        locale,
      }),
    },
    api: {
      bookings: {
        computePricing: () => ({
          mode: 'deposit',
          currency: 'SAR',
          currencyAvailable: true,
          isFree: false,
          isPayOnArrival: false,
          isDeposit: true,
          requiresOnlineCheckout: true,
          fullPrice: 200,
          fullPriceSmallest: 20000,
          depositAmount: 50,
          depositAmountSmallest: 5000,
          balanceDue: 150,
          balanceDueSmallest: 15000,
        }),
      },
    },
  }
}

describe('Platform Booking & Platform Checkout custom blocks (Asaas SDK Showcase)', () => {
  beforeEach(() => {
    mockAsaasState.current = createMockAsaas('en')

    mockBookingFlowState.current = {
      services: [
        {
          id: 'svc_1',
          name: { en: 'Executive Skin Assessment', ar: 'تقييم البشرة المتخصص' },
          duration: 45,
          paymentRequirement: 'deposit',
        },
      ],
      availableResources: [
        {
          id: 'res_1',
          name: { en: 'Dr. Layla Mansour', ar: 'د. ليلى منصور' },
        },
      ],
      loadingCatalog: false,
      selectedService: {
        id: 'svc_1',
        name: { en: 'Executive Skin Assessment', ar: 'تقييم البشرة المتخصص' },
        duration: 45,
      },
      selectedResource: null,
      selectedDate: new Date(Date.UTC(2026, 11, 20)),
      selectedTime: '10:30',
      displayedMonth: new Date(Date.UTC(2026, 11, 1)),
      monthAvailability: null,
      disabledDays: [],
      loadingSlots: false,
      periods: [
        {
          id: 'morning',
          label: { en: 'Morning', ar: 'الصباح' },
          slots: [
            {
              time: '10:30',
              formattedTime: '10:30 AM',
              status: 'available',
            },
          ],
        },
      ],
      customerInfo: {
        name: 'Tariq Hassan',
        email: 'tariq@example.com',
        phone: '+966500000000',
        guestsCount: 1,
        notes: '',
      },
      pricing: {
        mode: 'deposit',
        currency: 'SAR',
        currencyAvailable: true,
        isFree: false,
        isPayOnArrival: false,
        isDeposit: true,
        requiresOnlineCheckout: true,
        fullPrice: 200,
        fullPriceSmallest: 20000,
        depositAmount: 50,
        depositAmountSmallest: 5000,
        balanceDue: 150,
        balanceDueSmallest: 15000,
      },
      guestBookingDisabled: false,
      signInUrl: '/login?redirect=%2Fplatform-booking',
      submitting: false,
      error: null,
      selectService: vi.fn(),
      selectResource: vi.fn(),
      setSelectedDate: vi.fn(),
      setSelectedTime: vi.fn(),
      setDisplayedMonth: vi.fn(),
      updateCustomerInfo: vi.fn(),
      submit: vi.fn(),
    }

    mockCheckoutFlowState.current = {
      isHydrating: false,
      hasItems: true,
      error: null,
      cartItems: [
        {
          id: 'svc_1',
          collection: 'services',
          title: 'Executive Skin Assessment (Deposit)',
          price: 5000,
        },
      ],
      checkoutData: { currency: 'sar', taxes: [], isSubscription: false },
      isBookingCheckout: true,
      isDepositBooking: true,
      bookingMeta: {
        serviceId: 'svc_1',
        serviceName: 'Executive Skin Assessment',
        resourceName: 'Dr. Layla Mansour',
        startTime: '2026-12-20T10:30:00.000Z',
        endTime: '2026-12-20T11:15:00.000Z',
        duration: 45,
        guestsCount: 1,
        fullPriceSmallest: 20000,
        remainingBalanceSmallest: 15000,
      },
      currency: 'SAR',
      subtotal: 5000,
      appliedCoupon: null,
      discountAmount: 0,
      appliedVoucher: null,
      voucherDiscountAmount: 0,
      taxBreakdown: [{ id: 'vat', label: 'VAT', percent: 15, amount: 750 }],
      taxAmount: 750,
      totalAmount: 5750,
      label: 'Executive Skin Assessment - Tariq Hassan',
      metadata: { serviceId: 'svc_1' },
      customerEmail: 'tariq@example.com',
      setCustomerEmail: vi.fn(),
      customerName: 'Tariq Hassan',
      setCustomerName: vi.fn(),
      customerPhone: '+966500000000',
      setCustomerPhone: vi.fn(),
      validatingPromo: false,
      promoError: null,
      applyPromoCode: vi.fn(),
      removeCoupon: vi.fn(),
      removeVoucher: vi.fn(),
      adapters: [],
      setActiveAdapterId: vi.fn(),
      stripeGeoBlocked: false,
      stripeGeoCountry: null,
      isSubmittingFreeOrder: false,
      handleBeforePay: vi.fn(),
      handlePaymentSuccess: vi.fn(),
      handlePaymentError: vi.fn(),
      completeFreeOrder: vi.fn(),
      cancelAndReturnToBooking: vi.fn(),
    }
  })

  it('defines valid bilingual Payload schemas and wires them into extraBlocks & demoBlockComponents', () => {
    expect(PlatformBookingBlock.slug).toBe('platformBooking')
    expect(PlatformBookingBlock.labels?.singular).toEqual({
      en: 'Platform Booking',
      ar: 'حجز المنصة',
    })
    expect(PlatformCheckoutBlock.slug).toBe('platformCheckout')
    expect(PlatformCheckoutBlock.labels?.singular).toEqual({
      en: 'Platform Checkout',
      ar: 'دفع المنصة',
    })

    const pbFields = PlatformBookingBlock.fields.map((f: any) => f.name)
    expect(pbFields).toContain('alternateBgColor')
    expect(pbFields).toContain('allowResourceSelection')
    expect(pbFields).toContain('checkoutSlug')

    const pcFields = PlatformCheckoutBlock.fields.map((f: any) => f.name)
    expect(pcFields).toContain('alternateBgColor')
    expect(pcFields).toContain('returnBookingSlug')
    expect(pcFields).toContain('showPromoCode')

    expect(demoExtraBlocks).toEqual(
      expect.arrayContaining([PlatformBookingBlock, PlatformCheckoutBlock]),
    )
    expect(demoBlockComponents.platformBooking).toBe(PlatformBookingBlockComponent)
    expect(demoBlockComponents.platformCheckout).toBe(PlatformCheckoutBlockComponent)
  })

  it('renders PlatformBooking in EN (LTR) and AR (RTL) and hides specialist section when allowResourceSelection is false', () => {
    const enHtml = renderToStaticMarkup(
      React.createElement(PlatformBookingBlockComponent, { allowResourceSelection: true }),
    )
    expect(enHtml).toContain('dir="ltr"')
    expect(enHtml).toContain('data-testid="pb-specialist-section"')
    expect(enHtml).toContain('data-rail-step="specialist"')
    expect(enHtml).toContain('Executive Skin Assessment')
    expect(enHtml).toContain('50.00 SAR')
    expect(enHtml).toContain('Continue to Platform Checkout')

    mockAsaasState.current = createMockAsaas('ar')
    const arNoSpecialistHtml = renderToStaticMarkup(
      React.createElement(PlatformBookingBlockComponent, {
        allowResourceSelection: false,
        alternateBgColor: true,
      }),
    )
    expect(arNoSpecialistHtml).toContain('dir="rtl"')
    expect(arNoSpecialistHtml).toContain('theme-alt-bg')
    expect(arNoSpecialistHtml).not.toContain('data-testid="pb-specialist-section"')
    expect(arNoSpecialistHtml).not.toContain('data-rail-step="specialist"')
    expect(arNoSpecialistHtml).toContain('تقييم البشرة المتخصص')
    expect(arNoSpecialistHtml).toContain('المتابعة إلى دفع المنصة')
  })

  it('renders PlatformCheckout deposit booking summary in EN/LTR, AR/RTL, and handles empty state cleanly', () => {
    const enHtml = renderToStaticMarkup(React.createElement(PlatformCheckoutBlockComponent))
    expect(enHtml).toContain('dir="ltr"')
    expect(enHtml).toContain('Executive Skin Assessment')
    expect(enHtml).toContain('57.50 SAR')
    expect(enHtml).toContain('150.00 SAR')
    expect(enHtml).toContain('data-testid="mock-payment-tabs"')

    mockAsaasState.current = createMockAsaas('ar')
    const arHtml = renderToStaticMarkup(
      React.createElement(PlatformCheckoutBlockComponent, { alternateBgColor: true }),
    )
    expect(arHtml).toContain('dir="rtl"')
    expect(arHtml).toContain('theme-alt-bg')
    expect(arHtml).toContain('إتمام دفع الحجز والطلب')
    expect(arHtml).toContain('المتبقي يُدفع عند الحضور')

    mockCheckoutFlowState.current = {
      ...mockCheckoutFlowState.current,
      hasItems: false,
      cartItems: [],
    }
    const emptyHtml = renderToStaticMarkup(React.createElement(PlatformCheckoutBlockComponent))
    expect(emptyHtml).toContain('data-testid="platform-checkout-empty"')
    expect(emptyHtml).toContain('href="/platform-booking"')
  })

  it('enforces Asaas theme hygiene and client decoupling rules in both custom block components', () => {
    const bookingSource = fs.readFileSync(
      path.resolve(__dirname, '../../src/blocks/platform-booking/Component.tsx'),
      'utf8',
    )
    const checkoutSource = fs.readFileSync(
      path.resolve(__dirname, '../../src/blocks/platform-checkout/Component.tsx'),
      'utf8',
    )

    for (const [name, src] of [
      ['platform-booking/Component.tsx', bookingSource],
      ['platform-checkout/Component.tsx', checkoutSource],
    ] as const) {
      expect(src, `${name} must not hardcode bg-white/text-black/gray/slate`).not.toMatch(
        /\b(bg-white|text-black|bg-gray-|text-gray-|bg-slate-|text-slate-)\b/,
      )
      expect(src, `${name} must not import payload, sdk/server, or lucide-react directly`).not.toMatch(
        /from ['"](payload|@payload-config|@bunyaan\/asaas\/sdk\/server|lucide-react|sonner)['"]/,
      )
      expect(src, `${name} must use useAsaas()`).toContain('useAsaas(')
    }
  })
})
