import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearNotificationTemplates,
  registerAdminNotificationEvents,
  registerNotificationEvents,
  registerNotificationTemplates,
  registerSiteInfoResolver,
  resolveEventChannelTemplate,
  sendNotification,
} from '@bunyaan/payload-realtime'
import {
  asaasAdminNotificationsConfig,
  asaasDefaultNotificationTemplates,
  asaasEventsList,
  asaasSiteInfoResolver,
  overrideAsaasNotificationTemplates,
} from './templates/defaultTemplates'

describe('Asaas Notification Templates & Ecosystem Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('provides bilingual default templates and registers Asaas events + site resolver', async () => {
    clearNotificationTemplates()
    registerAdminNotificationEvents(asaasAdminNotificationsConfig)
    registerNotificationEvents(asaasEventsList)
    registerNotificationTemplates(asaasDefaultNotificationTemplates)
    registerSiteInfoResolver(asaasSiteInfoResolver)

    expect(asaasEventsList.length).toBeGreaterThanOrEqual(25)
    expect(asaasAdminNotificationsConfig.length).toBeGreaterThanOrEqual(15)
    expect(Object.keys(asaasDefaultNotificationTemplates.en).length).toBeGreaterThanOrEqual(25)
    expect(Object.keys(asaasDefaultNotificationTemplates.ar).length).toBeGreaterThanOrEqual(25)

    const enOrderEmail = await resolveEventChannelTemplate({
      event: 'ORDER_PLACED',
      channel: 'email',
      locale: 'en',
      data: { orderRef: 'ORD-777' },
    })
    const arOrderEmail = await resolveEventChannelTemplate({
      event: 'ORDER_PLACED',
      channel: 'email',
      locale: 'ar',
      data: { orderRef: 'ORD-777' },
    })

    expect(enOrderEmail?.subject).toBeTruthy()
    expect(arOrderEmail?.subject).toBeTruthy()
    expect(arOrderEmail?.subject).not.toBe(enOrderEmail?.subject)

    const bookingSms = await resolveEventChannelTemplate({
      event: 'BOOKING_CREATED',
      channel: 'sms',
      locale: 'en',
      data: { serviceName: 'Consultation' },
    })
    expect(bookingSms?.body).toBeTruthy()
  })

  it('allows developers to override single channels or events without losing other channels', async () => {
    clearNotificationTemplates()
    registerNotificationTemplates(asaasDefaultNotificationTemplates)

    overrideAsaasNotificationTemplates({
      ORDER_PLACED: {
        email: {
          subject: 'Custom Brand Receipt',
          content: '<p>Custom body</p>',
        },
      },
    })

    const customEmail = await resolveEventChannelTemplate({
      event: 'ORDER_PLACED',
      channel: 'email',
      locale: 'en',
    })
    const intactPush = await resolveEventChannelTemplate({
      event: 'ORDER_PLACED',
      channel: 'push',
      locale: 'en',
    })

    expect(customEmail?.subject).toBe('Custom Brand Receipt')
    expect(intactPush?.body).toBeTruthy()
  })

  it('resolves localized siteName, logoUrl, and contactEmail via asaasSiteInfoResolver', async () => {
    const mockPayload: any = {
      findGlobal: vi.fn().mockResolvedValue({
        siteName: { en: 'Asaas Market', ar: 'سوق أساس' },
        email: 'support@asaas.test',
        logo: { url: '/media/brand-logo.png' },
      }),
    }

    const arInfo = await asaasSiteInfoResolver(mockPayload, 'ar')
    expect(arInfo.siteName).toBe('سوق أساس')
    expect(arInfo.contactEmail).toBe('support@asaas.test')
    expect(arInfo.logoUrl).toBe('http://localhost:3000/media/brand-logo.png')
  })

  it('routes sendNotification across configured channels and degrades silently on unconfigured channels', async () => {
    clearNotificationTemplates()
    registerNotificationTemplates(asaasDefaultNotificationTemplates)

    const sendEmail = vi.fn().mockResolvedValue(undefined)
    const sendSMS = vi.fn().mockResolvedValue(undefined)
    const warn = vi.fn()

    const mockPayload: any = {
      sendEmail,
      sendSMS,
      logger: { warn, error: vi.fn(), info: vi.fn() },
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        emailEnabled: true,
        smsEnabled: true,
        pushEnabled: false,
      }),
      find: vi.fn().mockResolvedValue({ docs: [] }),
      config: { custom: {} },
    }

    const result = await sendNotification('USER_APPROVED', ['email', 'sms', 'push'], {
      to: 'customer@example.com',
      phone: '+15551234567',
      locale: 'en',
      payload: mockPayload,
    })

    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(sendEmail.mock.calls[0]?.[0]?.to).toBe('customer@example.com')
    expect(sendSMS).toHaveBeenCalledTimes(1)
    expect(sendSMS.mock.calls[0]?.[0]?.to).toBe('+15551234567')
    // Unconfigured/disabled push channel fails silently and warns in logger
    expect(result?.channelsDispatched).toContain('email')
    expect(result?.channelsDispatched).toContain('sms')
    expect(result?.channelsDispatched).not.toContain('push')
    expect(warn).toHaveBeenCalled()
  })
})
