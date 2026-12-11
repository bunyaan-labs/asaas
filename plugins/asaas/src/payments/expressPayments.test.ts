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
import {
  EXPRESS_OAUTH_STATE_COOKIE,
  expressConnectCallbackEndpoint,
  expressConnectDisconnectEndpoint,
  expressConnectStartEndpoint,
} from './endpoints/expressConnect'
import { mollieWebhookEndpoint } from './endpoints/mollieWebhook'
import { stripeWebhookEndpoint } from './endpoints/stripeWebhook'
import {
  DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
  DEFAULT_BUNYAAN_CONNECT_PAGE_URL,
  getExpressBrokerBaseUrl,
  getExpressConnectPageUrl,
  resolveMollieOperatingMode,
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
        if (clone?.stripe) delete clone.stripe.expressGatewaySecret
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

    it('locks expressGatewaySecret read & update access on both stripe and mollie tabs', () => {
      for (const tabName of ['stripe', 'mollie'] as const) {
        const fields = getTabFields(tabName)
        const secretField = fields.find((f) => f.name === 'expressGatewaySecret')
        expect(secretField).toBeDefined()
        expect(secretField.admin?.hidden).toBe(true)
        expect(secretField.access.read({ req: {} as any })).toBe(false)
        expect(secretField.access.update({ req: {} as any })).toBe(false)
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

      // 3. Valid callback exchanges one-time code server-to-server for gatewaySecret
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              siteId: 'site_store_1',
              gatewaySecret: 'gsec_live_secret_xyz',
              accountId: 'acct_express_999',
              accountName: 'Acme Store LLC',
              accountEmail: 'owner@acme.test',
              publishableKey: 'pk_live_bunyaan_platform',
              chargesEnabled: true,
              payoutsEnabled: true,
              status: 'connected',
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
        'https://shop.example.com/admin/globals/payment-settings?expressSuccess=stripe',
      )
      expect(fetchMock).toHaveBeenCalledWith(
        'https://billing.bunyaan.io/api/v1/express/stripe/exchange',
        expect.objectContaining({ method: 'POST' }),
      )

      const stored = mockPayload.getStored()
      expect(stored.stripe.enabled).toBe(true)
      expect(stored.stripe.applePayEnabled).toBe(true) // preserves sibling fields
      expect(stored.stripe.expressSiteId).toBe('site_store_1')
      expect(stored.stripe.expressGatewaySecret).toBe('gsec_live_secret_xyz')
      expect(stored.stripe.expressAccountId).toBe('acct_express_999')
      expect(stored.stripe.expressPublishableKey).toBe('pk_live_bunyaan_platform')
      expect(stored.stripe.expressStatus).toBe('connected')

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
      expect(discJson).toEqual({ ok: true, provider: 'stripe', status: 'disconnected' })
      expect(mockPayload.getStored().stripe.expressGatewaySecret).toBe('')
      expect(mockPayload.getStored().stripe.expressStatus).toBe('disconnected')
      expect(mockPayload.getStored().stripe.enabled).toBe(false)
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
  })
})
