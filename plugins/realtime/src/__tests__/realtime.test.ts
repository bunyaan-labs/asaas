import crypto from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearNotificationTemplates,
  dispatchEmail,
  dispatchPush,
  dispatchSMS,
  dispatchViaSaasGateway,
  encryptWebPushPayload,
  generateVapidKeys,
  buildVapidAuthHeader,
  isWithinQuietHours,
  registerNotificationTemplates,
  resolveAllowedChannels,
  resolveEventChannelTemplate,
  sendNotification,
  dispatchTelegram,
  dispatchWhatsApp,
  realtimePlugin,
  notify,
  resolveBrandIdentity,
  createTelegramStartToken,
  sanitizeNotificationData,
  buildSafeRealtimeEventData,
  createNotificationSettingsGlobal,
  authenticateAndMeterManagedUsage,
  getManagedBillingStatus,
  getManagedUsageAnalytics,
  MANAGED_ANALYTICS_GATE_MESSAGE,
  recordManagedChannelOutcome,
  resetManagedQuotaMemoryStore,
  signManagedRequest,
  cacheTenantEntitlement,
} from '../index'
import { createPushSubscriptionsCollection } from '../collections/PushSubscriptions'

function createMockPayload(overrides: Record<string, any> = {}) {
  return {
    sendEmail: vi.fn().mockResolvedValue(undefined),
    sendSMS: vi.fn().mockResolvedValue(undefined),
    findGlobal: vi.fn().mockResolvedValue({
      enabled: true,
      emailEnabled: true,
      smsEnabled: true,
      wsEnabled: true,
      pushEnabled: true,
      appriseEnabled: true,
      whatsappEnabled: true,
      telegramEnabled: true,
    }),
    find: vi.fn().mockResolvedValue({ docs: [] }),
    create: vi.fn().mockResolvedValue({ id: 'created-1' }),
    update: vi.fn().mockResolvedValue({ id: 'updated-1' }),
    delete: vi.fn().mockResolvedValue({ id: 'deleted-1' }),
    logger: {
      warn: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    },
    config: { custom: {} },
    ...overrides,
  } as any
}

describe('@bunyaan/payload-realtime standalone engine', () => {
  beforeEach(() => {
    clearNotificationTemplates()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('standalone template registry (zero hardcoded domain templates)', () => {
    it('ships with zero hardcoded domain templates until registered by host or ecosystem plugin', async () => {
      const result = await resolveEventChannelTemplate({
        event: 'ORDER_PLACED',
        channel: 'email',
        locale: 'en',
      })
      expect(result).toBeNull()
    })

    it('registers developer templates and supports partial per-channel and per-locale overrides', async () => {
      registerNotificationTemplates({
        INVOICE_PAID: {
          category: 'orders',
          email: (ctx) => ({
            subject: `Invoice #${ctx.data?.invoiceId} Paid`,
            content: `<p>Amount: ${ctx.data?.amount}</p>`,
          }),
          sms: (ctx) => `Invoice #${ctx.data?.invoiceId} paid (${ctx.data?.amount}).`,
          push: {
            title: 'Payment Received',
            body: 'Your invoice has been marked paid.',
          },
        },
      })

      registerNotificationTemplates({
        INVOICE_PAID: {
          sms: (ctx) => `Updated SMS for #${ctx.data?.invoiceId}`,
        },
      })

      registerNotificationTemplates({
        ar: {
          INVOICE_PAID: {
            sms: (ctx) => `تم دفع الفاتورة #${ctx.data?.invoiceId}`,
          },
        },
      })

      const email = await resolveEventChannelTemplate({
        event: 'INVOICE_PAID',
        channel: 'email',
        locale: 'en',
        data: { invoiceId: 'INV-42', amount: '$99' },
      })
      const smsEn = await resolveEventChannelTemplate({
        event: 'INVOICE_PAID',
        channel: 'sms',
        locale: 'en',
        data: { invoiceId: 'INV-42', amount: '$99' },
      })
      const smsAr = await resolveEventChannelTemplate({
        event: 'INVOICE_PAID',
        channel: 'sms',
        locale: 'ar',
        data: { invoiceId: 'INV-42', amount: '$99' },
      })
      const pushArFallback = await resolveEventChannelTemplate({
        event: 'INVOICE_PAID',
        channel: 'push',
        locale: 'ar',
      })

      expect(email?.subject).toBe('Invoice #INV-42 Paid')
      expect(smsEn?.body).toBe('Updated SMS for #INV-42')
      expect(smsAr?.body).toBe('تم دفع الفاتورة #INV-42')
      expect(pushArFallback?.title).toBe('Payment Received')
    })
  })

  describe('sendNotification(event, [channels], options) & channel aliases', () => {
    it('dispatches across multiple requested channels including socket & in-app aliases', async () => {
      registerNotificationTemplates({
        DEPLOY_FINISHED: {
          email: { subject: 'Deploy Complete', content: '<p>Build v2.1 is live.</p>' },
          sms: 'Deploy v2.1 finished cleanly.',
          realtime: { title: 'Deploy Live', body: 'Production updated.' },
          alert: { title: 'Deploy Live', body: 'Production updated.' },
        },
      })

      const fetchMock = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      vi.stubGlobal('fetch', fetchMock)

      const payload = createMockPayload({
        findGlobal: vi.fn().mockResolvedValue({
          enabled: true,
          emailEnabled: true,
          smsEnabled: true,
          wsEnabled: true,
          soketiUrl: 'https://soketi.example.test',
          appId: 'app-1',
          appKey: 'key-1',
          appSecret: 'secret-1',
          telegramEnabled: true,
          telegramBotToken: 'bot-token',
          telegramChatId: 'chat-99',
        }),
      })

      const res = await sendNotification(
        'DEPLOY_FINISHED',
        ['email', 'sms', 'socket', 'in-app', 'telegram'],
        {
          to: 'ops@example.test',
          phone: '+15550001111',
          userId: 'user-1',
          payload,
        },
      )

      expect(res?.success).toBe(true)
      expect(res?.channelsDispatched).toEqual(
        expect.arrayContaining(['email', 'sms', 'realtime', 'alert', 'telegram']),
      )

      expect(payload.sendEmail).toHaveBeenCalledTimes(1)
      expect(payload.sendSMS).toHaveBeenCalledTimes(1)
      expect(payload.create).toHaveBeenCalled()
    })

    it('supports legacy 5-argument signature cleanly', async () => {
      registerNotificationTemplates({
        LEGACY_EVENT: {
          email: { subject: 'Legacy Notice', content: '<p>Hello</p>' },
        },
      })

      const payload = createMockPayload()
      await sendNotification('email', 'LEGACY_EVENT', 'legacy@example.test', undefined, payload)

      expect(payload.sendEmail).toHaveBeenCalledTimes(1)
      expect(payload.sendEmail.mock.calls[0]?.[0]?.to).toBe('legacy@example.test')
    })
  })

  describe('graceful degradation & structured logging', () => {
    it('fails silently with structured warnings when channels are disabled, unconfigured, or erroring', async () => {
      const payload = createMockPayload({
        sendEmail: vi.fn().mockRejectedValue(new Error('SMTP connection refused')),
        sendSMS: undefined,
        findGlobal: vi.fn().mockResolvedValue({
          enabled: true,
          emailEnabled: true,
          smsEnabled: true,
          pushEnabled: true,
          appriseEnabled: true,
          whatsappEnabled: true,
          telegramEnabled: true,
          // Deliberately omit Twilio, VAPID, Apprise, Telegram credentials
        }),
      })

      const emailRes = await dispatchEmail({
        payload,
        to: 'user@example.test',
        subject: 'Hello',
        html: '<p>Hi</p>',
      })
      const smsRes = await dispatchSMS({ payload, to: '+15551234567', body: 'Test SMS' })
      const pushRes = await dispatchPush({
        payload,
        notification: { title: 'Test', body: 'Body' },
      })
      const waRes = await dispatchWhatsApp({ payload, body: 'Hello WhatsApp' })
      const tgRes = await dispatchTelegram({ payload, body: 'Hello Telegram' })

      expect(emailRes.success).toBe(false)
      expect(smsRes.success).toBe(false)
      expect(pushRes.success).toBe(false)
      expect(waRes.success).toBe(false)
      expect(tgRes.success).toBe(false)
      expect(payload.logger.warn.mock.calls.length).toBeGreaterThanOrEqual(5)
    })

    it('halts dispatch with warning when global notifications toggle is false', async () => {
      const payload = createMockPayload({
        findGlobal: vi.fn().mockResolvedValue({ enabled: false }),
      })

      const res = await dispatchEmail({
        payload,
        to: 'user@example.test',
        subject: 'Blocked',
        html: '<p>Should not send</p>',
      })

      expect(res.success).toBe(false)
      expect(payload.sendEmail).not.toHaveBeenCalled()
      expect(payload.logger.warn).toHaveBeenCalled()
    })
  })

  describe('Web Push RFC 8291 cryptography & VAPID JWT', () => {
    it('generates valid P-256 VAPID keys, ES256 VAPID Authorization headers, and aes128gcm ciphertext', () => {
      const vapid = generateVapidKeys()
      const pubBytes = Buffer.from(vapid.publicKey, 'base64url')
      const privBytes = Buffer.from(vapid.privateKey, 'base64url')

      expect(pubBytes.length).toBe(65)
      expect(pubBytes[0]).toBe(0x04)
      expect(privBytes.length).toBe(32)

      const authHeader = buildVapidAuthHeader({
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
        subject: 'ops@bunyaan.io',
        publicKey: vapid.publicKey,
        privateKey: vapid.privateKey,
      })

      expect(authHeader.startsWith('vapid t=')).toBe(true)
      expect(authHeader.endsWith(`, k=${vapid.publicKey}`)).toBe(true)

      const jwt = authHeader.slice('vapid t='.length, authHeader.indexOf(', k='))
      const [hdr, pay, sig] = jwt.split('.')
      const parsedHeader = JSON.parse(Buffer.from(hdr, 'base64url').toString('utf8'))
      const parsedPayload = JSON.parse(Buffer.from(pay, 'base64url').toString('utf8'))
      expect(parsedHeader).toEqual({ typ: 'JWT', alg: 'ES256' })
      expect(parsedPayload.aud).toBe('https://fcm.googleapis.com')
      expect(parsedPayload.sub).toBe('mailto:ops@bunyaan.io')
      expect(Buffer.from(sig, 'base64url').length).toBe(64)

      // Subscriber ECDH keypair + 16-byte auth secret
      const subscriberECDH = crypto.createECDH('prime256v1')
      subscriberECDH.generateKeys()
      const p256dh = subscriberECDH.getPublicKey(undefined, 'uncompressed').toString('base64url')
      const auth = crypto.randomBytes(16).toString('base64url')

      const encrypted = encryptWebPushPayload(
        Buffer.from(JSON.stringify({ title: 'Hi', body: 'Encrypted payload' }), 'utf8'),
        p256dh,
        auth,
      )

      // RFC 8188 header: 16B salt + 4B rs (4096) + 1B idlen (65) + 65B AS public key + ciphertext
      expect(encrypted.length).toBeGreaterThan(86 + 16)
      expect(encrypted.readUInt32BE(16)).toBe(4096)
      expect(encrypted[20]).toBe(65)
      expect(encrypted[21]).toBe(0x04)
    })
  })

  describe('preference routing & quiet hours', () => {
    it('evaluates overnight quiet hours accurately', () => {
      const qh = { enabled: true, startHour: 22, endHour: 7, timezoneOffsetMinutes: 0 }
      expect(isWithinQuietHours(qh, new Date('2026-01-01T23:30:00Z'))).toBe(true)
      expect(isWithinQuietHours(qh, new Date('2026-01-02T03:00:00Z'))).toBe(true)
      expect(isWithinQuietHours(qh, new Date('2026-01-02T12:00:00Z'))).toBe(false)
    })

    it('filters channels by category preferences & quiet hours while allowing critical bypass', async () => {
      const payload = createMockPayload({
        find: vi.fn().mockResolvedValue({
          docs: [
            {
              categories: [
                {
                  category: 'marketing',
                  email: false,
                  push: true,
                  sms: true,
                  inApp: true,
                },
              ],
              quietHours: {
                enabled: true,
                startHour: 22,
                endHour: 7,
                timezoneOffsetMinutes: 0,
              },
            },
          ],
        }),
      })

      const filtered = await resolveAllowedChannels({
        payload,
        userId: 'u-1',
        event: 'PROMO_DROP',
        category: 'marketing',
        requestedChannels: ['email', 'push', 'sms', 'in-app'],
        now: new Date('2026-01-01T23:30:00Z'),
      })

      // email opted out via category; push & sms suppressed by quietHours; in-app remains
      expect(filtered).toEqual(['in-app'])

      const criticalChannels = await resolveAllowedChannels({
        payload,
        userId: 'u-1',
        event: 'OTP_VERIFICATION',
        category: 'security',
        requestedChannels: ['email', 'sms', 'push'],
        critical: true,
        now: new Date('2026-01-01T23:30:00Z'),
      })

      expect(criticalChannels).toEqual(['email', 'sms', 'push'])
    })
  })

  describe('SaaS Gateway dispatcher', () => {
    it('returns handled: false in self-hosted mode and flags HTTP 429 quota exceeded silently', async () => {
      const payload = createMockPayload()

      const skipped = await dispatchViaSaasGateway({
        payload,
        settings: { enabled: true, mode: 'self-hosted' },
        event: 'ORDER_PLACED',
        channels: ['email'],
      })
      expect(skipped.handled).toBe(false)

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('Monthly SMS quota exhausted', { status: 429 })),
      )

      const throttled = await dispatchViaSaasGateway({
        payload,
        settings: {
          enabled: true,
          mode: 'saas',
          saasApiKey: 'sk_live_test_123',
          tenantId: 'tenant-a',
        },
        event: 'ORDER_PLACED',
        channels: ['sms', 'whatsapp'],
      })

      expect(throttled.handled).toBe(true)
      expect(throttled.success).toBe(false)
      expect(throttled.quotaExceeded).toBe(true)
      expect(throttled.status).toBe(429)
      expect(payload.logger.warn).toHaveBeenCalled()
    })
  })

  describe('payload sanitization & scoped WebSocket channel security', () => {
    it('strips non-serializable framework fields, circular refs, and caps oversized Soketi data', () => {
      const circular: Record<string, any> = {
        contactId: 'cnt_1',
        name: 'Tariq',
        collections: { users: {} },
        config: { custom: {} },
        find: () => {},
      }
      circular.self = circular

      const sanitized = sanitizeNotificationData({
        contactId: 'cnt_1',
        title: 'New Contact',
        payload: circular,
        req: { headers: { get: () => 'foo' }, text: async () => '' },
        nested: {
          keepMe: 'ok',
          req: { url: 'http://localhost', text: async () => '', headers: new Headers() },
          recursive: circular,
        },
        dateField: new Date('2026-11-14T12:00:00Z'),
      })

      expect(sanitized).not.toHaveProperty('payload')
      expect(sanitized).not.toHaveProperty('req')
      expect(sanitized.contactId).toBe('cnt_1')
      expect(sanitized.dateField).toBe('2026-11-14T12:00:00.000Z')
      expect((sanitized.nested as any).keepMe).toBe('ok')
      expect(sanitized.nested as any).not.toHaveProperty('req')

      const hugeDescription = 'A'.repeat(20000)
      const jsonStr = buildSafeRealtimeEventData(
        {
          title: 'Large Order',
          description: hugeDescription,
          url: '/admin/collections/orders/ord_1',
          alertType: 'order_placed',
          massiveItems: Array.from({ length: 80 }, (_, idx) => ({
            title: `Product ${idx} ${'x'.repeat(200)}`,
          })),
        },
        1700000000000,
        8500,
      )

      expect(Buffer.byteLength(jsonStr, 'utf8')).toBeLessThanOrEqual(8500)
      const parsed = JSON.parse(jsonStr)
      expect(parsed.title).toBe('Large Order')
      expect(parsed.url).toBe('/admin/collections/orders/ord_1')
      expect(parsed.alertType).toBe('order_placed')
      expect(parsed.timestamp).toBe(1700000000000)
    })

    it('routes admin realtime alerts only to private-admin-notifications and user alerts only to private-user-<id>', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
      vi.stubGlobal('fetch', fetchMock)

      const selfHostedSettings = {
        enabled: true,
        mode: 'self-hosted',
        wsEnabled: true,
        wsHost: 'socket.example.com',
        wsPort: 443,
        wsForceTLS: true,
        wsAppId: 'app_1',
        wsAppKey: 'key_1',
        wsAppSecret: 'secret_1',
      }

      const payload = createMockPayload({
        findGlobal: vi.fn().mockResolvedValue(selfHostedSettings),
        find: vi.fn().mockImplementation(({ collection }: { collection: string }) => {
          if (collection === 'users') {
            return Promise.resolve({
              docs: [{ id: 'admin_1', email: 'admin@example.com', role: 'admin' }],
            })
          }
          return Promise.resolve({ docs: [] })
        }),
      })

      await notify({
        event: 'CONTACT_SUBMITTED',
        data: { contactId: 'cnt_99', payload, req: { headers: {} } },
        recipients: 'admins',
        channels: ['realtime'],
        payload,
        subject: 'New Contact',
        content: 'Message body',
      })

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const adminCallBody = JSON.parse(fetchMock.mock.calls[0][1].body as string)
      expect(adminCallBody.channels).toEqual(['private-admin-notifications'])
      const adminEventData = JSON.parse(adminCallBody.data)
      expect(adminEventData.contactId).toBe('cnt_99')
      expect(adminEventData).not.toHaveProperty('payload')
      expect(adminEventData).not.toHaveProperty('req')

      fetchMock.mockClear()

      await notify({
        event: 'ORDER_PLACED',
        data: { orderId: 'ord_55' },
        recipients: ['user_42'],
        channels: ['realtime'],
        payload,
        subject: 'Order Confirmed',
        content: 'Order #ord_55 confirmed',
      })

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const userCallBody = JSON.parse(fetchMock.mock.calls[0][1].body as string)
      expect(userCallBody.channels).toEqual(['private-user-user_42'])
    })

    it('enforces user & role authorization on /api/ws/auth channel signing', async () => {
      const configured = realtimePlugin({
        injectCollections: {
          notificationPreferences: false,
          realtimeLogs: false,
          alerts: false,
          pushSubscriptions: false,
        },
      })({
        collections: [],
        globals: [],
        endpoints: [],
      } as any)

      const authEndpoint = configured.endpoints?.find((ep: any) => ep.path === '/ws/auth')
      expect(authEndpoint).toBeDefined()

      const mockPayload = createMockPayload({
        findGlobal: vi.fn().mockResolvedValue({
          mode: 'self-hosted',
          wsAppKey: 'pub_key',
          wsAppSecret: 'priv_secret',
        }),
      })

      const makeAuthReq = (channelName: string, user: any) => ({
        payload: mockPayload,
        user,
        headers: new Headers(),
        text: async () => `socket_id=123.456&channel_name=${encodeURIComponent(channelName)}`,
      })

      const anonRes = await authEndpoint!.handler(makeAuthReq('private-user-u1', null) as any)
      expect(anonRes.status).toBe(401)

      const wrongUserRes = await authEndpoint!.handler(
        makeAuthReq('private-user-u2', { id: 'u1', role: 'user' }) as any,
      )
      expect(wrongUserRes.status).toBe(403)

      const nonAdminOnAdminRes = await authEndpoint!.handler(
        makeAuthReq('private-admin-notifications', { id: 'u1', role: 'user' }) as any,
      )
      expect(nonAdminOnAdminRes.status).toBe(403)

      const editorInStandaloneRes = await authEndpoint!.handler(
        makeAuthReq('private-admin-notifications', { id: 'ed1', role: 'editor' }) as any,
      )
      expect(editorInStandaloneRes.status).toBe(403)

      const validUserRes = await authEndpoint!.handler(
        makeAuthReq('private-user-u1', { id: 'u1', role: 'user' }) as any,
      )
      expect(validUserRes.status).toBe(200)
      const validUserJson = (await validUserRes.json()) as { auth: string }
      const expectedUserSig = crypto
        .createHmac('sha256', 'priv_secret')
        .update('123.456:private-user-u1')
        .digest('hex')
      expect(validUserJson.auth).toBe(`pub_key:${expectedUserSig}`)

      const validAdminRes = await authEndpoint!.handler(
        makeAuthReq('private-admin-notifications', { id: 'adm1', role: 'admin' }) as any,
      )
      expect(validAdminRes.status).toBe(200)
    })

    it('supports custom isAdmin callback across /ws/auth, recipients:"admins", and collection/global access', async () => {
      const configured = realtimePlugin({
        isAdmin: (user: any) =>
          Boolean(user && (user.role === 'owner' || user.isOpsAdmin === true)),
      })({
        collections: [],
        globals: [],
        endpoints: [],
      } as any)

      // 1. /ws/auth honors the custom isAdmin callback (rejecting hardcoded admin/editor)
      const authEndpoint = configured.endpoints?.find((ep: any) => ep.path === '/ws/auth')
      expect(authEndpoint).toBeDefined()

      const mockPayload = createMockPayload({
        config: configured,
        findGlobal: vi.fn().mockResolvedValue({
          enabled: true,
          mode: 'self-hosted',
          emailEnabled: true,
          wsEnabled: true,
          wsHost: 'socket.example.com',
          wsAppKey: 'pub_key',
          wsAppSecret: 'priv_secret',
        }),
        find: vi.fn().mockImplementation(({ collection }: { collection: string }) => {
          if (collection === 'users') {
            return Promise.resolve({
              docs: [
                { id: 'u_member', email: 'member@example.com', role: 'member' },
                { id: 'u_editor', email: 'editor@example.com', role: 'editor' },
                { id: 'u_owner', email: 'owner@example.com', role: 'owner' },
                { id: 'u_ops', email: 'ops@example.com', role: 'staff', isOpsAdmin: true },
              ],
            })
          }
          return Promise.resolve({ docs: [] })
        }),
      })

      const makeAuthReq = (channelName: string, user: any) => ({
        payload: mockPayload,
        user,
        headers: new Headers(),
        text: async () => `socket_id=123.456&channel_name=${encodeURIComponent(channelName)}`,
      })

      expect(
        (
          await authEndpoint!.handler(
            makeAuthReq('private-admin-notifications', { id: 'u_editor', role: 'editor' }) as any,
          )
        ).status,
      ).toBe(403)
      expect(
        (
          await authEndpoint!.handler(
            makeAuthReq('private-admin-notifications', { id: 'u_admin', role: 'admin' }) as any,
          )
        ).status,
      ).toBe(403)
      expect(
        (
          await authEndpoint!.handler(
            makeAuthReq('private-admin-notifications', { id: 'u_owner', role: 'owner' }) as any,
          )
        ).status,
      ).toBe(200)
      expect(
        (
          await authEndpoint!.handler(
            makeAuthReq('private-admin-notifications', {
              id: 'u_ops',
              role: 'staff',
              isOpsAdmin: true,
            }) as any,
          )
        ).status,
      ).toBe(200)

      // 2. notify({ recipients: 'admins' }) routes emails only to users passing custom isAdmin
      await notify({
        event: 'OPS_INCIDENT',
        recipients: 'admins',
        channels: ['email'],
        payload: mockPayload,
        subject: 'Ops Alert',
        content: 'Escalation triggered',
      })

      expect(mockPayload.sendEmail).toHaveBeenCalledTimes(2)
      const emailedAddresses = mockPayload.sendEmail.mock.calls.map((c: any[]) => c[0].to)
      expect(emailedAddresses).toEqual(['owner@example.com', 'ops@example.com'])

      // 3. Collections & settings global access checks honor the custom isAdmin callback
      const alertsCol = configured.collections?.find((c: any) => c.slug === 'alerts') as any
      const prefsCol = configured.collections?.find(
        (c: any) => c.slug === 'notification-preferences',
      ) as any
      const pushCol = configured.collections?.find(
        (c: any) => c.slug === 'push-subscriptions',
      ) as any
      const settingsGlobal = configured.globals?.find(
        (g: any) => g.slug === 'notification-settings',
      ) as any

      expect(
        alertsCol.access.read({ req: { user: { id: 'o1', role: 'owner' }, payload: mockPayload } }),
      ).toBe(true)
      expect(
        alertsCol.access.read({
          req: { user: { id: 'ed1', role: 'editor' }, payload: mockPayload },
        }),
      ).toEqual({ recipient: { equals: 'ed1' } })

      expect(
        prefsCol.access.read({ req: { user: { id: 'o1', role: 'owner' }, payload: mockPayload } }),
      ).toBe(true)
      expect(
        prefsCol.access.read({ req: { user: { id: 'm1', role: 'member' }, payload: mockPayload } }),
      ).toEqual({ user: { equals: 'm1' } })

      expect(
        pushCol.access.read({ req: { user: { id: 'o1', role: 'owner' }, payload: mockPayload } }),
      ).toBe(true)
      expect(
        pushCol.access.read({
          req: { user: { id: 's1', role: 'super-admin' }, payload: mockPayload },
        }),
      ).toEqual({ user: { equals: 's1' } })

      expect(
        settingsGlobal.access.update({
          req: { user: { id: 'o1', role: 'owner' }, payload: mockPayload },
        }),
      ).toBe(true)
      expect(
        settingsGlobal.access.update({
          req: { user: { id: 'm1', role: 'member' }, payload: mockPayload },
        }),
      ).toBe(false)
    })
  })
})

describe('PushSubscriptions collection UX & access', () => {
  it('hides PushSubscriptions from the Admin UI by default while allowing opt-in visibility', () => {
    const defaultHiddenCol = createPushSubscriptionsCollection()
    expect(defaultHiddenCol.admin?.hidden).toBe(true)

    const visibleCol = createPushSubscriptionsCollection({ hidden: false })
    expect(visibleCol.admin?.hidden).toBe(false)

    const defaultPluginConfig = realtimePlugin({})({} as any)
    const injectedDefault = defaultPluginConfig.collections?.find(
      (c) => c.slug === 'push-subscriptions',
    )
    expect(injectedDefault?.admin?.hidden).toBe(true)

    const debugPluginConfig = realtimePlugin({ push: { showInAdmin: true } })({} as any)
    const injectedVisible = debugPluginConfig.collections?.find(
      (c) => c.slug === 'push-subscriptions',
    )
    expect(injectedVisible?.admin?.hidden).toBe(false)
  })

  it('provides bilingual labels, collection description, field hints, and custom UserPickerField', () => {
    const pushSubs = createPushSubscriptionsCollection()

    expect(pushSubs.labels).toEqual({
      singular: { en: 'Push Subscription', ar: 'اشتراك إشعارات الدفع' },
      plural: { en: 'Push Subscriptions', ar: 'اشتراكات إشعارات الدفع' },
    })
    expect(pushSubs.admin?.description).toEqual(
      expect.objectContaining({
        en: expect.any(String),
        ar: expect.any(String),
      }),
    )

    const fields = pushSubs.fields as any[]
    const userField = fields.find((f) => f.name === 'user')
    const endpointField = fields.find((f) => f.name === 'endpoint')
    const keysField = fields.find((f) => f.name === 'keys')
    const deviceLabelField = fields.find((f) => f.name === 'deviceLabel')
    const userAgentField = fields.find((f) => f.name === 'userAgent')
    const activeField = fields.find((f) => f.name === 'active')

    expect(userField?.admin?.allowCreate).toBe(false)
    expect(userField?.admin?.components?.Field).toBe(
      '@bunyaan/payload-realtime/admin/UserPickerField#UserPickerField',
    )

    const allDescribedFields = [
      userField,
      endpointField,
      keysField,
      ...(keysField?.fields ?? []),
      deviceLabelField,
      userAgentField,
      activeField,
    ]
    for (const f of allDescribedFields) {
      expect(f?.label).toEqual(
        expect.objectContaining({ en: expect.any(String), ar: expect.any(String) }),
      )
      expect(f?.admin?.description).toEqual(
        expect.objectContaining({ en: expect.any(String), ar: expect.any(String) }),
      )
    }
  })

  it('allows admins full update/delete access while scoping non-admins to their own user ID', () => {
    const pushSubs = createPushSubscriptionsCollection({
      isAdmin: (user) => (user as { role?: string } | undefined)?.role === 'owner',
    })

    const adminReq = { user: { id: 'admin-1', role: 'owner' } } as any
    const userReq = { user: { id: 'user-42', role: 'customer' } } as any
    const anonReq = { user: null } as any

    expect(pushSubs.access?.update?.({ req: anonReq })).toBe(false)
    expect(pushSubs.access?.update?.({ req: adminReq })).toBe(true)
    expect(pushSubs.access?.update?.({ req: userReq })).toEqual({
      user: { equals: 'user-42' },
    })

    expect(pushSubs.access?.delete?.({ req: anonReq })).toBe(false)
    expect(pushSubs.access?.delete?.({ req: adminReq })).toBe(true)
    expect(pushSubs.access?.delete?.({ req: userReq })).toEqual({
      user: { equals: 'user-42' },
    })

    const beforeValidate = pushSubs.hooks?.beforeValidate?.[0] as any
    expect(beforeValidate).toBeDefined()

    // Non-admin cannot assign subscription to a different user
    const nonAdminData = beforeValidate({
      data: { user: 'victim-99', endpoint: 'https://push.example/1' },
      req: userReq,
    })
    expect(nonAdminData.user).toBe('user-42')

    // Admin can assign subscription to any user
    const adminData = beforeValidate({
      data: { user: 'target-77', endpoint: 'https://push.example/2' },
      req: adminReq,
    })
    expect(adminData.user).toBe('target-77')

    // System update without req.user leaves payload untouched
    const systemData = beforeValidate({
      data: { active: false },
      req: {} as any,
    })
    expect(systemData).toEqual({ active: false })
  })
})

describe('Zero-Setup Brand Identity, Hybrid BYO/SaaS Routing & Telegram Onboarding', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolves brand identity from siteInfoResolver and applies NotificationSettings overrides', async () => {
    const payload = createMockPayload({
      config: {
        custom: {
          notificationsPluginOptions: {
            settingsGlobal: 'notification-settings',
            siteInfoResolver: vi.fn().mockResolvedValue({
              siteName: 'Acme Store',
              brandName: 'Acme Brand',
              serverUrl: 'https://shop.acme.test',
              domain: 'shop.acme.test',
              logoUrl: '/media/logo.png',
              iconUrl: '/favicon.ico',
              contactEmail: 'hello@acme.test',
            }),
          },
        },
      },
      findGlobal: vi.fn().mockResolvedValue({
        senderName: 'Acme Alerts',
        brandDomain: 'notify.acme.test',
        brandLogoUrl: '/media/custom-logo.png',
        brandIconUrl: 'https://cdn.acme.test/icon.png',
        emailFromAddress: 'alerts@acme.test',
      }),
    })

    const brandWithOverrides = await resolveBrandIdentity(payload)
    expect(brandWithOverrides).toEqual({
      name: 'Acme Alerts',
      domain: 'notify.acme.test',
      serverUrl: 'https://notify.acme.test',
      logoUrl: 'https://notify.acme.test/media/custom-logo.png',
      iconUrl: 'https://cdn.acme.test/icon.png',
      contactEmail: 'alerts@acme.test',
    })

    const payloadWithoutOverrides = createMockPayload({
      config: payload.config,
      findGlobal: vi.fn().mockResolvedValue({}),
    })

    const brandFromSiteInfo = await resolveBrandIdentity(payloadWithoutOverrides)
    expect(brandFromSiteInfo).toEqual({
      name: 'Acme Brand',
      domain: 'shop.acme.test',
      serverUrl: 'https://shop.acme.test',
      logoUrl: 'https://shop.acme.test/media/logo.png',
      iconUrl: 'https://shop.acme.test/favicon.ico',
      contactEmail: 'hello@acme.test',
    })
  })

  it('dispatches email via BYO Resend API with brand fallback sender and replyTo', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 're_msg_42' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const payload = createMockPayload({
      sendEmail: undefined,
      config: {
        custom: {
          notificationsPluginOptions: {
            settingsGlobal: 'notification-settings',
            siteInfoResolver: vi.fn().mockResolvedValue({
              brandName: 'Asaas Store',
              serverUrl: 'https://asaas.shop',
              domain: 'asaas.shop',
              contactEmail: 'no-reply@asaas.shop',
            }),
          },
        },
      },
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        emailEnabled: true,
        emailProvider: 'resend',
        resendApiKey: 're_test_key_123',
        emailReplyTo: 'support@asaas.shop',
      }),
    })

    const res = await dispatchEmail({
      payload,
      to: 'customer@example.com',
      subject: 'Order Confirmed',
      html: '<p>Thanks!</p>',
    })

    expect(res).toEqual({ success: true, provider: 'resend', messageId: 're_msg_42' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers.Authorization).toBe('Bearer re_test_key_123')
    const parsedBody = JSON.parse(init.body)
    expect(parsedBody).toMatchObject({
      from: 'Asaas Store <no-reply@asaas.shop>',
      to: ['customer@example.com'],
      subject: 'Order Confirmed',
      html: '<p>Thanks!</p>',
      reply_to: 'support@asaas.shop',
    })
  })

  it('dispatches SMS via BYO Telnyx API when smsProvider is telnyx', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { id: 'telnyx_msg_99' } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const payload = createMockPayload({
      sendSMS: undefined,
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        smsEnabled: true,
        smsProvider: 'telnyx',
        telnyxApiKey: 'KEY_telnyx_abc',
        telnyxFromNumber: '+15550001234',
      }),
    })

    const res = await dispatchSMS({
      payload,
      to: '+15559876543',
      body: 'Verification code: 1234',
    })

    expect(res).toEqual({ success: true, provider: 'telnyx', sid: 'telnyx_msg_99' })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.telnyx.com/v2/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer KEY_telnyx_abc',
        }),
      }),
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toEqual({
      from: '+15550001234',
      to: '+15559876543',
      text: 'Verification code: 1234',
    })
  })

  it('uses hybrid routing in saas mode: BYO Resend/Twilio + local VAPID push stay local while telegram/whatsapp hit SaaS Gateway with brand & chat IDs', async () => {
    const vapid = generateVapidKeys()
    const clientEcdh = crypto.createECDH('prime256v1')
    clientEcdh.generateKeys()
    const p256dh = clientEcdh.getPublicKey().toString('base64url')
    const authSecret = crypto.randomBytes(16).toString('base64url')

    const calls: Array<{ url: string; init: RequestInit }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
        calls.push({ url, init })
        if (url === 'https://api.resend.com/emails') {
          return { ok: true, json: async () => ({ id: 're_hybrid_1' }) }
        }
        if (url.startsWith('https://api.twilio.com/')) {
          return { ok: true, json: async () => ({ sid: 'SM_hybrid_1' }) }
        }
        if (url === 'https://gw.example.com/v1/notify') {
          return { ok: true, status: 200, json: async () => ({ success: true }) }
        }
        if (url === 'https://push.example.com/sub/1') {
          return { ok: true, status: 201, text: async () => '' }
        }
        return { ok: false, status: 404, text: async () => 'Not found' }
      }),
    )

    const settingsDoc = {
      enabled: true,
      mode: 'saas',
      saasApiKey: 'saas_key_xyz',
      tenantId: 'tenant_acme',
      emailEnabled: true,
      emailProvider: 'resend',
      resendApiKey: 're_byo_secret',
      emailFromAddress: 'orders@acme.test',
      smsEnabled: true,
      smsProvider: 'twilio',
      twilioAccountSid: 'AC_TEST_123',
      twilioAuthToken: 'tw_token_123',
      twilioFromNumber: '+15551112222',
      pushEnabled: true,
      vapidPublicKey: vapid.publicKey,
      vapidPrivateKey: vapid.privateKey,
      telegramEnabled: true,
      whatsappEnabled: true,
    }

    const payload = createMockPayload({
      sendEmail: undefined,
      sendSMS: undefined,
      config: {
        custom: {
          notificationsPluginOptions: {
            settingsGlobal: 'notification-settings',
            usersCollection: 'users',
            saasGatewayUrl: 'https://gw.example.com/v1',
            siteInfoResolver: vi.fn().mockResolvedValue({
              brandName: 'Acme Store',
              serverUrl: 'https://acme.test',
              domain: 'acme.test',
              logoUrl: '/logo.png',
              iconUrl: '/favicon.ico',
              contactEmail: 'orders@acme.test',
            }),
            channels: {
              realtime: true,
              email: true,
              sms: true,
              push: true,
              telegram: true,
              whatsapp: true,
              database: true,
              apprise: true,
              webhook: true,
              alert: true,
            },
          },
        },
      },
      findGlobal: vi.fn().mockResolvedValue(settingsDoc),
      findByID: vi.fn().mockResolvedValue({
        id: 'u1',
        email: 'buyer@acme.test',
        phone: '+15557778888',
      }),
      find: vi.fn().mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'notification-preferences') {
          return {
            docs: [
              {
                user: 'u1',
                channels: {
                  email: true,
                  sms: true,
                  push: true,
                  telegram: true,
                  whatsapp: true,
                },
                telegramChatId: 'tg_chat_555',
                whatsappNumber: '+15557778888',
              },
            ],
          }
        }
        if (collection === 'push-subscriptions') {
          return {
            docs: [
              {
                id: 'ps-1',
                user: 'u1',
                endpoint: 'https://push.example.com/sub/1',
                keys: { p256dh, auth: authSecret },
                active: true,
              },
            ],
          }
        }
        if (collection === 'users') {
          return {
            docs: [
              {
                id: 'u1',
                email: 'buyer@acme.test',
                phone: '+15557778888',
              },
            ],
          }
        }
        return { docs: [] }
      }),
    })

    const result = await notify({
      payload,
      event: 'order.placed',
      recipients: 'u1',
      channels: ['email', 'sms', 'push', 'telegram', 'whatsapp'],
      subject: 'Order #101',
      content: 'Your order is confirmed.',
    })

    expect(result.success).toBe(true)
    expect(result.channelsDispatched).toEqual(
      expect.arrayContaining(['email', 'sms', 'push', 'telegram', 'whatsapp']),
    )

    const gwCall = calls.find((c) => c.url === 'https://gw.example.com/v1/notify')
    expect(gwCall).toBeDefined()
    const gwHeaders = gwCall!.init.headers as Record<string, string>
    expect(gwHeaders['X-Tenant-ID']).toBe('tenant_acme')
    expect(gwHeaders['X-Brand-Name']).toBe(encodeURIComponent('Acme Store'))
    expect(gwHeaders['X-Brand-Domain']).toBe('acme.test')

    const gwBody = JSON.parse(gwCall!.init.body as string)
    expect(gwBody.channels).toEqual(['telegram', 'whatsapp'])
    expect(gwBody.recipients[0]).toMatchObject({
      userId: 'u1',
      telegramChatId: 'tg_chat_555',
      whatsappNumber: '+15557778888',
    })
    expect(gwBody.brand).toMatchObject({
      name: 'Acme Store',
      domain: 'acme.test',
      serverUrl: 'https://acme.test',
      logoUrl: 'https://acme.test/logo.png',
      iconUrl: 'https://acme.test/favicon.ico',
    })

    // BYO email, SMS, and local VAPID Web Push ran locally
    expect(calls.some((c) => c.url === 'https://api.resend.com/emails')).toBe(true)
    expect(calls.some((c) => c.url.startsWith('https://api.twilio.com/'))).toBe(true)
    expect(calls.some((c) => c.url === 'https://push.example.com/sub/1')).toBe(true)
  })

  it('supports Telegram onboarding endpoints, webhook /start linking, and SaaS /ws/auth proxy', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === 'https://saas.example.com/v1/telegram/connect-link') {
        return {
          ok: true,
          json: async () => ({
            connectUrl: 'https://t.me/BunyaanMasterBot?start=tk_saas_token',
            token: 'tk_saas_token',
          }),
        }
      }
      if (url === 'https://saas.example.com/v1/ws/auth') {
        return {
          ok: true,
          json: async () => ({ auth: 'saas_key:signed_sig' }),
        }
      }
      return { ok: false, status: 404, text: async () => '' }
    })
    vi.stubGlobal('fetch', fetchMock)

    const config = realtimePlugin({
      saasGatewayUrl: 'https://saas.example.com/v1',
      webhooks: { inboundSecret: 'hook_secret_123' },
      isAdmin: (user) => (user as { role?: string })?.role === 'admin',
    })({} as any)

    const endpoints = config.endpoints || []
    const getEndpoint = (path: string, method: string) =>
      endpoints.find((e) => e.path === path && e.method === method)

    const connectEp = getEndpoint('/ws/telegram/connect', 'post')!
    const statusEp = getEndpoint('/ws/telegram/status', 'get')!
    const disconnectEp = getEndpoint('/ws/telegram/disconnect', 'delete')!
    const webhookEp = getEndpoint('/ws/webhooks/inbound/:source', 'post')!
    const authEp = getEndpoint('/ws/auth', 'post')!

    const prefDocs: any[] = []
    const payload = createMockPayload({
      config: { routes: { api: '/api' }, custom: config.custom },
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        mode: 'saas',
        saasApiKey: 'saas_api_999',
        tenantId: 'ten_999',
        telegramBotUsername: 'FallbackBot',
      }),
      find: vi.fn().mockImplementation(async ({ where }: any) => {
        const uid = where?.user?.equals
        return { docs: prefDocs.filter((d) => !uid || d.user === uid) }
      }),
      create: vi.fn().mockImplementation(async ({ collection, data }: any) => {
        if (collection === 'notification-preferences') {
          const doc = { id: `pref-${prefDocs.length + 1}`, ...data }
          prefDocs.push(doc)
          return doc
        }
        return { id: 'log-1' }
      }),
      update: vi.fn().mockImplementation(async ({ id, data }: any) => {
        const idx = prefDocs.findIndex((d) => d.id === id)
        if (idx >= 0) prefDocs[idx] = { ...prefDocs[idx], ...data }
        return prefDocs[idx]
      }),
    })

    // Unauthenticated status call returns 401
    const unauthStatus = await statusEp.handler({ payload, user: null } as any)
    expect(unauthStatus.status).toBe(401)

    // Authenticated connect returns SaaS Master Bot link
    const connectRes = await connectEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
      headers: new Headers({ host: 'store.example.com' }),
    } as any)
    expect(connectRes.status).toBe(200)
    expect(await connectRes.json()).toEqual({
      connectUrl: 'https://t.me/BunyaanMasterBot?start=tk_saas_token',
      token: 'tk_saas_token',
      mode: 'saas',
    })

    // Direct Bot /start webhook with bad secret fails 401
    const badHookRes = await webhookEp.handler({
      payload,
      routeParams: { source: 'telegram' },
      headers: new Headers({ 'x-telegram-bot-api-secret-token': 'wrong' }),
      text: async () => JSON.stringify({ userId: 'user-7', telegramChatId: 'chat_777' }),
    } as any)
    expect(badHookRes.status).toBe(401)

    // Valid direct Telegram Bot API /start <token> webhook also links user chatId
    const token = createTelegramStartToken({ userId: 'user-8', tenantId: 'ten_999' }, payload)
    const botStartRes = await webhookEp.handler({
      payload,
      routeParams: { source: 'telegram' },
      headers: new Headers({ 'x-telegram-bot-api-secret-token': 'hook_secret_123' }),
      text: async () =>
        JSON.stringify({
          message: {
            chat: { id: 888999 },
            from: { username: 'bot_starter' },
            text: `/start ${token}`,
          },
        }),
    } as any)
    expect(botStartRes.status).toBe(200)
    expect(await botStartRes.json()).toMatchObject({
      received: true,
      source: 'telegram',
      telegram: { linked: true, userId: 'user-8', telegramChatId: '888999' },
    })

    // Valid Telegram secret token links user chatId
    const okHookRes = await webhookEp.handler({
      payload,
      routeParams: { source: 'telegram' },
      headers: new Headers({ 'x-telegram-bot-api-secret-token': 'hook_secret_123' }),
      text: async () =>
        JSON.stringify({
          userId: 'user-7',
          telegramChatId: 'chat_777',
          telegramUsername: 'mahmoud_dev',
        }),
    } as any)
    expect(okHookRes.status).toBe(200)
    expect(await okHookRes.json()).toMatchObject({
      received: true,
      source: 'telegram',
      telegram: { linked: true, userId: 'user-7', telegramChatId: 'chat_777' },
    })

    // Status now reports connected
    const statusRes = await statusEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
    } as any)
    expect(await statusRes.json()).toEqual({
      connected: true,
      telegramChatId: 'chat_777',
      telegramUsername: 'mahmoud_dev',
    })

    // Disconnect clears chatId
    const discRes = await disconnectEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
    } as any)
    expect(await discRes.json()).toEqual({ success: true, connected: false })
    const afterDiscStatus = await statusEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
    } as any)
    expect(await afterDiscStatus.json()).toEqual({
      connected: false,
      telegramChatId: null,
      telegramUsername: null,
    })

    // /ws/auth enforces Payload ACL locally even in SaaS mode
    const forbiddenAdmin = await authEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
      text: async () => 'socket_id=1.2&channel_name=private-admin-notifications',
    } as any)
    expect(forbiddenAdmin.status).toBe(403)

    const forbiddenOtherUser = await authEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer' },
      text: async () => 'socket_id=1.2&channel_name=private-user-other',
    } as any)
    expect(forbiddenOtherUser.status).toBe(403)

    const allowedUserAuth = await authEp.handler({
      payload,
      user: { id: 'user-7', role: 'customer', email: 'u7@test.com' },
      text: async () => 'socket_id=1.2&channel_name=private-user-user-7',
    } as any)
    expect(allowedUserAuth.status).toBe(200)
    expect(await allowedUserAuth.json()).toEqual({ auth: 'saas_key:signed_sig' })
  })

  it('auto-generates VAPID keys in onInit when missing and resolves SaaS WS config from env', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    process.env.NEXT_PUBLIC_WS_HOST = 'ws.saas.test'
    process.env.NEXT_PUBLIC_WS_APP_KEY = 'app_key_saas'

    try {
      const updateGlobal = vi.fn().mockResolvedValue({})
      const config = realtimePlugin({})({} as any)
      const payload = createMockPayload({
        config,
        findGlobal: vi.fn().mockResolvedValue({
          enabled: true,
          mode: 'saas',
          saasApiKey: 'saas_already_enrolled',
        }),
        updateGlobal,
      })

      await config.onInit!(payload)

      expect(updateGlobal).toHaveBeenCalledWith({
        slug: 'notification-settings',
        overrideAccess: true,
        data: expect.objectContaining({
          vapidPublicKey: expect.any(String),
          vapidPrivateKey: expect.any(String),
        }),
      })

      vi.resetModules()
      const saasPayload = {
        ...payload,
        auth: vi.fn().mockResolvedValue({ user: { id: 'u1', role: 'customer' } }),
      }
      vi.doMock('@payload-config', () => ({ default: {} }))
      vi.doMock('next/headers', () => ({ headers: vi.fn().mockResolvedValue(new Headers()) }))
      vi.doMock('payload', () => ({ getPayload: vi.fn().mockResolvedValue(saasPayload) }))

      const { getNotificationClientConfigAction } = await import('../actions/alerts.action')
      const clientCfg = await getNotificationClientConfigAction()
      expect(clientCfg).toEqual({
        wsHost: 'ws.saas.test',
        wsPort: 443,
        wsAppKey: 'app_key_saas',
        forceTLS: true,
        cluster: 'mt1',
        authEndpoint: '/api/ws/auth',
        channels: ['private-user-u1'],
      })
    } finally {
      delete process.env.NEXT_PUBLIC_WS_HOST
      delete process.env.NEXT_PUBLIC_WS_APP_KEY
    }
  })
})

describe('Managed Cloud Quota, Billing Endpoints & Push Metering', () => {
  beforeEach(() => {
    resetManagedQuotaMemoryStore()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    resetManagedQuotaMemoryStore()
  })

  it('defaults Delivery Mode to self-hosted in NotificationSettings and skips auto-enroll on boot in self-hosted mode', async () => {
    const globalCfg = createNotificationSettingsGlobal()
    const findField = (name: string) =>
      (globalCfg.fields as any[]).find((f) => f && 'name' in f && f.name === name)

    const modeField = findField('mode')
    const dashboardField = findField('dashboardUI')
    const wsHostField = findField('wsHost')

    expect(modeField?.defaultValue).toBe('self-hosted')
    expect(dashboardField?.admin?.condition?.({}, {})).toBe(false)
    expect(wsHostField?.admin?.condition?.({}, {})).toBe(true)

    const fetchMock = vi.fn().mockRejectedValue(new Error('unexpected network call'))
    vi.stubGlobal('fetch', fetchMock)

    const updateGlobal = vi.fn().mockResolvedValue({})
    const config = realtimePlugin({})({} as any)
    const payload = createMockPayload({
      config,
      findGlobal: vi.fn().mockResolvedValue({
        enabled: false,
        mode: 'self-hosted',
      }),
      updateGlobal,
    })

    await config.onInit!(payload)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(updateGlobal).toHaveBeenCalledWith({
      slug: 'notification-settings',
      overrideAccess: true,
      data: expect.objectContaining({
        vapidPublicKey: expect.any(String),
        vapidPrivateKey: expect.any(String),
      }),
    })
  })

  it('keeps SaaS credential fields in schema, hides duplicate raw Admin inputs in favor of NotificationDashboard, and locks plan/status readOnly', () => {
    const globalCfg = createNotificationSettingsGlobal()
    const findField = (name: string) =>
      (globalCfg.fields as any[]).find((f) => f && 'name' in f && f.name === name)

    const tenantIdField = findField('tenantId')
    const apiKeyField = findField('saasApiKey')
    const secretKeyField = findField('saasSecretKey')
    const planField = findField('saasPlan')
    const statusField = findField('saasStatus')

    expect(tenantIdField).toBeDefined()
    expect(tenantIdField.admin?.hidden).toBe(true)
    expect(tenantIdField.admin?.readOnly).not.toBe(true)

    expect(apiKeyField).toBeDefined()
    expect(apiKeyField.admin?.hidden).toBe(true)
    expect(apiKeyField.admin?.readOnly).not.toBe(true)

    expect(secretKeyField).toBeDefined()
    expect(secretKeyField.admin?.hidden).toBe(true)
    expect(secretKeyField.admin?.readOnly).not.toBe(true)

    expect(planField).toBeDefined()
    expect(planField.admin?.hidden).toBe(true)
    expect(planField.admin?.readOnly).toBe(true)

    expect(statusField).toBeDefined()
    expect(statusField.admin?.hidden).toBe(true)
    expect(statusField.admin?.readOnly).toBe(true)

    // In Managed SaaS mode, only `enabled`, `mode`, and `dashboardUI` render visibly;
    // every other field/collapsible must either be `admin.hidden` or evaluate condition=false.
    const visibleInSaas = (globalCfg.fields as any[])
      .filter((field) => {
        if (!field || field.admin?.hidden) return false
        if (typeof field.admin?.condition === 'function') {
          return field.admin.condition({ mode: 'saas' }, { mode: 'saas' })
        }
        return true
      })
      .map((field) => field.name ?? field.label)

    expect(visibleInSaas).toEqual(['enabled', 'mode', 'dashboardUI'])

    // Verify all collapsibles and senderName still render in self-hosted mode
    const selfHostedCollapsibles = (globalCfg.fields as any[]).filter(
      (field) => field?.type === 'collapsible' || field?.name === 'senderName',
    )
    expect(selfHostedCollapsibles.length).toBeGreaterThanOrEqual(7)
    for (const field of selfHostedCollapsibles) {
      expect(field.admin?.condition?.({ mode: 'self-hosted' }, { mode: 'self-hosted' })).toBe(true)
      expect(field.admin?.condition?.({ mode: 'saas' }, { mode: 'saas' })).toBe(false)
    }
  })

  it('renders DisconnectedView with a Coming Soon notice and no packages, prices, or plan links', async () => {
    const React = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { DisconnectedView } = await import('../components/NotificationDashboard/DisconnectedView')

    const defaultHtml = renderToStaticMarkup(React.createElement(DisconnectedView))
    expect(defaultHtml).toContain('Coming Soon')
    expect(defaultHtml).toContain('Bunyaan Managed Notifications Cloud')
    expect(defaultHtml).toContain('coming soon')
    expect(defaultHtml).toContain('href="https://bunyaan.io"')
    expect(defaultHtml).toContain('target="_blank"')
    expect(defaultHtml).toContain('rel="noopener noreferrer"')
    expect(defaultHtml).toContain('Self-Hosted')
    expect(defaultHtml).not.toContain('early-access')
    expect(defaultHtml).not.toContain('callback_url')
    expect(defaultHtml).not.toContain('Starter')
    expect(defaultHtml).not.toContain('Growth')
    expect(defaultHtml).not.toContain('Recommended')
    expect(defaultHtml).not.toContain('/mo')
    expect(defaultHtml).not.toContain('Have Early Access Keys')

    const customHtml = renderToStaticMarkup(
      React.createElement(DisconnectedView, {
        saasConnectUrl: 'https://bunyaan.io/updates',
      }),
    )
    expect(customHtml).toContain('href="https://bunyaan.io/updates"')
    expect(customHtml).not.toContain('plan=')
  })

  it('enforces missing keys, burst rate limits (429), monthly quotas (429), 80%/100% alerts, and history in managedQuota', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const payload = createMockPayload({
      find: vi.fn().mockImplementation(async ({ collection }: any) => {
        if (collection === 'users') {
          return { docs: [{ id: 'admin-1', role: 'admin', roles: ['admin'] }] }
        }
        return { docs: [] }
      }),
    })

    // 1. Missing keys -> 401
    const missingRes = await authenticateAndMeterManagedUsage({
      payload,
      settings: { mode: 'saas' },
      channel: 'telegram',
      count: 1,
    })
    expect(missingRes.allowed).toBe(false)
    expect(missingRes.status).toBe(401)
    expect(missingRes.reason).toBe('missing_keys')

    // 2. Burst rate limit on Free tier (limit: 60 req/min)
    const burstSettings = {
      mode: 'saas' as const,
      tenantId: 'tnt_burst_1',
      saasApiKey: 'bk_live_burst_1',
      saasSecretKey: 'bsk_live_burst_1',
      saasPlan: 'Free',
      saasStatus: 'active' as const,
    }
    const withinBurst = await authenticateAndMeterManagedUsage({
      payload,
      settings: burstSettings,
      channel: 'websocket',
      count: 60,
    })
    expect(withinBurst.allowed).toBe(true)

    const exceededBurst = await authenticateAndMeterManagedUsage({
      payload,
      settings: burstSettings,
      channel: 'websocket',
      count: 1,
    })
    expect(exceededBurst.allowed).toBe(false)
    expect(exceededBurst.status).toBe(429)
    expect(exceededBurst.reason).toBe('rate_limit_exceeded')

    // 3. Monthly Telegram quota on Free tier (limit: 500/mo, burst: 60 req/min across batches)
    resetManagedQuotaMemoryStore()
    const monthlySettings = {
      mode: 'saas' as const,
      tenantId: 'tnt_quota_1',
      saasApiKey: 'bk_live_quota_1',
      saasSecretKey: 'bsk_live_quota_1',
      saasPlan: 'Free',
      saasStatus: 'active' as const,
    }

    // Check 80% warning alert + single alert dedup
    await cacheTenantEntitlement('tnt_quota_1', {
      plan: 'Free',
      status: 'active',
      limits: {
        telegramLimit: 500,
        rateLimitPerMinute: 1000,
      },
    })

    const at80 = await authenticateAndMeterManagedUsage({
      payload,
      settings: monthlySettings,
      channel: 'telegram',
      count: 420,
    })
    expect(at80.allowed).toBe(true)
    expect(at80.warningTriggered).toBe('80_percent')
    await vi.waitFor(() => {
      expect(payload.create).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'alerts',
          data: expect.objectContaining({
            alertType: 'quota_warning_telegram',
            classification: 'warning',
          }),
        }),
      )
    })

    const exceeds100 = await authenticateAndMeterManagedUsage({
      payload,
      settings: monthlySettings,
      channel: 'telegram',
      count: 100,
    })
    expect(exceeds100.allowed).toBe(false)
    expect(exceeds100.status).toBe(429)
    expect(exceeds100.reason).toBe('quota_exceeded')
    expect(exceeds100.warningTriggered).toBe('100_percent')
    await vi.waitFor(() => {
      expect(payload.create).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'alerts',
          data: expect.objectContaining({
            alertType: 'quota_exceeded_telegram',
            classification: 'danger',
          }),
        }),
      )
    })

    // 4. getManagedBillingStatus returns counters, warnings, 14-day daily history, and 6-month rollup
    const billingStatus = await getManagedBillingStatus({
      payload,
      settings: monthlySettings,
    })
    expect(billingStatus.connected).toBe(true)
    expect(billingStatus.usage.telegramCount).toBe(420)
    expect(billingStatus.usage.throttledCount).toBe(1)
    expect(billingStatus.warnings.some((w) => w.id === 'quota-80-telegram')).toBe(true)
    expect(billingStatus.warnings.some((w) => w.id === 'throttled-requests')).toBe(true)
    expect(billingStatus.history.daily).toHaveLength(14)
    expect(billingStatus.history.monthly).toHaveLength(6)
    expect(billingStatus.history.daily[13]?.telegram).toBe(420)
    expect(billingStatus.history.monthly[5]?.telegram).toBe(420)
  })

  it('meters Push notifications in mode: saas and blocks canceled or exhausted tenants', async () => {
    const keys = generateVapidKeys()
    const payload = createMockPayload({
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        mode: 'saas',
        pushEnabled: true,
        tenantId: 'tnt_push_1',
        saasApiKey: 'bk_live_push_1',
        saasSecretKey: 'bsk_live_push_1',
        saasPlan: 'Free',
        saasStatus: 'canceled',
        vapidPublicKey: keys.publicKey,
        vapidPrivateKey: keys.privateKey,
      }),
    })

    const sub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/push-test-1',
      keys: {
        p256dh: keys.publicKey,
        auth: crypto.randomBytes(16).toString('base64url'),
      },
    }

    // Canceled SaaS tenant is blocked before dispatching
    const canceledResult = await dispatchPush({
      payload,
      subscriptions: [sub],
      notification: { title: 'Blocked Push', body: 'Should not send' },
    })
    expect(canceledResult.success).toBe(false)
    expect(canceledResult.error).toContain('canceled')

    // Active SaaS tenant with exhausted Push quota (Free tier limit: 5000, already at 5000)
    await cacheTenantEntitlement('tnt_push_1', {
      plan: 'Free',
      status: 'active',
      limits: {
        pushLimit: 2,
        rateLimitPerMinute: 100,
      },
    })

    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    const activePayload = createMockPayload({
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        mode: 'saas',
        pushEnabled: true,
        tenantId: 'tnt_push_1',
        saasApiKey: 'bk_live_push_1',
        saasSecretKey: 'bsk_live_push_1',
        saasPlan: 'Free',
        saasStatus: 'active',
        vapidPublicKey: keys.publicKey,
        vapidPrivateKey: keys.privateKey,
      }),
    })

    const sentFirst = await dispatchPush({
      payload: activePayload,
      subscriptions: [sub, sub],
      notification: { title: 'Order Shipped', body: 'Metered push 1 & 2' },
    })
    expect(sentFirst.success).toBe(true)
    expect(sentFirst.sent).toBe(2)

    const blockedOverQuota = await dispatchPush({
      payload: activePayload,
      subscriptions: [sub],
      notification: { title: 'Over Quota', body: 'Should block at quota 3 > 2' },
    })
    expect(blockedOverQuota.success).toBe(false)
    expect(blockedOverQuota.error).toContain('quota exceeded')
  })

  it('handles /api/ws/billing/{status,connect,subscription,webhook} endpoints securely', async () => {
    const plugin = realtimePlugin({
      isAdmin: (user: any) => user?.role === 'admin',
    })
    const cfg = plugin({ collections: [] } as any)
    const endpoints = cfg.endpoints || []

    const getEp = (path: string, method: string) =>
      endpoints.find((e) => e.path === path && e.method === method)!

    const statusEp = getEp('/ws/billing/status', 'get')
    const connectEp = getEp('/ws/billing/connect', 'post')
    const subEp = getEp('/ws/billing/subscription', 'post')
    const webhookEp = getEp('/ws/billing/webhook', 'post')

    expect(statusEp).toBeDefined()
    expect(connectEp).toBeDefined()
    expect(subEp).toBeDefined()
    expect(webhookEp).toBeDefined()

    let storedSettings: Record<string, any> = {
      enabled: true,
      mode: 'saas',
      tenantId: '',
      saasApiKey: '',
      saasSecretKey: '',
      saasPlan: 'Free',
      saasStatus: 'unconnected',
    }

    const payload = createMockPayload({
      find: vi.fn().mockImplementation(async ({ collection }: any) => {
        if (collection === 'users') {
          return { docs: [{ id: 'admin-1', role: 'admin', roles: ['admin'] }] }
        }
        return { docs: [] }
      }),
      findGlobal: vi.fn().mockImplementation(async () => ({ ...storedSettings })),
      updateGlobal: vi.fn().mockImplementation(async ({ data }: any) => {
        storedSettings = { ...storedSettings, ...data }
        return storedSettings
      }),
    })

    // Unauthenticated & non-admin rejected on GET /ws/billing/status
    const unauthStatus = await statusEp.handler({ payload, user: null } as any)
    expect(unauthStatus.status).toBe(401)
    const nonAdminStatus = await statusEp.handler({
      payload,
      user: { id: 'u2', role: 'customer' },
    } as any)
    expect(nonAdminStatus.status).toBe(403)

    // Mock bunyaan.io responses for connect, upgrade, cancel, and usage check
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/tenant/verify')) {
        return Response.json({ valid: true, plan: 'Starter', status: 'active' })
      }
      if (url.endsWith('/tenant/usage')) {
        return new Response('offline', { status: 503 })
      }
      if (url.endsWith('/tenant/subscription')) {
        const parsed = JSON.parse(String(init?.body || '{}'))
        return Response.json({
          plan: parsed.targetPlan === 'growth' ? 'Growth' : 'Starter',
          status: parsed.action === 'cancel' ? 'canceled' : 'active',
          cancelAtPeriodEnd: parsed.action === 'cancel',
        })
      }
      return new Response('not found', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    // 1. POST /ws/billing/connect saves & verifies manual keys
    const connectRes = await connectEp.handler({
      payload,
      user: { id: 'admin-1', role: 'admin' },
      json: async () => ({
        tenantId: 'tnt_live_99',
        saasApiKey: 'bk_live_99',
        saasSecretKey: 'bsk_live_99_secret',
      }),
    } as any)
    expect(connectRes.status).toBe(200)
    const connectJson = (await connectRes.json()) as any
    expect(connectJson.success).toBe(true)
    expect(connectJson.status.plan).toBe('Starter')
    expect(storedSettings.tenantId).toBe('tnt_live_99')
    expect(storedSettings.saasSecretKey).toBe('bsk_live_99_secret')

    // 2. GET /ws/billing/status returns connected Starter telemetry
    const okStatusRes = await statusEp.handler({
      payload,
      user: { id: 'admin-1', role: 'admin' },
    } as any)
    expect(okStatusRes.status).toBe(200)
    const okStatusJson = (await okStatusRes.json()) as any
    expect(okStatusJson.connected).toBe(true)
    expect(okStatusJson.plan).toBe('Starter')
    expect(okStatusJson.hasSecretKey).toBe(true)

    // 3. POST /ws/billing/subscription upgrades to Growth
    const upgradeRes = await subEp.handler({
      payload,
      user: { id: 'admin-1', role: 'admin' },
      json: async () => ({ action: 'upgrade', targetPlan: 'growth' }),
    } as any)
    expect(upgradeRes.status).toBe(200)
    const upgradeJson = (await upgradeRes.json()) as any
    expect(upgradeJson.success).toBe(true)
    expect(storedSettings.saasPlan).toBe('Growth')
    expect(storedSettings.saasStatus).toBe('active')

    // 4. POST /ws/billing/webhook rejects invalid HMAC signature (401)
    const badWebhookRes = await webhookEp.handler({
      payload,
      headers: new Headers({ 'x-bunyaan-billing-signature': 'sha256=deadbeef' }),
      text: async () => JSON.stringify({ event: 'subscription.canceled', tenantId: 'tnt_live_99' }),
    } as any)
    expect(badWebhookRes.status).toBe(401)

    // 5. POST /ws/billing/webhook accepts valid HMAC signature for subscription.upgraded
    const upgradedBody = JSON.stringify({
      event: 'subscription.upgraded',
      tenantId: 'tnt_live_99',
      plan: 'Pro',
      status: 'active',
    })
    const upgradedSigned = signManagedRequest(upgradedBody, 'bsk_live_99_secret')
    const upgradedWebhookRes = await webhookEp.handler({
      payload,
      headers: new Headers({
        'x-bunyaan-billing-signature': upgradedSigned.signature,
        'x-bunyaan-timestamp': upgradedSigned.timestamp,
      }),
      text: async () => upgradedBody,
    } as any)
    expect(upgradedWebhookRes.status).toBe(200)
    expect(storedSettings.saasPlan).toBe('Pro')
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'alerts',
        data: expect.objectContaining({
          alertType: 'subscription.upgraded',
          classification: 'info',
        }),
      }),
    )

    // 6. POST /ws/billing/webhook fires quota.warning alert cleanly
    const warnBody = JSON.stringify({
      event: 'quota.warning',
      tenantId: 'tnt_live_99',
      channel: 'telegram',
      currentUsage: 450000,
      limit: 500000,
    })
    const warnSigned = signManagedRequest(warnBody, 'bsk_live_99_secret')
    const warnWebhookRes = await webhookEp.handler({
      payload,
      headers: new Headers({
        'x-bunyaan-billing-signature': warnSigned.signature,
        'x-bunyaan-timestamp': warnSigned.timestamp,
      }),
      text: async () => warnBody,
    } as any)
    expect(warnWebhookRes.status).toBe(200)
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'alerts',
        data: expect.objectContaining({
          alertType: 'quota.warning',
          classification: 'warning',
        }),
      }),
    )

    // 7. POST /ws/billing/webhook accepts valid HMAC signature for subscription.canceled & updates settings
    const cancelBody = JSON.stringify({
      event: 'subscription.canceled',
      tenantId: 'tnt_live_99',
      plan: 'Pro',
      status: 'canceled',
    })
    const signed = signManagedRequest(cancelBody, 'bsk_live_99_secret')
    const goodWebhookRes = await webhookEp.handler({
      payload,
      headers: new Headers({
        'x-bunyaan-billing-signature': signed.signature,
        'x-bunyaan-timestamp': signed.timestamp,
      }),
      text: async () => cancelBody,
    } as any)
    expect(goodWebhookRes.status).toBe(200)
    expect(storedSettings.saasStatus).toBe('canceled')
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'alerts',
        data: expect.objectContaining({
          alertType: 'subscription.canceled',
          classification: 'warning',
        }),
      }),
    )
  })
})

describe('Usage & Analytics Admin View, Endpoint & Multi-Period Telemetry', () => {
  beforeEach(() => {
    resetManagedQuotaMemoryStore()
    vi.restoreAllMocks()
  })

  it('injects notification-analytics global under Notifications and registers /usage-analytics view', () => {
    const pluginConfig = realtimePlugin({})({
      collections: [{ slug: 'users', fields: [] }],
      globals: [],
    } as any)

    const analyticsGlobal = (pluginConfig.globals || []).find(
      (g: any) => g.slug === 'notification-analytics',
    ) as any
    expect(analyticsGlobal).toBeDefined()
    expect(analyticsGlobal.label).toEqual({
      en: 'Usage & Analytics',
      ar: 'الاستخدام والتحليلات',
    })
    expect(analyticsGlobal.admin?.group).toEqual({
      en: 'Notifications',
      ar: 'الإشعارات',
    })
    expect(analyticsGlobal.admin?.components?.views?.edit?.root?.Component).toBe(
      '@bunyaan/payload-realtime/admin/UsageAnalyticsPageView#UsageAnalyticsPageView',
    )
    expect((pluginConfig.admin?.components?.views as any)?.usageAnalytics).toEqual({
      Component:
        '@bunyaan/payload-realtime/admin/UsageAnalyticsViewServer#UsageAnalyticsViewServer',
      exact: true,
      path: '/usage-analytics',
    })

    // Opt-out via injectCollections.notificationAnalytics = false
    const disabledConfig = realtimePlugin({
      injectCollections: { notificationAnalytics: false },
    })({
      collections: [{ slug: 'users', fields: [] }],
      globals: [],
    } as any)
    expect(
      (disabledConfig.globals || []).find((g: any) => g.slug === 'notification-analytics'),
    ).toBeUndefined()
    expect((disabledConfig.admin?.components?.views as any)?.usageAnalytics).toBeUndefined()
  })

  it('returns exact managed service gate message on GET /ws/billing/analytics when unsubscribed, self-hosted, or canceled', async () => {
    const config = realtimePlugin({})({
      collections: [{ slug: 'users', fields: [] }],
      globals: [],
    } as any)

    const analyticsEp = (config.endpoints || []).find(
      (ep: any) => ep.path === '/ws/billing/analytics' && ep.method === 'get',
    )
    expect(analyticsEp).toBeDefined()

    const expectedGateMsg =
      'This is only available to managed service, subscribe to one of our services to enable tracking usage and analytics in admin panel'
    expect(MANAGED_ANALYTICS_GATE_MESSAGE).toBe(expectedGateMsg)

    // 1. Unconnected SaaS user (missing saasApiKey)
    let storedSettings: Record<string, any> = { mode: 'saas' }
    const payload = createMockPayload({
      findGlobal: vi.fn(async () => storedSettings),
      count: vi.fn().mockResolvedValue({ totalDocs: 0 }),
    })

    const unsubRes = await analyticsEp!.handler({
      payload,
      user: { id: 'admin-1', roles: ['admin'] },
    } as any)
    expect(unsubRes.status).toBe(200)
    const unsubJson = (await unsubRes.json()) as any
    expect(unsubJson.available).toBe(false)
    expect(unsubJson.gateMessage).toBe(expectedGateMsg)

    // 2. Self-hosted mode even if leftover saasApiKey exists
    storedSettings = {
      mode: 'self-hosted',
      saasApiKey: 'bsk_leftover',
      saasStatus: 'active',
    }
    const selfHostedRes = await analyticsEp!.handler({
      payload,
      user: { id: 'admin-1', roles: ['admin'] },
    } as any)
    const selfHostedJson = (await selfHostedRes.json()) as any
    expect(selfHostedJson.available).toBe(false)
    expect(selfHostedJson.gateMessage).toBe(expectedGateMsg)

    // 3. Canceled managed subscription
    storedSettings = {
      mode: 'saas',
      tenantId: 'tnt_canceled_1',
      saasApiKey: 'bsk_canceled_1',
      saasPlan: 'Growth',
      saasStatus: 'canceled',
    }
    const canceledRes = await analyticsEp!.handler({
      payload,
      user: { id: 'admin-1', roles: ['admin'] },
    } as any)
    const canceledJson = (await canceledRes.json()) as any
    expect(canceledJson.available).toBe(false)
    expect(canceledJson.gateMessage).toBe(expectedGateMsg)
  })

  it('aggregates all 6 channels and 8 time periods accurately when managed subscription is active', async () => {
    const config = realtimePlugin({})({
      collections: [{ slug: 'users', fields: [] }],
      globals: [],
    } as any)

    const analyticsEp = (config.endpoints || []).find(
      (ep: any) => ep.path === '/ws/billing/analytics' && ep.method === 'get',
    )!

    const activeSettings: Record<string, any> = {
      enabled: true,
      emailEnabled: true,
      smsEnabled: true,
      mode: 'saas',
      tenantId: 'tnt_analytics_99',
      saasApiKey: 'bsk_analytics_99',
      saasSecretKey: 'bsk_secret_99',
      saasPlan: 'Growth',
      saasStatus: 'active',
    }

    await cacheTenantEntitlement('tnt_analytics_99', {
      plan: 'Growth',
      status: 'active',
    })

    const now = new Date()
    const yesterday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 12, 0, 0),
    )

    // Seed live & today dispatches across metered channels
    await authenticateAndMeterManagedUsage({
      settings: activeSettings,
      channel: 'websocket',
      count: 4,
    })
    await authenticateAndMeterManagedUsage({
      settings: activeSettings,
      channel: 'push',
      count: 3,
    })
    // Simulate 1 Web Push failure out of 3
    await recordManagedChannelOutcome({
      settings: activeSettings,
      channel: 'push',
      delivered: -1,
      failed: 1,
    })
    await authenticateAndMeterManagedUsage({
      settings: activeSettings,
      channel: 'telegram',
      count: 2,
    })
    await recordManagedChannelOutcome({
      settings: activeSettings,
      channel: 'telegram',
      throttled: 1,
    })
    await authenticateAndMeterManagedUsage({
      settings: activeSettings,
      channel: 'whatsapp',
      count: 5,
    })

    // Seed Email & SMS via channel dispatchers using payload transport in managed mode
    const payload = createMockPayload({
      findGlobal: vi.fn(async () => activeSettings),
      count: vi.fn(async ({ collection, where }: any) => {
        if (collection === 'push-subscriptions') return { totalDocs: 18 }
        if (collection === 'notification-preferences' && where?.telegramChatId) {
          return { totalDocs: 7 }
        }
        if (collection === 'notification-preferences' && where?.whatsappNumber) {
          return { totalDocs: 4 }
        }
        if (collection === 'alerts' && where?.status?.equals === 'unread') {
          return { totalDocs: 2 }
        }
        if (collection === 'alerts') return { totalDocs: 5 }
        if (collection === 'realtime-logs') return { totalDocs: 1 }
        return { totalDocs: 0 }
      }),
    })

    await dispatchEmail({
      payload,
      to: 'buyer@example.com',
      subject: 'Order Confirmed',
    })
    await dispatchSMS({
      payload,
      to: '+971500000001',
      body: 'OTP: 1234',
    })

    // Seed yesterday outcome explicitly (to verify yesterday / week / month / year / overall rollups)
    await recordManagedChannelOutcome({
      settings: activeSettings,
      channel: 'email',
      sent: 6,
      delivered: 5,
      failed: 1,
      now: yesterday,
      alsoUpdateHistory: true,
    })

    // Query endpoint directly via request handler + explicit getManagedUsageAnalytics
    const epRes = await analyticsEp.handler({
      payload,
      user: { id: 'admin-1', roles: ['admin'] },
    } as any)
    expect(epRes.status).toBe(200)
    const analytics = (await epRes.json()) as any

    expect(analytics.available).toBe(true)
    expect(analytics.plan).toBe('Growth')
    expect(analytics.daily30d).toHaveLength(30)
    expect(analytics.monthly12m).toHaveLength(12)

    // Resources
    expect(analytics.resources).toEqual({
      activePushDevices: 18,
      linkedTelegramUsers: 7,
      linkedWhatsAppUsers: 4,
      activeAlertsCount: 5,
      unreadAlertsCount: 2,
      recentFailedLogsCount: 1,
    })

    // Live period reflects today's 4+3+2+5+1+1 = 16 sent
    expect(analytics.periods.live.totalSent).toBe(16)
    expect(analytics.periods.live.totalFailed).toBe(1)
    expect(analytics.periods.live.totalThrottled).toBe(1)

    // Today channels
    expect(analytics.periods.today.channels.websocket.sent).toBe(4)
    expect(analytics.periods.today.channels.push).toEqual(
      expect.objectContaining({ sent: 3, delivered: 2, failed: 1 }),
    )
    expect(analytics.periods.today.channels.telegram).toEqual(
      expect.objectContaining({ sent: 2, delivered: 2, throttled: 1 }),
    )
    expect(analytics.periods.today.channels.whatsapp.sent).toBe(5)
    expect(analytics.periods.today.channels.email.sent).toBe(1)
    expect(analytics.periods.today.channels.sms.sent).toBe(1)

    // Yesterday period
    expect(analytics.periods.yesterday.channels.email).toEqual(
      expect.objectContaining({ sent: 6, delivered: 5, failed: 1 }),
    )

    // This Month includes yesterday if in same UTC month; Year & Overall include both when same year
    const sameUtcMonth = now.getUTCMonth() === yesterday.getUTCMonth()
    const sameUtcYear = now.getUTCFullYear() === yesterday.getUTCFullYear()
    expect(analytics.periods.thisMonth.totalSent).toBe(sameUtcMonth ? 22 : 16)
    expect(analytics.periods.thisMonth.totalFailed).toBe(sameUtcMonth ? 2 : 1)
    expect(analytics.periods.thisYear.totalSent).toBeGreaterThanOrEqual(sameUtcYear ? 22 : 16)
    expect(analytics.periods.overall.totalSent).toBeGreaterThanOrEqual(22)

    // Ensure direct helper invocation supports explicit `now` timestamp
    const snap = await getManagedUsageAnalytics({
      payload,
      settings: activeSettings,
      now,
    })
    expect(snap.periods.thisWeek.totalSent).toBeGreaterThanOrEqual(snap.periods.today.totalSent)
    expect(snap.channelsSummary.map((c) => c.channel)).toEqual([
      'websocket',
      'push',
      'telegram',
      'whatsapp',
      'email',
      'sms',
    ])
  })
})
