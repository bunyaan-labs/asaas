import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const mocks = vi.hoisted(() => ({
  findGlobal: vi.fn(),
  updateGlobal: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  dispatchPayablePaymentSuccess: vi.fn().mockResolvedValue(undefined),
  notifyMultisitesWebhookSignatureFailure: vi.fn(),
}))

vi.mock('payload', async (importOriginal) => {
  const actual = await importOriginal<typeof import('payload')>()
  return {
    ...actual,
    getPayload: vi.fn().mockResolvedValue({
      findGlobal: mocks.findGlobal,
      updateGlobal: mocks.updateGlobal,
      find: mocks.find,
      update: mocks.update,
      create: mocks.create,
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    }),
  }
})

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('./services/payableLifecycle.service', () => ({
  dispatchPayablePaymentSuccess: mocks.dispatchPayablePaymentSuccess,
}))

vi.mock('../multisites/securityDetectorsBridge', () => ({
  notifyMultisitesWebhookSignatureFailure: mocks.notifyMultisitesWebhookSignatureFailure,
}))

vi.mock('@bunyaan/payload-marketing', () => ({
  incrementCouponUsage: vi.fn().mockResolvedValue(undefined),
}))

import { PaymentSettings } from './config'
import { getPaymentSettings } from './getPaymentSettings'
import { getMerchantStripeContext, getStripeContext } from './adapters/stripe/getStripeClient'
import { getMollieContext } from './adapters/mollie/getMollieClient'
import { SharedExpressConnectField } from './admin/ExpressConnectPanel'
import { MollieConnectField } from './admin/MollieConnectField'
import { StripeTestModeBanner } from './admin/StripeTestModeBanner.client'
import { asaasPaymentsPlugin } from '../export/payments'
import {
  EXPRESS_OAUTH_STATE_COOKIE,
  expressConnectCallbackEndpoint,
  expressConnectDisconnectEndpoint,
  expressConnectStartEndpoint,
  expressConnectSwitchModeEndpoint,
} from './endpoints/expressConnect'
import { mollieWebhookEndpoint } from './endpoints/mollieWebhook'
import { stripeWebhookEndpoint } from './endpoints/stripeWebhook'
import {
  DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
  DEFAULT_BUNYAAN_CONNECT_PAGE_URL,
  getExpressBrokerBaseUrl,
  getExpressConnectPageUrl,
  isLocalhostUrl,
  isProductionRuntime,
  readRuntimeServerUrl,
  resolveActiveStripeExpressEnvironment,
  resolveMollieOperatingMode,
  resolveRequestStoreOrigin,
  resolveStripeExpressSlot,
  resolveStripeOperatingMode,
  signExpressBrokerRequest,
  verifyExpressBrokerSignature,
} from './utils/expressGateway'

const ALL_PAYMENT_ENV_KEYS = [
  'STRIPE_SECRET_KEY',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'STRIPE_CONNECT_CLIENT_ID',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_CONNECT_WEBHOOK_SECRET',
  'STRIPE_MULTI_TENANT',
  'STRIPE_PLATFORM_FEE_PERCENT',
  'MOLLIE_API_KEY',
  'MOLLIE_CLIENT_ID',
  'MOLLIE_CONNECT_CLIENT_ID',
  'MOLLIE_WEBHOOK_SECRET',
  'MOLLIE_MULTI_TENANT',
  'MOLLIE_PLATFORM_FEE_PERCENT',
  'BUNYAAN_CONNECT_BROKER_URL',
  'BUNYAAN_PAYMENT_BROKER_URL',
  'BUNYAAN_CONNECT_PAGE_URL',
  'NEXT_PUBLIC_SERVER_URL',
] as const

const savedEnv: Record<string, string | undefined> = {}

function clearPaymentEnv() {
  for (const key of ALL_PAYMENT_ENV_KEYS) {
    delete process.env[key]
  }
}

function createMockPayload(initialGlobal: any = {}) {
  let stored = structuredClone(initialGlobal)
  return {
    findGlobal: vi.fn(async (args?: any) => {
      const clone = structuredClone(stored)
      // Simulate field-level read: () => false on expressGatewaySecret unless overrideAccess is true
      if (!args?.overrideAccess) {
        if (clone?.stripe) {
          delete clone.stripe.expressGatewaySecret
          if (clone.stripe.expressTest) delete clone.stripe.expressTest.gatewaySecret
          if (clone.stripe.expressLive) delete clone.stripe.expressLive.gatewaySecret
        }
        if (clone?.mollie) delete clone.mollie.expressGatewaySecret
      }
      return clone
    }),
    updateGlobal: vi.fn(async ({ data }: any) => {
      stored = {
        ...stored,
        ...data,
        stripe: data?.stripe ? { ...(stored?.stripe || {}), ...data.stripe } : stored?.stripe,
        mollie: data?.mollie ? { ...(stored?.mollie || {}), ...data.mollie } : stored?.mollie,
      }
      return structuredClone(stored)
    }),
    find: mocks.find,
    update: mocks.update,
    create: mocks.create,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    getStored: () => stored,
  }
}

function renderPanel(node: React.ReactElement) {
  return renderToStaticMarkup(node)
}

describe('Bunyaan Express Payments (Stripe Express & Mollie Express)', () => {
  beforeEach(() => {
    for (const key of ALL_PAYMENT_ENV_KEYS) {
      savedEnv[key] = process.env[key]
    }
    clearPaymentEnv()
    vi.clearAllMocks()
  })

  afterEach(() => {
    for (const key of ALL_PAYMENT_ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = savedEnv[key]
      }
    }
    vi.unstubAllGlobals()
  })

  describe('operating mode resolution & broker URL', () => {
    it('defaults to express mode when .env has no Stripe/Mollie keys (even if legacy MULTI_TENANT flags exist)', () => {
      process.env.STRIPE_MULTI_TENANT = 'true'
      process.env.MOLLIE_MULTI_TENANT = 'true'

      expect(resolveStripeOperatingMode()).toBe('express')
      expect(resolveMollieOperatingMode()).toBe('express')
    })

    it('activates direct mode automatically when secret/API key is added without Connect client ID', () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_direct_123'
      process.env.MOLLIE_API_KEY = 'test_mollie_direct_123'

      expect(resolveStripeOperatingMode()).toBe('direct')
      expect(resolveMollieOperatingMode()).toBe('direct')
    })

    it('activates platform mode only when both secret/API key and Connect client ID exist', () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_platform_123'
      process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_123'
      process.env.MOLLIE_API_KEY = 'test_mollie_123'
      process.env.MOLLIE_CLIENT_ID = 'app_123'

      expect(resolveStripeOperatingMode()).toBe('platform')
      expect(resolveMollieOperatingMode()).toBe('platform')
    })

    it('resolves default billing.bunyaan.io broker & unified /connect page URL and strips trailing slashes', () => {
      expect(DEFAULT_BUNYAAN_CONNECT_BROKER_URL).toBe('https://billing.bunyaan.io')
      expect(DEFAULT_BUNYAAN_CONNECT_PAGE_URL).toBe('https://billing.bunyaan.io/connect')
      expect(getExpressBrokerBaseUrl()).toBe('https://billing.bunyaan.io')
      expect(getExpressConnectPageUrl()).toBe('https://billing.bunyaan.io/connect')

      process.env.BUNYAAN_CONNECT_BROKER_URL = 'https://staging-billing.bunyaan.io///'
      expect(getExpressBrokerBaseUrl()).toBe('https://staging-billing.bunyaan.io')
      expect(getExpressConnectPageUrl()).toBe('https://staging-billing.bunyaan.io/connect')

      process.env.BUNYAAN_CONNECT_PAGE_URL = 'https://billing.bunyaan.io/custom-connect/'
      expect(getExpressConnectPageUrl()).toBe('https://billing.bunyaan.io/custom-connect')
    })
  })

  describe('HMAC request signing & verification', () => {
    it('verifies valid signatures and rejects tampered payloads, bad secrets, and stale timestamps', () => {
      const secret = 'gsec_super_secret_key_123'
      const body = JSON.stringify({ siteId: 'site_1', amount: 2500 })
      const nowSec = Math.floor(Date.now() / 1000)

      const signed = signExpressBrokerRequest(body, secret, nowSec)
      expect(verifyExpressBrokerSignature(body, signed.signature, signed.timestamp, secret)).toBe(
        true,
      )
      expect(
        verifyExpressBrokerSignature(`${body} `, signed.signature, signed.timestamp, secret),
      ).toBe(false)
      expect(
        verifyExpressBrokerSignature(body, signed.signature, signed.timestamp, 'wrong_secret'),
      ).toBe(false)

      const expired = signExpressBrokerRequest(body, secret, nowSec - 600)
      expect(verifyExpressBrokerSignature(body, expired.signature, expired.timestamp, secret)).toBe(
        false,
      )
    })
  })

  describe('PaymentSettings global schema security & conditions', () => {
    function getTabFields(tabName: 'stripe' | 'mollie'): any[] {
      const tabsField = PaymentSettings.fields.find((f: any) => f.type === 'tabs') as any
      const tab = tabsField.tabs.find((t: any) => t.name === tabName)
      return tab.fields
    }

    it('locks expressGatewaySecret and dual-slot gatewaySecret read & update access on stripe and mollie tabs', () => {
      for (const tabName of ['stripe', 'mollie'] as const) {
        const fields = getTabFields(tabName)
        const secretField = fields.find((f) => f.name === 'expressGatewaySecret')
        expect(secretField).toBeDefined()
        expect(secretField.admin?.hidden).toBe(true)
        expect(secretField.access.read({ req: {} as any })).toBe(false)
        expect(secretField.access.update({ req: {} as any })).toBe(false)
      }

      const stripeFields = getTabFields('stripe')
      for (const slotName of ['expressTest', 'expressLive'] as const) {
        const groupField = stripeFields.find((f) => f.name === slotName)
        expect(groupField).toBeDefined()
        expect(groupField.admin?.hidden).toBe(true)
        const slotSecret = groupField.fields.find((f: any) => f.name === 'gatewaySecret')
        expect(slotSecret).toBeDefined()
        expect(slotSecret.access.read({ req: {} as any })).toBe(false)
        expect(slotSecret.access.update({ req: {} as any })).toBe(false)
      }
    })

    it('shows platformFeePercent and merchantUserId only in platform mode', () => {
      const stripeFields = getTabFields('stripe')
      const feeField = stripeFields.find((f) => f.name === 'platformFeePercent')
      const merchantField = stripeFields.find((f) => f.name === 'merchantUserId')

      // Express default -> hidden
      expect(feeField.admin.condition()).toBe(false)
      expect(merchantField.admin.condition()).toBe(false)

      // Direct mode -> hidden
      process.env.STRIPE_SECRET_KEY = 'sk_test_only'
      expect(feeField.admin.condition()).toBe(false)

      // Platform mode -> shown
      process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_platform'
      expect(feeField.admin.condition()).toBe(true)
      expect(merchantField.admin.condition()).toBe(true)
    })
  })

  describe('Express OAuth Connect / Callback / Disconnect endpoints', () => {
    it('enforces admin authentication on start, callback, and disconnect endpoints', async () => {
      const payload = createMockPayload()
      const unauthReq: any = {
        url: 'http://localhost:3000/api/payments/express/stripe/start',
        headers: new Headers(),
        user: null,
        payload,
      }
      const memberReq: any = {
        url: 'http://localhost:3000/api/payments/express/stripe/start',
        headers: new Headers(),
        user: { id: 'u_member', role: 'member' },
        payload,
      }

      const res401 = await expressConnectStartEndpoint.handler(unauthReq)
      expect(res401.status).toBe(401)

      const res403 = await expressConnectStartEndpoint.handler(memberReq)
      expect(res403.status).toBe(403)

      const disc403 = await expressConnectDisconnectEndpoint.handler({
        ...memberReq,
        url: 'http://localhost:3000/api/payments/express/mollie/disconnect',
      })
      expect(disc403.status).toBe(403)
    })

    it('completes Stripe Express start -> callback -> token exchange -> disconnect lifecycle securely', async () => {
      const mockPayload = createMockPayload({
        stripe: { enabled: false, applePayEnabled: true },
      })
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://shop.example.com'

      // 1. Start flow
      const startRes = await expressConnectStartEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/start',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)

      expect(startRes.status).toBe(302)
      const location = startRes.headers.get('Location')!
      expect(location.startsWith('https://billing.bunyaan.io/connect?')).toBe(true)
      const brokerUrl = new URL(location)
      expect(brokerUrl.searchParams.get('provider')).toBe('stripe')
      expect(brokerUrl.searchParams.get('mode')).toBe('test')
      const state = brokerUrl.searchParams.get('state')!
      expect(state).toHaveLength(48)
      expect(brokerUrl.searchParams.get('callbackUrl')).toBe(
        'https://shop.example.com/api/payments/express/stripe/callback',
      )

      const setCookie = startRes.headers.get('Set-Cookie')!
      expect(setCookie).toContain(`${EXPRESS_OAUTH_STATE_COOKIE}=`)
      expect(setCookie).toContain('HttpOnly')
      expect(setCookie).toContain('SameSite=Lax')
      expect(setCookie).toContain('Secure')

      const cookiePair = setCookie.split(';')[0]

      // 2. Forged CSRF state is rejected
      const badCbRes = await expressConnectCallbackEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/callback?code=code_1&state=tampered',
        routeParams: { provider: 'stripe' },
        headers: new Headers({ cookie: cookiePair }),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      expect(badCbRes.status).toBe(302)
      expect(badCbRes.headers.get('Location')).toContain('expressError=')

      // 3. Valid callback exchanges one-time code server-to-server for gatewaySecret (Test Mode first)
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              siteId: 'site_store_test_1',
              gatewaySecret: 'gsec_test_secret_xyz',
              accountId: 'acct_express_test_999',
              accountName: 'Acme Store LLC',
              accountEmail: 'owner@acme.test',
              publishableKey: 'pk_test_bunyaan_platform',
              chargesEnabled: true,
              payoutsEnabled: true,
              status: 'connected',
              mode: 'test',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      vi.stubGlobal('fetch', fetchMock)

      const cbRes = await expressConnectCallbackEndpoint.handler({
        url: `https://shop.example.com/api/payments/express/stripe/callback?code=once_code_77&state=${state}`,
        routeParams: { provider: 'stripe' },
        headers: new Headers({ cookie: cookiePair }),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)

      expect(cbRes.status).toBe(302)
      expect(cbRes.headers.get('Location')).toBe(
        'https://shop.example.com/admin/globals/payment-settings?expressSuccess=stripe&expressMode=test',
      )
      expect(fetchMock).toHaveBeenCalledWith(
        'https://billing.bunyaan.io/api/v1/express/stripe/exchange',
        expect.objectContaining({ method: 'POST' }),
      )

      const stored = mockPayload.getStored()
      expect(stored.stripe.enabled).toBe(true)
      expect(stored.stripe.applePayEnabled).toBe(true) // preserves sibling fields
      expect(stored.stripe.expressEnvironment).toBe('test')
      expect(stored.stripe.expressSiteId).toBe('site_store_test_1')
      expect(stored.stripe.expressGatewaySecret).toBe('gsec_test_secret_xyz')
      expect(stored.stripe.expressAccountId).toBe('acct_express_test_999')
      expect(stored.stripe.expressPublishableKey).toBe('pk_test_bunyaan_platform')
      expect(stored.stripe.expressStatus).toBe('connected')
      expect(stored.stripe.expressTest.accountId).toBe('acct_express_test_999')

      // 4. Disconnect notifies broker with HMAC headers and clears credentials locally
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      const discRes = await expressConnectDisconnectEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/disconnect',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      expect(discRes.status).toBe(200)
      const discJson = await discRes.json()
      expect(discJson).toEqual({
        ok: true,
        provider: 'stripe',
        mode: 'test',
        status: 'disconnected',
      })
      expect(mockPayload.getStored().stripe.expressGatewaySecret).toBe('')
      expect(mockPayload.getStored().stripe.expressStatus).toBe('disconnected')
      expect(mockPayload.getStored().stripe.enabled).toBe(false)
    })

    it('supports seamless Test -> Live onboarding, instant toggling, localhost guardrails, and scoped disconnect', async () => {
      const mockPayload = createMockPayload({
        stripe: {
          enabled: true,
          expressEnvironment: 'test',
          expressTest: {
            siteId: 'site_test_1',
            gatewaySecret: 'gsec_test_1',
            accountId: 'acct_test_1',
            accountName: 'Acme Test',
            publishableKey: 'pk_test_1',
            chargesEnabled: true,
            payoutsEnabled: true,
            status: 'connected',
          },
          expressSiteId: 'site_test_1',
          expressGatewaySecret: 'gsec_test_1',
          expressAccountId: 'acct_test_1',
          expressPublishableKey: 'pk_test_1',
          expressStatus: 'connected',
        },
      })
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://shop.example.com'

      // 1. Attempting to toggle to Live before Live is onboarded returns 409 requiresOnboarding
      const preLiveSwitch = await expressConnectSwitchModeEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/mode',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        json: async () => ({ mode: 'live' }),
        payload: mockPayload,
      } as any)
      expect(preLiveSwitch.status).toBe(409)
      const preLiveJson = await preLiveSwitch.json()
      expect(preLiveJson.requiresOnboarding).toBe(true)
      expect(preLiveJson.startUrl).toBe('/api/payments/express/stripe/start?mode=live')

      // 2. Localhost blocks Live onboarding and Live mode switch
      process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
      const localLiveStart = await expressConnectStartEndpoint.handler({
        url: 'http://localhost:3030/api/payments/express/stripe/start?mode=live',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      expect(localLiveStart.status).toBe(302)
      expect(localLiveStart.headers.get('Location')).toContain('expressError=')

      const localLiveSwitch = await expressConnectSwitchModeEndpoint.handler({
        url: 'http://localhost:3030/api/payments/express/stripe/mode',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        json: async () => ({ mode: 'live' }),
        payload: mockPayload,
      } as any)
      expect(localLiveSwitch.status).toBe(400)

      // 3. On production HTTPS, start Live onboarding (must NOT reuse Test siteId)
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://shop.example.com'
      const liveStart = await expressConnectStartEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/start?mode=live',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      const liveStartUrl = new URL(liveStart.headers.get('Location')!)
      expect(liveStartUrl.searchParams.get('mode')).toBe('live')
      expect(liveStartUrl.searchParams.get('siteId')).toBeNull()
      const liveState = liveStartUrl.searchParams.get('state')!
      const liveCookie = liveStart.headers.get('Set-Cookie')!.split(';')[0]

      // 4. Reject mismatched pk_test_ when connecting Live Mode
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              siteId: 'site_bad',
              gatewaySecret: 'gsec_bad',
              accountId: 'acct_bad',
              publishableKey: 'pk_test_wrong_key',
              status: 'connected',
              mode: 'test',
            },
          }),
          { status: 200 },
        ),
      )
      vi.stubGlobal('fetch', fetchMock)

      const mismatchCb = await expressConnectCallbackEndpoint.handler({
        url: `https://shop.example.com/api/payments/express/stripe/callback?code=bad&state=${liveState}`,
        routeParams: { provider: 'stripe' },
        headers: new Headers({ cookie: liveCookie }),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      expect(mismatchCb.headers.get('Location')).toContain('expressError=')

      // 5. Complete valid Live callback -> preserves Test slot and activates Live
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              siteId: 'site_live_1',
              gatewaySecret: 'gsec_live_1',
              accountId: 'acct_live_1',
              accountName: 'Acme Live LLC',
              publishableKey: 'pk_live_1',
              chargesEnabled: true,
              payoutsEnabled: true,
              status: 'connected',
              mode: 'live',
            },
          }),
          { status: 200 },
        ),
      )

      const liveCb = await expressConnectCallbackEndpoint.handler({
        url: `https://shop.example.com/api/payments/express/stripe/callback?code=good_live&state=${liveState}`,
        routeParams: { provider: 'stripe' },
        headers: new Headers({ cookie: liveCookie }),
        user: { id: 'admin_1', role: 'admin' },
        payload: mockPayload,
      } as any)
      expect(liveCb.headers.get('Location')).toBe(
        'https://shop.example.com/admin/globals/payment-settings?expressSuccess=stripe&expressMode=live',
      )

      const afterLive = mockPayload.getStored()
      expect(afterLive.stripe.expressEnvironment).toBe('live')
      expect(afterLive.stripe.expressAccountId).toBe('acct_live_1')
      expect(afterLive.stripe.expressPublishableKey).toBe('pk_live_1')
      expect(afterLive.stripe.expressLive.accountId).toBe('acct_live_1')
      expect(afterLive.stripe.expressTest.accountId).toBe('acct_test_1') // Test preserved!

      // 6. Instant switch Live -> Test and Test -> Live without re-onboarding
      const toTest = await expressConnectSwitchModeEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/mode',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        json: async () => ({ mode: 'test' }),
        payload: mockPayload,
      } as any)
      expect(toTest.status).toBe(200)
      expect(mockPayload.getStored().stripe.expressEnvironment).toBe('test')
      expect(mockPayload.getStored().stripe.expressAccountId).toBe('acct_test_1')
      expect(mockPayload.getStored().stripe.expressPublishableKey).toBe('pk_test_1')

      const pubTest = await getPaymentSettings(mockPayload)
      expect(pubTest.stripe.environment).toBe('test')
      expect(pubTest.stripe.isTestMode).toBe(true)
      expect(pubTest.stripe.platformPublicKey).toBe('pk_test_1')

      const backToLive = await expressConnectSwitchModeEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/mode',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        json: async () => ({ mode: 'live' }),
        payload: mockPayload,
      } as any)
      expect(backToLive.status).toBe(200)
      expect(mockPayload.getStored().stripe.expressEnvironment).toBe('live')
      expect(mockPayload.getStored().stripe.expressPublishableKey).toBe('pk_live_1')

      const pubLive = await getPaymentSettings(mockPayload)
      expect(pubLive.stripe.environment).toBe('live')
      expect(pubLive.stripe.isTestMode).toBe(false)
      expect(pubLive.stripe.platformPublicKey).toBe('pk_live_1')

      // 7. Disconnecting Test while Live is active keeps Live connected & enabled
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      const discTest = await expressConnectDisconnectEndpoint.handler({
        url: 'https://shop.example.com/api/payments/express/stripe/disconnect',
        routeParams: { provider: 'stripe' },
        headers: new Headers(),
        user: { id: 'admin_1', role: 'admin' },
        json: async () => ({ mode: 'test' }),
        payload: mockPayload,
      } as any)
      expect(discTest.status).toBe(200)
      const afterDiscTest = mockPayload.getStored()
      expect(afterDiscTest.stripe.enabled).toBe(true)
      expect(afterDiscTest.stripe.expressEnvironment).toBe('live')
      expect(afterDiscTest.stripe.expressLive.accountId).toBe('acct_live_1')
      expect(afterDiscTest.stripe.expressTest.status).toBe('disconnected')
    })

    it('completes Mollie Express OAuth callback storage cleanly', async () => {
      const mockPayload = createMockPayload({ mollie: { enabled: false } })
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://eu-shop.example.com'

      const startRes = await expressConnectStartEndpoint.handler({
        url: 'https://eu-shop.example.com/api/payments/express/mollie/start',
        routeParams: { provider: 'mollie' },
        headers: new Headers(),
        user: { id: 'admin_m', role: 'admin' },
        payload: mockPayload,
      } as any)
      const startLocation = startRes.headers.get('Location')!
      expect(startLocation.startsWith('https://billing.bunyaan.io/connect?')).toBe(true)
      const parsedStartUrl = new URL(startLocation)
      expect(parsedStartUrl.searchParams.get('provider')).toBe('mollie')
      expect(parsedStartUrl.searchParams.get('callbackUrl')).toBe(
        'https://eu-shop.example.com/api/payments/express/mollie/callback',
      )
      const state = parsedStartUrl.searchParams.get('state')!
      const cookiePair = startRes.headers.get('Set-Cookie')!.split(';')[0]

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              siteId: 'site_mollie_1',
              gatewaySecret: 'gsec_mollie_999',
              accountId: 'pfl_mollie_abc',
              accountName: 'EU Webshop',
              paymentsEnabled: true,
              status: 'connected',
            }),
            { status: 200 },
          ),
        ),
      )

      const cbRes = await expressConnectCallbackEndpoint.handler({
        url: `https://eu-shop.example.com/api/payments/express/mollie/callback?code=mol_code&state=${state}`,
        routeParams: { provider: 'mollie' },
        headers: new Headers({ cookie: cookiePair }),
        user: { id: 'admin_m', role: 'admin' },
        payload: mockPayload,
      } as any)

      expect(cbRes.status).toBe(302)
      expect(cbRes.headers.get('Location')).toBe(
        'https://eu-shop.example.com/admin/globals/payment-settings?expressSuccess=mollie',
      )
      expect(mockPayload.getStored().mollie.expressAccountId).toBe('pfl_mollie_abc')
      expect(mockPayload.getStored().mollie.expressPaymentsEnabled).toBe(true)
    })
  })

  describe('getPaymentSettings public propagation', () => {
    it('propagates Express publishableKey and connectedAccountId in Express mode without exposing secrets', async () => {
      const mockPayload = createMockPayload({
        stripe: {
          enabled: true,
          expressSiteId: 'site_1',
          expressGatewaySecret: 'gsec_must_never_leak',
          expressAccountId: 'acct_express_1',
          expressPublishableKey: 'pk_live_express_1',
          expressStatus: 'connected',
        },
        mollie: {
          enabled: true,
          expressSiteId: 'site_m',
          expressGatewaySecret: 'gsec_mollie_never_leak',
          expressAccountId: 'pfl_express_1',
          expressStatus: 'connected',
        },
      })

      const publicSettings = await getPaymentSettings(mockPayload)
      expect(publicSettings.stripe.enabled).toBe(true)
      expect(publicSettings.stripe.mode).toBe('express')
      expect(publicSettings.stripe.connectedAccountId).toBe('acct_express_1')
      expect(publicSettings.stripe.platformPublicKey).toBe('pk_live_express_1')
      expect(publicSettings.mollie.enabled).toBe(true)
      expect(publicSettings.mollie.mode).toBe('express')
      expect(JSON.stringify(publicSettings)).not.toContain('gsec_')
    })

    it('switches to .env Direct keys automatically when STRIPE_SECRET_KEY is configured', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_direct_override'
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_direct_override'

      const mockPayload = createMockPayload({
        stripe: {
          enabled: true,
          platformFeePercent: 12,
          expressAccountId: 'acct_express_old',
          expressPublishableKey: 'pk_express_old',
          expressStatus: 'connected',
        },
      })

      const publicSettings = await getPaymentSettings(mockPayload)
      expect(publicSettings.stripe.mode).toBe('direct')
      expect(publicSettings.stripe.platformPublicKey).toBe('pk_test_direct_override')
      expect(publicSettings.stripe.connectedAccountId).toBeNull()
      expect(publicSettings.stripe.platformFeePercent).toBe(0)
    })
  })

  describe('Express webhooks HMAC verification', () => {
    it('verifies Express HMAC signature on stripe-webhook and syncs account.updated status', async () => {
      const gatewaySecret = 'gsec_stripe_wh_secret'
      const mockPayload = createMockPayload({
        stripe: {
          enabled: true,
          expressSiteId: 'site_s',
          expressGatewaySecret: gatewaySecret,
          expressAccountId: 'acct_exp_1',
          expressStatus: 'connected',
          expressChargesEnabled: true,
          expressPayoutsEnabled: true,
        },
      })

      const eventBody = JSON.stringify({
        id: 'evt_1',
        type: 'account.updated',
        data: {
          object: {
            id: 'acct_exp_1',
            charges_enabled: false,
            payouts_enabled: true,
          },
        },
      })

      const badRes = await stripeWebhookEndpoint.handler({
        payload: mockPayload,
        text: async () => eventBody,
        headers: new Headers({
          'x-bunyaan-signature': 'sha256=' + '0'.repeat(64),
          'x-bunyaan-timestamp': String(Math.floor(Date.now() / 1000)),
        }),
      } as any)
      expect(badRes.status).toBe(400)
      expect(mocks.notifyMultisitesWebhookSignatureFailure).toHaveBeenCalled()

      const signed = signExpressBrokerRequest(eventBody, gatewaySecret)
      const okRes = await stripeWebhookEndpoint.handler({
        payload: mockPayload,
        text: async () => eventBody,
        headers: new Headers({
          'x-bunyaan-signature': signed.signature,
          'x-bunyaan-timestamp': signed.timestamp,
        }),
      } as any)
      expect(okRes.status).toBe(200)
      expect(mockPayload.getStored().stripe.expressStatus).toBe('restricted')
      expect(mockPayload.getStored().stripe.expressChargesEnabled).toBe(false)
    })

    it('routes live account.updated webhooks to the live slot even when admin temporarily switched to test mode', async () => {
      const testSecret = 'gsec_test_wh_secret'
      const liveSecret = 'gsec_live_wh_secret'
      const mockPayload = createMockPayload({
        stripe: {
          enabled: true,
          expressEnvironment: 'test',
          expressTest: {
            siteId: 'site_test',
            gatewaySecret: testSecret,
            accountId: 'acct_test_1',
            publishableKey: 'pk_test_1',
            chargesEnabled: true,
            payoutsEnabled: true,
            status: 'connected',
          },
          expressLive: {
            siteId: 'site_live',
            gatewaySecret: liveSecret,
            accountId: 'acct_live_1',
            publishableKey: 'pk_live_1',
            chargesEnabled: true,
            payoutsEnabled: true,
            status: 'connected',
          },
          expressSiteId: 'site_test',
          expressGatewaySecret: testSecret,
          expressAccountId: 'acct_test_1',
          expressPublishableKey: 'pk_test_1',
          expressStatus: 'connected',
        },
      })

      const liveEventBody = JSON.stringify({
        id: 'evt_live_acct',
        livemode: true,
        type: 'account.updated',
        data: {
          object: {
            id: 'acct_live_1',
            charges_enabled: false,
            payouts_enabled: true,
          },
        },
      })

      const signed = signExpressBrokerRequest(liveEventBody, liveSecret)
      const res = await stripeWebhookEndpoint.handler({
        payload: mockPayload,
        text: async () => liveEventBody,
        headers: new Headers({
          'x-bunyaan-signature': signed.signature,
          'x-bunyaan-timestamp': signed.timestamp,
          'x-bunyaan-environment': 'live',
        }),
      } as any)

      expect(res.status).toBe(200)
      const stored = mockPayload.getStored()
      // Live slot updated to restricted, while active Test slot remains connected & untouched
      expect(stored.stripe.expressEnvironment).toBe('test')
      expect(stored.stripe.expressLive.status).toBe('restricted')
      expect(stored.stripe.expressLive.chargesEnabled).toBe(false)
      expect(stored.stripe.expressTest.status).toBe('connected')
      expect(stored.stripe.expressStatus).toBe('connected')
    })

    it('verifies Express HMAC signature on mollie-webhook and fulfills paid transactions without MOLLIE_API_KEY', async () => {
      const gatewaySecret = 'gsec_mollie_wh_secret'
      const expressGlobal = {
        mollie: {
          enabled: true,
          expressSiteId: 'site_m1',
          expressGatewaySecret: gatewaySecret,
          expressAccountId: 'pfl_exp_1',
          expressPaymentsEnabled: true,
          expressStatus: 'connected',
        },
      }
      mocks.findGlobal.mockResolvedValue(expressGlobal)
      mocks.find.mockResolvedValueOnce({
        docs: [
          {
            id: 'txn_1',
            molliePaymentId: 'tr_exp_99',
            amount: 49.5,
            currency: 'EUR',
            status: 'pending',
            metadata: {},
          },
        ],
      })

      const webhookBody = JSON.stringify({
        id: 'tr_exp_99',
        payment: {
          id: 'tr_exp_99',
          status: 'paid',
          amount: { value: '49.50', currency: 'EUR' },
          metadata: {},
        },
      })

      const signed = signExpressBrokerRequest(webhookBody, gatewaySecret)
      const res = await mollieWebhookEndpoint.handler({
        payload: {
          findGlobal: mocks.findGlobal,
          find: mocks.find,
          update: mocks.update,
          create: mocks.create,
          logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
        },
        text: async () => webhookBody,
        headers: new Headers({
          'x-bunyaan-signature': signed.signature,
          'x-bunyaan-timestamp': signed.timestamp,
        }),
      } as any)

      expect(res.status).toBe(200)
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'txn_1',
          data: { status: 'completed' },
        }),
      )
      expect(mocks.dispatchPayablePaymentSuccess).toHaveBeenCalledTimes(1)
    })
  })

  describe('Server Context Resolution (getStripeContext, getMerchantStripeContext, getMollieContext)', () => {
    it('returns Express context by default even with tenantAdminUserId/sellerUserId and ignores MULTI_TENANT flags', async () => {
      process.env.STRIPE_MULTI_TENANT = 'true'
      process.env.MOLLIE_MULTI_TENANT = 'true'
      mocks.findGlobal.mockResolvedValue({
        stripe: {
          enabled: true,
          expressSiteId: 'site_s',
          expressGatewaySecret: 'gsec_s',
          expressAccountId: 'acct_express_main',
          expressPublishableKey: 'pk_live_express',
          expressStatus: 'connected',
        },
        mollie: {
          enabled: true,
          expressSiteId: 'site_m',
          expressGatewaySecret: 'gsec_m',
          expressAccountId: 'pfl_express_main',
          expressPaymentsEnabled: true,
          expressStatus: 'connected',
        },
      })

      const stripeCtx = await getStripeContext('any_seller_id')
      expect(stripeCtx?.mode).toBe('express')
      expect(stripeCtx?.stripe).toBeNull()
      expect(stripeCtx?.connectedAccountId).toBe('acct_express_main')
      expect(stripeCtx?.platformFeePercent).toBe(0)

      const merchantCtx = await getMerchantStripeContext({ tenantAdminUserId: 'tenant_admin_1' })
      expect(merchantCtx?.mode).toBe('express')
      expect(merchantCtx?.connectedAccountId).toBe('acct_express_main')

      const mollieCtx = await getMollieContext('any_seller_id')
      expect(mollieCtx.mode).toBe('express')
      expect(mollieCtx.mollie).toBeNull()
      expect(mollieCtx.enabled).toBe(true)
      expect(mollieCtx.connectedAccountId).toBe('pfl_express_main')
    })

    it('switches server contexts to Direct mode automatically when .env keys are provided', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_direct_srv'
      process.env.MOLLIE_API_KEY = 'test_dQw4w9WgXcQ_mollie_direct_key'
      mocks.findGlobal.mockResolvedValue({
        stripe: { enabled: true, platformFeePercent: 15 },
        mollie: { enabled: true, platformFeePercent: 15 },
      })

      const stripeCtx = await getMerchantStripeContext()
      expect(stripeCtx?.mode).toBe('direct')
      expect(stripeCtx?.stripe).not.toBeNull()
      expect(stripeCtx?.platformFeePercent).toBe(0)

      const mollieCtx = await getMollieContext()
      expect(mollieCtx.mode).toBe('direct')
      expect(mollieCtx.mollie).not.toBeNull()
      expect(mollieCtx.enabled).toBe(true)
      expect(mollieCtx.platformFeePercent).toBe(0)
    })
  })

  describe('Admin Connect Panel UI rendering', () => {
    it('renders Stripe Express default CTA when unconnected and connected account controls when linked', () => {
      const unconnectedHtml = renderPanel(
        React.createElement(SharedExpressConnectField, {
          provider: 'stripe',
          mode: 'express',
          connection: null,
          directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
          brokerUrl: 'https://billing.bunyaan.io',
        }),
      )
      expect(unconnectedHtml).toContain('Stripe Express')
      expect(unconnectedHtml).toContain('Default')
      expect(unconnectedHtml).toContain('Connect Stripe Express Account')
      expect(unconnectedHtml).toContain('1% Bunyaan platform fee')
      expect(unconnectedHtml).toContain('STRIPE_SECRET_KEY')

      const connectedHtml = renderPanel(
        React.createElement(SharedExpressConnectField, {
          provider: 'stripe',
          mode: 'express',
          connection: {
            connected: true,
            status: 'connected',
            accountId: 'acct_connected_123',
            accountName: 'Bunyaan Merchant',
            accountEmail: 'merchant@bunyaan.io',
            chargesEnabled: true,
            payoutsEnabled: true,
            paymentsEnabled: true,
          },
          directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
          brokerUrl: 'https://billing.bunyaan.io',
        }),
      )
      expect(connectedHtml).toContain('Connected')
      expect(connectedHtml).toContain('acct_connected_123')
      expect(connectedHtml).toContain('Bunyaan Merchant')
      expect(connectedHtml).toContain('Reconnect Account')
      expect(connectedHtml).toContain('Disconnect')
    })

    it('renders Mollie Direct Mode and Platform Mode views cleanly', () => {
      const directHtml = renderPanel(
        React.createElement(MollieConnectField, {
          mode: 'direct',
          connection: null,
          directConfigStatus: { hasWebhookSecret: true },
          brokerUrl: 'https://billing.bunyaan.io',
        }),
      )
      expect(directHtml).toContain('Mollie — Direct Mode (.env)')
      expect(directHtml).toContain('Active via .env')
      expect(directHtml).toContain('MOLLIE_API_KEY')

      const platformHtml = renderPanel(
        React.createElement(MollieConnectField, {
          mode: 'platform',
          connection: null,
          directConfigStatus: { hasWebhookSecret: true },
          brokerUrl: 'https://billing.bunyaan.io',
        }),
      )
      expect(platformHtml).toContain('Mollie Connect — Self-Hosted Marketplace')
      expect(platformHtml).toContain('View Connected Accounts')
    })

    it('renders production Test Mode warning and Test/Live toggle for Stripe Express on live domains, and hides warning on localhost or Live mode', () => {
      const testConn = {
        connected: true,
        status: 'connected' as const,
        environment: 'test' as const,
        accountId: 'acct_test_99',
        accountName: 'Test Biz',
        accountEmail: 'test@biz.io',
        chargesEnabled: true,
        payoutsEnabled: true,
        paymentsEnabled: false,
      }
      const liveConn = {
        connected: true,
        status: 'connected' as const,
        environment: 'live' as const,
        accountId: 'acct_live_99',
        accountName: 'Live Biz',
        accountEmail: 'live@biz.io',
        chargesEnabled: true,
        payoutsEnabled: true,
        paymentsEnabled: false,
      }

      // Production + Test Mode -> shows amber warning + Go Live CTA
      const prodTestHtml = renderPanel(
        React.createElement(SharedExpressConnectField, {
          provider: 'stripe',
          mode: 'express',
          connection: testConn,
          directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
          brokerUrl: 'https://billing.bunyaan.io',
          activeEnvironment: 'test',
          isProduction: true,
          isLocalhost: false,
          environments: { test: testConn, live: null },
        }),
      )
      expect(prodTestHtml).toContain('Stripe is running in Test Mode on a production site')
      expect(prodTestHtml).toContain('Go Live (Connect Live Account)')
      expect(prodTestHtml).toContain('Test Mode')
      expect(prodTestHtml).toContain('Live Mode (Setup)')
      expect(prodTestHtml).toContain('https://dashboard.stripe.com/test/acct_test_99')

      // Localhost + Test Mode -> NO production warning, Live Mode button disabled
      const localTestHtml = renderPanel(
        React.createElement(SharedExpressConnectField, {
          provider: 'stripe',
          mode: 'express',
          connection: testConn,
          directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
          brokerUrl: 'https://billing.bunyaan.io',
          activeEnvironment: 'test',
          isProduction: false,
          isLocalhost: true,
          environments: { test: testConn, live: null },
        }),
      )
      expect(localTestHtml).not.toContain('Stripe is running in Test Mode on a production site')
      expect(localTestHtml).toContain('Localhost always uses Test Mode')

      // Production + Live Mode -> NO production warning, shows saved Test account note
      const prodLiveHtml = renderPanel(
        React.createElement(SharedExpressConnectField, {
          provider: 'stripe',
          mode: 'express',
          connection: liveConn,
          directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
          brokerUrl: 'https://billing.bunyaan.io',
          activeEnvironment: 'live',
          isProduction: true,
          isLocalhost: false,
          environments: { test: testConn, live: liveConn },
        }),
      )
      expect(prodLiveHtml).not.toContain('Stripe is running in Test Mode on a production site')
      expect(prodLiveHtml).toContain('Live Mode')
      expect(prodLiveHtml).toContain('Test account also saved')
      expect(prodLiveHtml).toContain('https://dashboard.stripe.com/acct_live_99')
    })

    it('renders global StripeTestModeBanner when visible and hides when inactive', () => {
      const visibleHtml = renderPanel(
        React.createElement(StripeTestModeBanner, {
          initialVisible: true,
          hasLiveConnected: false,
        }),
      )
      expect(visibleHtml).toContain('Stripe Express is in Test Mode on this production site')
      expect(visibleHtml).toContain('/admin/globals/payment-settings')
      expect(visibleHtml).toContain('Go Live in Payment Settings')

      const hiddenHtml = renderPanel(
        React.createElement(StripeTestModeBanner, {
          initialVisible: false,
          hasLiveConnected: true,
        }),
      )
      expect(hiddenHtml).toBe('')
    })
  })

  describe('Legacy compatibility, localhost detection, and plugin wiring', () => {
    it('preserves existing pre-dual-mode production stores as Live and classifies localhost vs production URLs', () => {
      expect(isLocalhostUrl('http://localhost:3030')).toBe(true)
      expect(isLocalhostUrl('http://127.0.0.1:3000')).toBe(true)
      expect(isLocalhostUrl('https://mystore.com')).toBe(false)
      expect(isProductionRuntime(new Headers({ host: 'mystore.com' }))).toBe(true)
      expect(isProductionRuntime(new Headers({ host: 'localhost:3030' }))).toBe(false)

      const legacyLiveSection = {
        enabled: true,
        expressSiteId: 'site_legacy_1',
        expressGatewaySecret: 'gsec_legacy_1',
        expressAccountId: 'acct_legacy_live',
        expressPublishableKey: 'pk_live_legacy',
        expressStatus: 'connected',
      }
      expect(resolveActiveStripeExpressEnvironment(legacyLiveSection)).toBe('live')
      expect(resolveStripeExpressSlot(legacyLiveSection, 'live')?.accountId).toBe(
        'acct_legacy_live',
      )
      expect(resolveStripeExpressSlot(legacyLiveSection, 'test')).toBeNull()

      const emptySection = { enabled: false }
      expect(resolveActiveStripeExpressEnvironment(emptySection)).toBe('test')
    })

    it('registers expressConnectSwitchModeEndpoint and global StripeTestModeBannerServer in asaasPaymentsPlugin', () => {
      const result = asaasPaymentsPlugin()({
        collections: [],
        globals: [],
        endpoints: [],
        admin: {},
      } as any)

      expect(
        result.endpoints?.some(
          (e) => e.path === '/payments/express/:provider/mode' && e.method === 'post',
        ),
      ).toBe(true)
      expect(result.admin?.components?.header).toContain(
        '@bunyaan/asaas/admin/StripeTestModeBannerServer#StripeTestModeBannerServer',
      )
    })

    it('resolves deployed subdomain origins over build-time localhost:3030 and enforces Test-only on localhost', async () => {
      const originalNodeEnv = process.env.NODE_ENV
      const originalNextPublicUrl = process.env.NEXT_PUBLIC_SERVER_URL
      const originalPayloadPublicUrl = process.env.PAYLOAD_PUBLIC_SERVER_URL

      try {
        // 1. Subdomain in X-Forwarded-Host beats stale localhost:3030 env var
        process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
        expect(readRuntimeServerUrl()).toBe('http://localhost:3030')
        expect(
          resolveRequestStoreOrigin(
            new Headers({
              'x-forwarded-host': 'test.asaas.foundation',
              'x-forwarded-proto': 'https',
              host: 'localhost:3030',
            }),
            'http://localhost:3030/api/payments/express/stripe/start',
          ),
        ).toBe('https://test.asaas.foundation')

        // 2. Internal proxy bind host in production falls back to runtime non-localhost URL
        ;(process.env as any).NODE_ENV = 'production'
        process.env.NEXT_PUBLIC_SERVER_URL = 'https://test.asaas.foundation'
        expect(
          resolveRequestStoreOrigin(
            new Headers({ host: '0.0.0.0:3030' }),
            'http://0.0.0.0:3030/api/payments/express/stripe/start',
          ),
        ).toBe('https://test.asaas.foundation')
        expect(isProductionRuntime(new Headers({ host: '0.0.0.0:3030' }))).toBe(true)

        // 3. Local dev preserves exact localhost port even when env points elsewhere or is unset
        ;(process.env as any).NODE_ENV = 'development'
        delete process.env.NEXT_PUBLIC_SERVER_URL
        delete process.env.PAYLOAD_PUBLIC_SERVER_URL
        expect(
          resolveRequestStoreOrigin(
            new Headers({ host: 'localhost:3030' }),
            'http://localhost:3030/api/payments/express/stripe/start',
          ),
        ).toBe('http://localhost:3030')

        // 4. End-to-end start endpoint on deployed subdomain with stale localhost env
        const mockPayload = createMockPayload({ stripe: { enabled: false } })
        process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
        const subdomainStart = await expressConnectStartEndpoint.handler({
          url: 'http://localhost:3030/api/payments/express/stripe/start',
          routeParams: { provider: 'stripe' },
          headers: new Headers({
            'x-forwarded-host': 'test.asaas.foundation',
            'x-forwarded-proto': 'https',
          }),
          user: { id: 'admin_sub', role: 'admin' },
          payload: mockPayload,
        } as any)
        expect(subdomainStart.status).toBe(302)
        const subUrl = new URL(subdomainStart.headers.get('Location')!)
        expect(subUrl.searchParams.get('siteUrl')).toBe('https://test.asaas.foundation')
        expect(subUrl.searchParams.get('callbackUrl')).toBe(
          'https://test.asaas.foundation/api/payments/express/stripe/callback',
        )
        expect(subUrl.searchParams.get('mode')).toBe('test')
        expect(subdomainStart.headers.get('Set-Cookie')).toContain('Secure')

        // 5. Localhost developer connects seamlessly in Test Mode (non-Secure cookie)
        delete process.env.NEXT_PUBLIC_SERVER_URL
        const localStart = await expressConnectStartEndpoint.handler({
          url: 'http://localhost:3030/api/payments/express/stripe/start',
          routeParams: { provider: 'stripe' },
          headers: new Headers({ host: 'localhost:3030' }),
          user: { id: 'admin_dev', role: 'admin' },
          payload: mockPayload,
        } as any)
        expect(localStart.status).toBe(302)
        const localUrl = new URL(localStart.headers.get('Location')!)
        expect(localUrl.searchParams.get('siteUrl')).toBe('http://localhost:3030')
        expect(localUrl.searchParams.get('callbackUrl')).toBe(
          'http://localhost:3030/api/payments/express/stripe/callback',
        )
        expect(localUrl.searchParams.get('mode')).toBe('test')
        const localCookieHeader = localStart.headers.get('Set-Cookie')!
        expect(localCookieHeader).not.toContain('Secure')
        const localCookie = localCookieHeader.split(';')[0]
        const localState = localUrl.searchParams.get('state')!

        // 6. Localhost callback rejects a Live account even if a broker ever returns one
        const fetchMock = vi.fn().mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: {
                siteId: 'site_live_bad',
                gatewaySecret: 'gsec_live_bad',
                accountId: 'acct_live_bad',
                publishableKey: 'pk_live_not_allowed_on_localhost',
                status: 'connected',
                mode: 'live',
              },
            }),
            { status: 200 },
          ),
        )
        vi.stubGlobal('fetch', fetchMock)

        const rejectedLiveCb = await expressConnectCallbackEndpoint.handler({
          url: `http://localhost:3030/api/payments/express/stripe/callback?code=c1&state=${localState}`,
          routeParams: { provider: 'stripe' },
          headers: new Headers({ host: 'localhost:3030', cookie: localCookie }),
          user: { id: 'admin_dev', role: 'admin' },
          payload: mockPayload,
        } as any)
        expect(rejectedLiveCb.status).toBe(302)
        expect(rejectedLiveCb.headers.get('Location')).toContain(
          'http://localhost:3030/admin/globals/payment-settings?expressError=',
        )
        expect(mockPayload.getStored().stripe.expressLive).toBeUndefined()
      } finally {
        ;(process.env as any).NODE_ENV = originalNodeEnv
        if (originalNextPublicUrl === undefined) {
          delete process.env.NEXT_PUBLIC_SERVER_URL
        } else {
          process.env.NEXT_PUBLIC_SERVER_URL = originalNextPublicUrl
        }
        if (originalPayloadPublicUrl === undefined) {
          delete process.env.PAYLOAD_PUBLIC_SERVER_URL
        } else {
          process.env.PAYLOAD_PUBLIC_SERVER_URL = originalPayloadPublicUrl
        }
      }
    })
  })
})
