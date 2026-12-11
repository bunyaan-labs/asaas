import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as notifMod from '../../export/notifications'
import { sendSubscriptionActivationEmail } from './sendSubscriptionEmail'
import { sendAdminPaymentNotification } from './notifications'

describe('Subscription Customer & Admin Emails', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('sends rich customer activation email via renderEmailTemplate with key, order reference, and portal link', async () => {
    const renderSpy = vi
      .spyOn(notifMod, 'renderEmailTemplate')
      .mockImplementation(async ({ headline, content, cta }) => {
        return `<wrap><h1>${headline}</h1><div>${content}</div><a href="${cta?.url}">${cta?.buttonLabel}</a></wrap>`
      })

    const sendEmail = vi.fn().mockResolvedValue(true)
    const mockPayload: any = {
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      sendEmail,
      findByID: vi.fn().mockResolvedValue({ id: 'prod_1', title: 'Asaas Pro Membership' }),
    }

    await sendSubscriptionActivationEmail({
      payload: mockPayload,
      subscription: {
        id: 'sub_db_100',
        guestEmail: 'guest@example.com',
        product: 'prod_1',
        order: 'ord_999',
        amount: 49,
        currency: 'USD',
        interval: 'month',
        subscriptionKey: '202dda5c4cdba3b4f4cc627936d4930a',
        currentPeriodStart: '2026-11-18T00:00:00.000Z',
        currentPeriodEnd: '2026-12-18T00:00:00.000Z',
      },
    })

    expect(renderSpy).toHaveBeenCalledTimes(1)
    expect(sendEmail).toHaveBeenCalledTimes(1)
    const emailArg = sendEmail.mock.calls[0][0]
    expect(emailArg.to).toBe('guest@example.com')
    expect(emailArg.subject).toContain('Asaas Pro Membership')
    expect(emailArg.html).toContain('USD 49.00')
    expect(emailArg.html).toContain('#ord_999')
    expect(emailArg.html).toContain('202dda5c4cdba3b4f4cc627936d4930a')
    expect(emailArg.html).toContain('/api/stripe/portal?token=')
    expect(emailArg.html).toContain('Manage or Cancel Subscription')
  })

  it('sends rich admin notification card for SUBSCRIPTION_CREATED via notify()', async () => {
    const notifySpy = vi.spyOn(notifMod, 'notify').mockResolvedValue(undefined as any)

    const mockPayload: any = {
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      findByID: vi.fn().mockResolvedValue({ id: 'prod_2', title: 'VIP Monthly Plan' }),
    }

    await sendAdminPaymentNotification(
      'SUBSCRIPTION_CREATED',
      {
        id: 'sub_db_200',
        stripeSubscriptionId: 'sub_stripe_xyz',
        guestEmail: 'subscriber@example.com',
        product: 'prod_2',
        order: 'ord_555',
        amount: 99,
        currency: 'USD',
        interval: 'month',
        paymentGateway: 'stripe',
        subscriptionKey: 'abcdef1234567890abcdef1234567890',
        status: 'active',
      },
      mockPayload,
    )

    expect(notifySpy).toHaveBeenCalledTimes(1)
    const notifyArg = notifySpy.mock.calls[0][0] as any
    expect(notifyArg.event).toBe('SUBSCRIPTION_CREATED')
    expect(notifyArg.recipients).toBe('admins')
    expect(notifyArg.channels).toContain('alert')
    expect(notifyArg.alert).toEqual(
      expect.objectContaining({
        alertType: 'subscription_created',
        url: '/admin/collections/subscriptions/sub_db_200',
        reference: { relationTo: 'subscriptions', value: 'sub_db_200' },
      }),
    )
    expect(notifyArg.subject).toContain('VIP Monthly Plan')
    expect(notifyArg.emailContent).toContain('USD 99.00 / month')
    expect(notifyArg.emailContent).toContain('subscriber@example.com')
    expect(notifyArg.emailContent).toContain('sub_stripe_xyz')
    expect(notifyArg.emailContent).toContain('#ord_555')
    expect(notifyArg.cta.url).toContain('/admin/collections/subscriptions/sub_db_200')
  })

  it('uses metadata.recipientName and strips legacy xN suffix in subscription alerts and emails', async () => {
    const notifySpy = vi.spyOn(notifMod, 'notify').mockResolvedValue(undefined as any)
    const mockPayload: any = { logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }

    await sendAdminPaymentNotification(
      'SUBSCRIPTION_CREATED',
      {
        id: 'sub_guest_named',
        stripeSubscriptionId: 'sub_stripe_named',
        guestEmail: 'mohzayyan99@gmail.com',
        amount: 147,
        currency: 'USD',
        interval: 'month',
        paymentGateway: 'stripe',
        status: 'active',
        metadata: {
          recipientName: 'Mohammed Alzayyan',
          subscriptionItems: [
            { title: 'Asaas Pro Membership (Monthly Subscription) x5', quantity: 3 },
          ],
        },
      },
      mockPayload,
    )

    const notifyArg = notifySpy.mock.calls[0][0] as any
    expect(notifyArg.subject).toContain('Asaas Pro Membership (Monthly Subscription) ×3')
    expect(notifyArg.subject).not.toContain('x5')
    expect(notifyArg.alert.description).toContain('Mohammed Alzayyan')
    expect(notifyArg.emailContent).toContain('Mohammed Alzayyan')
  })

  it('renders all included subscription plans cleanly when a cart has multiple subscription products', async () => {
    vi.spyOn(notifMod, 'renderEmailTemplate').mockImplementation(async ({ headline, content, cta }) => {
      return `<wrap><h1>${headline}</h1><div>${content}</div><a href="${cta?.url}">${cta?.buttonLabel}</a></wrap>`
    })

    const sendEmail = vi.fn().mockResolvedValue(true)
    const mockPayload: any = {
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      sendEmail,
    }

    await sendSubscriptionActivationEmail({
      payload: mockPayload,
      subscription: {
        id: 'sub_db_multi',
        guestEmail: 'multi@example.com',
        order: 'ord_sub_multi',
        amount: 97,
        currency: 'USD',
        interval: 'month',
        subscriptionKey: 'fedcba9876543210fedcba9876543210',
        metadata: {
          subscriptionItems: [
            { title: 'Pro Membership', quantity: 1, amountMajor: 49 },
            { title: 'API Boost', quantity: 1, amountMajor: 29 },
            { title: 'Priority Support', quantity: 1, amountMajor: 19 },
          ],
        },
      },
    })

    expect(sendEmail).toHaveBeenCalledTimes(1)
    const html = sendEmail.mock.calls[0][0].html
    expect(html).toContain('Included Subscription Plans (3)')
    expect(html).toContain('Pro Membership')
    expect(html).toContain('API Boost')
    expect(html).toContain('Priority Support')
    expect(html).toContain('USD 97.00')
  })
})
