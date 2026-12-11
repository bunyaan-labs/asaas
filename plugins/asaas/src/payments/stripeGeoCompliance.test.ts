import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const mocks = vi.hoisted(() => ({
  getGeoDetailsFromHeadersAsync: vi.fn(),
  loadStripe: vi.fn(),
  nextHeaders: vi.fn(async () => new Headers({ 'x-real-ip': '185.10.20.30' })),
}))

vi.mock('next/headers', () => ({
  headers: mocks.nextHeaders,
}))

vi.mock('../core/utils/geo', () => ({
  getGeoDetailsFromHeadersAsync: mocks.getGeoDetailsFromHeadersAsync,
}))

vi.mock('@stripe/stripe-js', () => ({
  loadStripe: mocks.loadStripe,
}))

vi.mock('payload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('payload')>()
  return {
    ...actual,
    getPayload: vi.fn().mockResolvedValue({
      auth: vi.fn().mockResolvedValue({ user: null }),
      findGlobal: vi.fn().mockResolvedValue({}),
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    }),
  }
})

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('@/ui', () => ({
  useLocale: () => ({
    t: (key: string) => key,
    dir: 'ltr',
    locale: 'en',
  }),
  Checkbox: ({ id }: any) => React.createElement('input', { type: 'checkbox', id }),
  AsaasButton: ({ label }: any) => React.createElement('button', { type: 'button' }, label),
}))

import {
  isStripeLocationSanctioned,
  findSanctionedStripeLocation,
  normalizeStripeGeoCountry,
} from './utils/stripeGeoRules'
import {
  resolveStripeGeoCompliance,
  resolveStripePaymentRequestGeo,
  STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
  STRIPE_GEO_BLOCKED_ERROR_CODE,
} from './utils/stripeGeoCompliance'
import { SharedExpressConnectField } from './admin/ExpressConnectPanel'
import { ConnectStripeButton } from './ConnectStripeButton'
import { PaymentSettings } from './config'
import { getPaymentSettings } from './getPaymentSettings'
import { registerAdapters } from './adapters/registerAdapters'
import { StripeProvider } from './adapters/stripe/StripeProvider'
import { PaymentMethodTabs } from './PaymentMethodTabs'
import {
  expressConnectCallbackEndpoint,
  expressConnectStartEndpoint,
} from './endpoints/expressConnect'
import { stripeConnectStartEndpoint } from './endpoints/stripeConnectStart'
import { stripeConnectCallbackEndpoint } from './endpoints/stripeConnectCallback'
import { stripeCreateIntent } from './adapters/stripe/stripeCreateIntent'
import { callStripe } from './adapters/stripe/stripeProxy.action'

describe('Stripe Geo-Compliance (Browser IP & Billing/Shipping)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
      countryCode: 'GB',
      countryName: 'United Kingdom',
    })
  })

  describe('stripeGeoRules', () => {
    it.each(['CU', 'IR', 'KP', 'SY', 'RU', 'BY', 'sy', 'syria', 'iran', 'russia', 'belarus', 'cuba'])(
      'blocks sanctioned country %s',
      (country) => {
        const res = isStripeLocationSanctioned(country)
        expect(res.allowed).toBe(false)
        expect(res.blocked).toBe(true)
        expect(res.reason).toBe('sanctioned_country')
      },
    )

    it.each([
      ['UA', '43'],
      ['UA', 'UA-43'],
      ['UA', 'Crimea'],
      ['UA', 'Autonomous Republic of Crimea'],
      ['UA', 'UA-40'],
      ['UA', 'Sevastopol'],
      ['UA', '14'],
      ['UA', 'Donetsk Oblast'],
      ['UA', 'UA-09'],
      ['UA', 'Luhansk Oblast'],
    ])('blocks occupied Ukrainian region %s / %s', (country, region) => {
      const res = isStripeLocationSanctioned(country, region)
      expect(res.allowed).toBe(false)
      expect(res.blocked).toBe(true)
      expect(res.reason).toBe('sanctioned_region')
    })

    it.each([
      ['UA', '30'],
      ['UA', 'Kyiv'],
      ['UA', null],
      ['GB', 'London'],
      ['US', 'CA'],
      ['DE', 'Berlin'],
      ['AE', 'Dubai'],
      ['SA', 'Riyadh'],
      ['Unknown', null],
      [null, null],
    ])('allows non-sanctioned location %s / %s', (country, region) => {
      const res = isStripeLocationSanctioned(country, region)
      expect(res.allowed).toBe(true)
      expect(res.blocked).toBe(false)
      expect(res.reason).toBeNull()
    })

    it('normalizes country slugs and ISO codes accurately', () => {
      expect(normalizeStripeGeoCountry('syria')).toBe('SY')
      expect(normalizeStripeGeoCountry('gb')).toBe('GB')
      expect(normalizeStripeGeoCountry('Unknown')).toBeNull()
      expect(
        findSanctionedStripeLocation([
          { country: 'GB', region: 'London' },
          { country: 'IR', region: 'Tehran' },
        ]).countryCode,
      ).toBe('IR')
    })
  })

  describe('resolveStripeGeoCompliance & resolveStripePaymentRequestGeo', () => {
    it('resolves Browser IP geo from request headers (Dokploy/Traefik/CDN)', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValueOnce({
        countryCode: 'SY',
        countryName: 'Syria',
        region: 'Damascus',
      })

      const res = await resolveStripeGeoCompliance(new Headers({ 'x-real-ip': '185.10.20.30' }))
      expect(res.allowed).toBe(false)
      expect(res.blocked).toBe(true)
      expect(res.countryCode).toBe('SY')
      expect(mocks.getGeoDetailsFromHeadersAsync).toHaveBeenCalledTimes(1)
    })

    it('fails open when headers are missing or geo lookup resolves to Unknown (local/private IP)', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValueOnce({
        countryCode: 'Unknown',
        countryName: 'Unknown',
      })

      expect((await resolveStripeGeoCompliance(undefined)).allowed).toBe(true)
      expect((await resolveStripeGeoCompliance(new Headers({ 'x-real-ip': '127.0.0.1' }))).allowed).toBe(
        true,
      )
    })

    it('blocks payment metadata if billing or shipping country is sanctioned even on allowed IP', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'GB',
        countryName: 'United Kingdom',
      })

      const geo = await resolveStripePaymentRequestGeo(new Headers({ 'x-real-ip': '8.8.8.8' }), {
        billingAddressJson: JSON.stringify({ country: 'IR', state: 'Tehran' }),
      })
      expect(geo.allowed).toBe(false)
      expect(geo.countryCode).toBe('IR')
    })
  })

  describe('Admin Panel & Connect Endpoint Guards', () => {
    it.each(['express', 'direct', 'platform'] as const)(
      'disables Stripe panel completely in %s mode when Browser IP is sanctioned',
      (mode) => {
        const html = renderToStaticMarkup(
          React.createElement(SharedExpressConnectField, {
            provider: 'stripe',
            mode,
            connection: null,
            directConfigStatus: { hasPublishableKey: true, hasWebhookSecret: true },
            brokerUrl: 'https://billing.bunyaan.io',
            geoStatus: {
              allowed: false,
              blocked: true,
              countryCode: 'SY',
              region: 'Damascus',
              reason: 'sanctioned_country',
            },
          }),
        )

        expect(html).toContain('Stripe — Unavailable in Your Region')
        expect(html).toContain('Not Supported (SY)')
        expect(html).not.toContain('Connect Stripe Express Account')
        expect(html).not.toContain('Active via .env')
        expect(html).not.toContain('Self-Hosted Marketplace')
      },
    )

    it('disables frontend ConnectStripeButton when geoBlocked is true', () => {
      const html = renderToStaticMarkup(
        React.createElement(ConnectStripeButton, {
          canConnect: true,
          geoBlocked: true,
          geoCountry: 'RU',
        }),
      )
      expect(html).toContain('Not Supported (RU)')
      expect(html).not.toContain('Connect with Stripe')
    })

    it('blocks expressConnectStartEndpoint & expressConnectCallbackEndpoint for Stripe from sanctioned Browser IP', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'SY',
        countryName: 'Syria',
      })

      const req = {
        url: 'https://demo.example.com/api/payments/express/stripe/start',
        routeParams: { provider: 'stripe' },
        user: { id: 'admin_1', roles: ['admin'], role: 'admin' },
        headers: new Headers({ 'x-real-ip': '185.10.20.30' }),
        payload: { findGlobal: vi.fn().mockResolvedValue({}) },
      } as any

      const startRes = await expressConnectStartEndpoint.handler(req)
      expect(startRes.status).toBe(302)
      expect(new URL(startRes.headers.get('Location')!).searchParams.get('expressError')).toBe(
        STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
      )

      const cbRes = await expressConnectCallbackEndpoint.handler({
        ...req,
        url: 'https://demo.example.com/api/payments/express/stripe/callback?code=c&state=s',
      })
      expect(cbRes.status).toBe(302)
      expect(new URL(cbRes.headers.get('Location')!).searchParams.get('expressError')).toBe(
        STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
      )
    })

    it('blocks self-hosted stripeConnectStartEndpoint & stripeConnectCallbackEndpoint from sanctioned Browser IP', async () => {
      process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_123'
      process.env.STRIPE_SECRET_KEY = 'sk_test_123'
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'IR',
        countryName: 'Iran',
      })

      const startRes = await stripeConnectStartEndpoint.handler({
        user: { id: 'user_1', email: 'u@example.com' },
        headers: new Headers({ 'x-forwarded-for': '5.22.1.1' }),
      } as any)
      expect(startRes.status).toBe(403)
      const startJson = await startRes.json()
      expect(startJson.error).toContain(STRIPE_GEO_BLOCKED_ERROR_CODE)

      const state = Buffer.from(JSON.stringify({ csrf: '1', userId: 'user_1' })).toString('base64url')
      const cbRes = await stripeConnectCallbackEndpoint.handler({
        url: `https://demo.example.com/api/stripe/connect/callback?code=ac_123&state=${state}`,
        headers: new Headers({
          cookie: `stripe_oauth_state=${state}`,
          'x-forwarded-for': '5.22.1.1',
        }),
        payload: { logger: { error: vi.fn() } },
      } as any)
      expect(cbRes.status).toBe(302)
      expect(cbRes.headers.get('Location')).toContain('stripeConnectError=')
    })

    it('rejects enabling Stripe in PaymentSettings beforeChange hook from sanctioned Browser IP while allowing other gateways', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'BY',
        countryName: 'Belarus',
      })

      const beforeChange = PaymentSettings.hooks?.beforeChange?.[0]
      expect(beforeChange).toBeDefined()

      await expect(
        beforeChange!({
          data: { stripe: { enabled: true } },
          originalDoc: { stripe: { enabled: false } },
          req: { headers: new Headers({ 'x-real-ip': '93.84.1.1' }) } as any,
          context: {},
        } as any),
      ).rejects.toThrow()

      const allowedOtherGateway = await beforeChange!({
        data: { stripe: { enabled: false }, bankTransfer: { enabled: true } },
        originalDoc: { stripe: { enabled: false } },
        req: { headers: new Headers({ 'x-real-ip': '93.84.1.1' }) } as any,
        context: {},
      } as any)
      expect(allowedOtherGateway.bankTransfer.enabled).toBe(true)
    })
  })

  describe('Frontend Checkout, Adapter Registry & Payment Intent Guards', () => {
    it('marks stripe.geoBlocked in getPaymentSettings for sanctioned buyer IP and false for allowed IP', async () => {
      const mockPayload = {
        findGlobal: vi.fn().mockResolvedValue({
          stripe: {
            enabled: true,
            expressAccountId: 'acct_1',
            expressPublishableKey: 'pk_live_1',
            expressStatus: 'connected',
          },
          cash: { enabledCashOnDelivery: true },
        }),
      }

      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValueOnce({
        countryCode: 'SY',
        countryName: 'Syria',
      })
      const blockedSettings = await getPaymentSettings(mockPayload, {
        headers: new Headers({ 'x-real-ip': '185.10.20.30' }),
      })
      expect(blockedSettings.stripe.enabled).toBe(true)
      expect(blockedSettings.stripe.geoBlocked).toBe(true)
      expect(blockedSettings.stripe.geoCountry).toBe('SY')

      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValueOnce({
        countryCode: 'GB',
        countryName: 'United Kingdom',
      })
      const allowedSettings = await getPaymentSettings(mockPayload, {
        headers: new Headers({ 'x-real-ip': '8.8.8.8' }),
      })
      expect(allowedSettings.stripe.geoBlocked).toBe(false)
      expect(allowedSettings.stripe.geoCountry).toBe('GB')
    })

    it('omits Stripe adapters in registerAdapters when geoBlocked is true while keeping other methods', async () => {
      const adapters = await registerAdapters({
        stripe: {
          enabled: true,
          publishableKey: 'pk_test_123',
          geoBlocked: true,
          geoCountry: 'SY',
        },
        paypal: { enabled: false },
        mollie: { enabled: false },
        bankTransfer: { enabled: true, bankName: 'Test Bank' },
        moneyTransfer: { enabled: false },
        cash: { instantCashEnabled: false, cashOnDeliveryEnabled: true },
      })

      const ids = adapters.map((a) => a.id)
      expect(ids).not.toContain('stripe-card')
      expect(ids).not.toContain('stripe-wallet')
      expect(ids).toContain('bank')
      expect(ids).toContain('cash_on_delivery')
    })

    it('renders geo-unavailable notice in StripeProvider without calling loadStripe', () => {
      const html = renderToStaticMarkup(
        React.createElement(StripeProvider, {
          publishableKey: 'pk_test_123',
          amount: 1000,
          currency: 'usd',
          mode: 'card',
          geoBlocked: true,
          createIntent: vi.fn(),
        }),
      )

      expect(html).toContain('paymentBlock.stripeGeoUnavailableTitle')
      expect(html).toContain('paymentBlock.stripeGeoUnavailableDesc')
      expect(mocks.loadStripe).not.toHaveBeenCalled()
    })

    it('renders geo-unavailable notice in PaymentMethodTabs when stripeGeoBlocked is true', () => {
      const html = renderToStaticMarkup(
        React.createElement(PaymentMethodTabs, {
          adapters: [],
          amount: 1000,
          currency: 'usd',
          stripeGeoBlocked: true,
          stripeGeoCountry: 'SY',
        }),
      )

      expect(html).toContain('stripe-geo-unavailable-notice')
      expect(html).toContain('paymentBlock.stripeGeoUnavailableTitle (SY)')
      expect(html).not.toContain('paymentBlock.noMethodsAvailable')
    })

    it('rejects stripeCreateIntent and callStripe when Browser IP or billing country is sanctioned', async () => {
      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'CU',
        countryName: 'Cuba',
      })

      const res = await stripeCreateIntent({
        amount: 2500,
        currency: 'usd',
        metadata: {
          items: JSON.stringify([{ id: 'prod_1', quantity: 1, price: 2500 }]),
        },
      })

      expect(res.success).toBe(false)
      expect(res.error).toContain(STRIPE_GEO_BLOCKED_ERROR_CODE)

      mocks.getGeoDetailsFromHeadersAsync.mockResolvedValue({
        countryCode: 'GB',
        countryName: 'United Kingdom',
      })

      const proxyRes = await callStripe('paymentIntents.create', [
        {
          amount: 2500,
          currency: 'usd',
          metadata: { country: 'RU' },
        },
      ])
      expect(proxyRes.status).toBe(403)
      expect(proxyRes.message).toContain(STRIPE_GEO_BLOCKED_ERROR_CODE)
    })
  })
})
