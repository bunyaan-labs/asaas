import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as realtime from '@bunyaan/payload-realtime'
import { getAsaasEmailTemplate } from './emails/readEmailTemplate'
import {
  asaasDefaultNotificationTemplates,
  asaasSiteInfoResolver,
} from './templates/defaultTemplates'
import {
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  notifyRefundIssued,
  notifyBookingRescheduled,
  notifyBookingCancelled,
  notifyPasswordChanged,
  notifyContactSubmitted,
} from './presets'

describe('Notification Presets Deep-Linking & Active Server URL', () => {
  let mockSendEmail: any
  let mockPayload: any

  beforeEach(() => {
    mockSendEmail = vi.fn().mockResolvedValue({})
    mockPayload = {
      sendEmail: mockSendEmail,
      logger: { warn: vi.fn(), error: vi.fn() },
      config: {
        custom: {},
      },
    }
  })

  it('notifyOrderPlaced generates customer CTA with ?tab=ecommerce&orderId=...&ref=...', async () => {
    const mockReq = {
      headers: {
        'x-forwarded-host': 'mystore.com',
        'x-forwarded-proto': 'https',
      },
    }

    await notifyOrderPlaced({
      orderId: 'ord_12345',
      reference: 'REF-789',
      customerName: 'Sarah Connor',
      customerEmail: 'sarah@example.com',
      amount: 99.5,
      currency: 'USD',
      items: [{ title: 'Widget A', quantity: 1, price: 99.5 }],
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('sarah@example.com')
    expect(emailArgs.html).toContain('https://mystore.com/my-account/orders?tab=ecommerce&amp;orderId=ord_12345&amp;ref=REF-789')
    expect(emailArgs.html).toContain('View Your Order')
  })

  it('notifyBookingCreated generates customer CTA with ?tab=bookings&bookingId=...', async () => {
    const mockReq = {
      headers: {
        host: 'clinic.medical.org',
      },
    }

    await notifyBookingCreated({
      bookingId: 'book_999',
      serviceName: 'Consultation',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      startTime: '2026-12-01T10:00:00Z',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('john@example.com')
    expect(emailArgs.html).toContain('https://clinic.medical.org/my-account/orders?tab=bookings&amp;bookingId=book_999')
    expect(emailArgs.html).toContain('Manage Your Appointment')
  })

  it('notifyBookingCreated omits account CTA and adds reschedule/cancel notice for guest bookings', async () => {
    const mockReq = {
      headers: {
        host: 'clinic.medical.org',
      },
    }

    await notifyBookingCreated({
      bookingId: 'book_guest_123',
      serviceName: 'Consultation',
      customerName: 'Guest User',
      customerEmail: 'guest@example.com',
      startTime: '2026-12-01T10:00:00Z',
      isGuest: true,
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('guest@example.com')
    expect(emailArgs.html).not.toContain('Manage Your Appointment')
    expect(emailArgs.html).not.toContain('/my-account/orders')
    expect(emailArgs.html).not.toContain('إذا كنت ترغب في تعديل أو إلغاء موعدك')
    expect(emailArgs.html).not.toMatch(/[\u0600-\u06FF]/)
    expect(emailArgs.html).toContain('If you need to reschedule or cancel your appointment')
  })

  it('notifyBookingCreated dispatches admin notification email and alert when admin users exist', async () => {
    const adminCreate = vi.fn().mockResolvedValue({ id: 'alert_admin_1' })
    const adminPayload: any = {
      sendEmail: mockSendEmail,
      create: adminCreate,
      find: vi.fn().mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'users') {
          return {
            docs: [{ id: 'admin_1', email: 'admin@example.com', role: 'admin' }],
            hasNextPage: false,
            totalDocs: 1,
          }
        }
        return { docs: [], totalDocs: 0 }
      }),
      findGlobal: vi.fn().mockImplementation(async ({ slug }: { slug: string }) => {
        if (slug === 'notification-settings') {
          return {
            enabled: true,
            mode: 'self-hosted',
            emailEnabled: true,
            emailProvider: 'payload',
            wsEnabled: true,
          }
        }
        if (slug === 'settings') {
          return {
            siteName: { en: 'Asaas Foundation', ar: 'Asaas Foundation' },
            email: 'support@example.com',
          }
        }
        return {}
      }),
      logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
      config: {
        custom: {
          notificationsPluginOptions: {
            usersCollection: 'users',
            settingsGlobal: 'notification-settings',
            isAdmin: (user: any) => user?.role === 'admin',
            hasCustomIsAdmin: true,
            defaultAdminRole: 'admin',
            emailTemplate: getAsaasEmailTemplate() || undefined,
            templates: asaasDefaultNotificationTemplates,
            siteInfoResolver: asaasSiteInfoResolver,
            channels: {
              email: true,
              sms: true,
              realtime: true,
              push: true,
              whatsapp: true,
              telegram: true,
              apprise: true,
              database: true,
              alert: true,
            },
          },
        },
      },
    }

    await notifyBookingCreated({
      bookingId: 'book_admin_email_1',
      serviceName: 'Consultation',
      customerName: 'Guest User',
      customerEmail: 'guest@example.com',
      startTime: '2026-12-01T10:00:00Z',
      isGuest: true,
      payload: adminPayload,
      req: { headers: { host: 'clinic.medical.org' }, payload: adminPayload },
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(2)
    const recipients = mockSendEmail.mock.calls.map((c: any) => c[0].to)
    expect(recipients).toContain('guest@example.com')
    expect(recipients).toContain('admin@example.com')

    const adminEmailCall = mockSendEmail.mock.calls.find(
      (c: any) => c[0].to === 'admin@example.com',
    )?.[0]
    expect(adminEmailCall.subject).toBe('New Booking: Consultation')
    expect(adminEmailCall.html).toContain('Guest User')
    expect(adminCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'alerts',
        data: expect.objectContaining({
          recipient: 'admin_1',
          alertType: 'booking_created',
        }),
      }),
    )
  })

  it('notifyRefundRaised generates customer CTA with ?tab=ecommerce&refundId=...&ref=...', async () => {
    const mockReq = {
      headers: {
        host: 'store.com',
      },
    }

    await notifyRefundRaised({
      refundId: 'ref_abc',
      reference: 'RF-001',
      orderReference: 'ORD-555',
      customerName: 'Alice',
      customerEmail: 'alice@example.com',
      refundType: 'full',
      amount: 45,
      reason: 'Wrong size',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('alice@example.com')
    expect(emailArgs.html).toContain('https://store.com/my-account/orders?tab=ecommerce&amp;refundId=ref_abc&amp;ref=ORD-555')
    expect(emailArgs.html).toContain('Track Return &amp; Refund')
  })

  it('notifyRefundIssued generates customer CTA with ?tab=ecommerce&refundId=...', async () => {
    const mockReq = {
      headers: {
        host: 'store.com',
      },
    }

    await notifyRefundIssued({
      refundId: 'ref_done_99',
      orderReference: 'ORD-888',
      customerName: 'Bob',
      customerEmail: 'bob@example.com',
      amount: 120,
      currency: 'USD',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('bob@example.com')
    expect(emailArgs.html).toContain('https://store.com/my-account/orders?tab=ecommerce&amp;refundId=ref_done_99&amp;ref=ORD-888')
    expect(emailArgs.html).toContain('View Refund in Account')
  })

  it('notifyBookingRescheduled generates customer CTA with ?tab=bookings&bookingId=...&rescheduled=true', async () => {
    const mockReq = {
      headers: {
        host: 'spa.wellness.com',
      },
    }

    await notifyBookingRescheduled({
      bookingId: 'book_444',
      serviceName: 'Deep Tissue Massage',
      customerName: 'Charlie',
      customerEmail: 'charlie@example.com',
      newStartTime: '2026-12-05T14:00:00Z',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('charlie@example.com')
    expect(emailArgs.html).toContain('https://spa.wellness.com/my-account/orders?tab=bookings&amp;bookingId=book_444&amp;rescheduled=true')
    expect(emailArgs.html).toContain('View Updated Appointment')
  })

  it('notifyBookingCancelled generates customer CTA linking to /booking with service & cancelledId params', async () => {
    const mockReq = {
      headers: {
        host: 'spa.wellness.com',
      },
    }

    await notifyBookingCancelled({
      bookingId: 'book_canc_1',
      serviceName: 'Aromatherapy',
      customerName: 'Diana',
      customerEmail: 'diana@example.com',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('diana@example.com')
    expect(emailArgs.html).toContain('https://spa.wellness.com/booking?service=Aromatherapy&amp;cancelledId=book_canc_1')
    expect(emailArgs.html).toContain('Book New Appointment')
  })

  it('notifyPasswordChanged generates customer CTA with /my-account?section=security&updated=password', async () => {
    const mockReq = {
      headers: {
        host: 'auth.platform.io',
      },
    }

    await notifyPasswordChanged({
      userId: 'usr_777',
      userEmail: 'user@platform.io',
      userName: 'Alex',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('user@platform.io')
    expect(emailArgs.html).toContain('https://auth.platform.io/my-account?section=security&amp;updated=password')
    expect(emailArgs.html).toContain('Go to Security Settings')
  })

  it('notifyContactSubmitted generates customer CTA with /contact?status=received&inquiry=...', async () => {
    const mockReq = {
      headers: {
        host: 'company.org',
      },
    }

    await notifyContactSubmitted({
      contactId: 'cnt_55',
      name: 'Emma',
      email: 'emma@client.com',
      subject: 'Partnership Inquiry',
      message: 'Hello partnership team',
      payload: mockPayload,
      req: mockReq,
    })

    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    const emailArgs = mockSendEmail.mock.calls[0][0]
    expect(emailArgs.to).toBe('emma@client.com')
    expect(emailArgs.html).toContain('https://company.org/contact?status=received&amp;inquiry=Partnership%20Inquiry')
    expect(emailArgs.html).toContain('View Contact Page')
  })

  it('notifyOrderPlaced sends rich admin notification email with all customer, items, shipping, taxes, and view order details', async () => {
    const notifySpy = vi.spyOn(realtime, 'notify').mockResolvedValue({
      success: true,
      channelsDispatched: ['email'],
    } as any)

    const mockReq = {
      headers: {
        'x-forwarded-host': 'store.example.com',
        'x-forwarded-proto': 'https',
      },
    }

    await notifyOrderPlaced({
      orderId: 'ord_98765',
      reference: 'ORDER-2026-987',
      customerName: 'Alice Johnson',
      customerEmail: 'alice@example.com',
      amount: 145.0,
      subtotal: 120.0,
      deliveryCost: 10.0,
      taxAmount: 15.0,
      currency: 'GBP',
      paymentMethod: 'card',
      items: [
        {
          title: 'Premium T-Shirt',
          quantity: 2,
          price: 35.0,
          thumbnail: 'https://cdn.example.com/images/tshirt.png',
          variations: 'Size: L, Color: Navy',
        },
        {
          title: 'Cotton Socks',
          quantity: 1,
          price: 50.0,
          thumbnail: '/media/socks.jpg',
          variations: 'One Size',
        },
      ],
      shippingAddress: {
        recipientName: 'Alice Johnson',
        addressLine1: '10 Downing Street',
        city: 'London',
        postalCode: 'SW1A 2AA',
        country: 'United Kingdom',
        phone: '+44 20 7925 0918',
      },
      deliveryMethod: {
        methodTitle: 'Royal Mail Tracked 24',
        zoneName: 'United Kingdom Zone',
        estimatedDays: '1-2 business days',
        deliveryCost: 10.0,
      },
      payload: mockPayload,
      req: mockReq,
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    const notifyCall = notifySpy.mock.calls[notifySpy.mock.calls.length - 1][0]

    expect(notifyCall.event).toBe('TRANSACTION_COMPLETED')
    expect(notifyCall.recipients).toBe('admins')
    expect(notifyCall.cta).toEqual({
      url: 'https://store.example.com/admin/collections/orders/ord_98765',
      buttonLabel: 'View Order',
    })

    const body = notifyCall.emailContent as string

    // 1. Customer name and address
    expect(body).toContain('Alice Johnson')
    expect(body).toContain('10 Downing Street')
    expect(body).toContain('London')
    expect(body).toContain('SW1A 2AA')
    expect(body).toContain('United Kingdom')
    expect(body).toContain('+44 20 7925 0918')

    // 2. Chosen shipping method
    expect(body).toContain('Royal Mail Tracked 24')
    expect(body).toContain('United Kingdom Zone')
    expect(body).toContain('1-2 business days')
    expect(body).toContain('GBP 10.00')

    // 3. Items with thumbnail, title, variations, quantity, and price
    expect(body).toContain('Premium T-Shirt')
    expect(body).toContain('https://cdn.example.com/images/tshirt.png')
    expect(body).toContain('Size: L, Color: Navy')
    expect(body).toContain('×2')
    expect(body).toContain('GBP 35.00')
    expect(body).toContain('GBP 70.00')

    expect(body).toContain('Cotton Socks')
    expect(body).toContain('https://store.example.com/media/socks.jpg')
    expect(body).toContain('One Size')
    expect(body).toContain('×1')
    expect(body).toContain('GBP 50.00')

    // 4. Price for delivery and taxes followed by total paid
    expect(body).toContain('Subtotal:')
    expect(body).toContain('GBP 120.00')
    expect(body).toContain('Price for Delivery (Royal Mail Tracked 24):')
    expect(body).toContain('Taxes:')
    expect(body).toContain('GBP 15.00')
    expect(body).toContain('Total Paid:')
    expect(body).toContain('GBP 145.00')

    // 5. 'View Order' button
    expect(body).toContain('https://store.example.com/admin/collections/orders/ord_98765')
    expect(body).toContain('View Order')
  })

  it('notifyOrderPlaced auto-populates missing thumbnails, variations, address, and deliveryMethod from database orderDoc', async () => {
    const notifySpy = vi.spyOn(realtime, 'notify').mockResolvedValue({
      success: true,
      channelsDispatched: ['email'],
    } as any)

    const mockOrderDoc = {
      id: 'ord_auto_123',
      reference: 'REF-AUTO-999',
      total: 85.0,
      taxAmount: 5.0,
      shippingAddress: {
        firstName: 'Robert',
        lastName: 'Taylor',
        addressLine1: '45 Baker St',
        city: 'London',
        postalCode: 'NW1 6XE',
        country: 'United Kingdom',
        phone: '+44 7700 900123',
      },
      deliveryMethod: {
        methodTitle: 'Express Courier',
        zoneName: 'UK Metro',
        estimatedDays: 'Next day',
        deliveryCost: 10.0,
      },
      items: [
        {
          quantity: 1,
          price: 70.0,
          product: {
            title: 'Mechanical Keyboard',
            thumbnail: {
              url: 'https://images.example.com/keyboard.jpg',
            },
          },
          variant: {
            title: 'Tactile Brown Switches',
            options: [
              { label: 'Brown Switches' },
              { label: 'RGB Backlit' },
            ],
            image: {
              url: 'https://images.example.com/keyboard-brown.jpg',
            },
          },
        },
      ],
    }

    const payloadWithFind = {
      ...mockPayload,
      findByID: vi.fn().mockResolvedValue(mockOrderDoc),
    }

    const mockReq = {
      headers: {
        host: 'shop.net',
      },
    }

    await notifyOrderPlaced({
      orderId: 'ord_auto_123',
      customerEmail: 'robert@example.com',
      amount: 85.0,
      currency: 'GBP',
      items: [], // empty args items - should be populated from orderDoc!
      payload: payloadWithFind,
      req: mockReq,
    })

    expect(payloadWithFind.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'orders',
        id: 'ord_auto_123',
        depth: 2,
      }),
    )

    const notifyCall = notifySpy.mock.calls[notifySpy.mock.calls.length - 1][0]
    const body = notifyCall.emailContent as string

    // Customer
    expect(body).toContain('Robert Taylor')
    expect(body).toContain('45 Baker St')

    // Delivery method
    expect(body).toContain('Express Courier')
    expect(body).toContain('UK Metro')

    // Item details resolved from orderDoc relations
    expect(body).toContain('Mechanical Keyboard')
    expect(body).toContain('https://images.example.com/keyboard-brown.jpg')
    expect(body).toContain('Brown Switches, RGB Backlit')
    expect(body).toContain('GBP 70.00')

    // Delivery, Tax, Total
    expect(body).toContain('Price for Delivery (Express Courier):')
    expect(body).toContain('GBP 10.00')
    expect(body).toContain('Taxes:')
    expect(body).toContain('GBP 5.00')
    expect(body).toContain('Total Paid:')
    expect(body).toContain('GBP 85.00')

    // Button
    expect(notifyCall?.cta?.buttonLabel).toBe('View Order')
    expect(notifyCall?.cta?.url).toBe('https://shop.net/admin/collections/orders/ord_auto_123')
  })

  it('notifyOrderPlaced resolves guest name from linked transaction for digital/subscription orders and suppresses duplicate customer email', async () => {
    const notifySpy = vi.spyOn(realtime, 'notify').mockResolvedValue({
      success: true,
      channelsDispatched: ['email', 'alert'],
    } as any)
    notifySpy.mockClear()

    const payloadWithTx = {
      ...mockPayload,
      findByID: vi.fn().mockResolvedValue({
        id: 'ord_sub_only_guest',
        orderType: 'subscription',
        customerEmail: 'mohzayyan99@gmail.com',
        amount: 14700,
        currency: 'USD',
        transactions: [
          {
            id: 'tx_1',
            metadata: { recipientName: 'Mohammed Alzayyan' },
          },
        ],
        items: [],
      }),
    }

    await notifyOrderPlaced({
      orderId: 'ord_sub_only_guest',
      customerName: 'Customer',
      customerEmail: undefined,
      orderType: 'subscription',
      amount: 147,
      currency: 'USD',
      items: [{ title: 'Asaas Pro Membership', quantity: 3, price: 49 }],
      payload: payloadWithTx,
    })

    // Subscription customer receives dedicated activation email, NOT duplicate plain order confirmation
    expect(mockSendEmail).not.toHaveBeenCalled()
    expect(notifySpy).toHaveBeenCalledTimes(1)
    const notifyCall = notifySpy.mock.calls[0][0]
    expect(notifyCall.alert?.description).toBe('Order received from Mohammed Alzayyan (USD 147.00)')
    expect(notifyCall.emailContent).toContain('Mohammed Alzayyan')
  })

  it('notifyContactSubmitted strips payload and req framework objects from notify() data', async () => {
    const notifySpy = vi.spyOn(realtime, 'notify').mockResolvedValue({
      success: true,
      channelsDispatched: ['email', 'realtime', 'alert'],
    } as any)
    notifySpy.mockClear()

    const circularPayload = {
      ...mockPayload,
      collections: {},
    }
    ;(circularPayload as any).self = circularPayload

    await notifyContactSubmitted({
      contactId: 'cnt_safe_1',
      name: 'Grace Hopper',
      email: 'grace@example.com',
      subject: 'Hello',
      message: 'Testing clean serialization',
      payload: circularPayload,
      req: { headers: { host: 'example.com' } },
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    const callArgs = notifySpy.mock.calls[0][0]
    expect(callArgs.event).toBe('CONTACT_SUBMITTED')
    expect(callArgs.data).not.toHaveProperty('payload')
    expect(callArgs.data).not.toHaveProperty('req')
    expect(callArgs.data).toMatchObject({
      contactId: 'cnt_safe_1',
      name: 'Grace Hopper',
      email: 'grace@example.com',
    })
  })

  it('notifyOrderPlaced dispatches customer alert & realtime toast when userId is provided', async () => {
    const notifySpy = vi.spyOn(realtime, 'notify').mockResolvedValue({
      success: true,
      channelsDispatched: ['alert', 'realtime'],
    } as any)
    notifySpy.mockClear()

    await notifyOrderPlaced({
      orderId: 'ord_cust_1',
      reference: 'ORD-CUST-1',
      userId: 'user_99',
      customerName: 'Samira',
      customerEmail: 'samira@example.com',
      amount: 120,
      currency: 'USD',
      items: [{ title: 'Item', quantity: 1, price: 120 }],
      payload: mockPayload,
    })

    expect(notifySpy).toHaveBeenCalledTimes(2)
    const customerCall = notifySpy.mock.calls.find(
      (c) => Array.isArray(c[0].recipients) && c[0].recipients.includes('user_99'),
    )?.[0]
    expect(customerCall).toBeDefined()
    expect(customerCall?.event).toBe('ORDER_PLACED')
    expect(customerCall?.channels).toEqual(['alert', 'realtime'])
    expect(customerCall?.data).not.toHaveProperty('payload')
  })
})

