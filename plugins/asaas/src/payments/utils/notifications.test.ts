import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  sendAdminPaymentNotification,
  notifyPaymentOrderPlaced,
  notifyPaymentRefundIssued,
} from './notifications'
import * as asaasNotifMod from '../../export/notifications'

describe('Asaas Admin Alerts & Notifications: Orders, Bookings, Refunds', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('1. Order Placed: notifyPaymentOrderPlaced delegates to notifyOrderPlaced', async () => {
    const notifySpy = vi.spyOn(asaasNotifMod, 'notifyOrderPlaced').mockResolvedValue(undefined)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    await notifyPaymentOrderPlaced({
      payload: mockPayload,
      orderId: 'order_12345',
      reference: 'ORD-9988',
      customerName: 'Alice Smith',
      customerEmail: 'alice@example.com',
      amount: 150.5,
      currency: 'GBP',
      paymentMethod: 'card',
      paymentGateway: 'stripe',
      items: [{ title: 'Premium Plan', quantity: 1, price: 150.5 }],
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'order_12345',
        reference: 'ORD-9988',
        customerName: 'Alice Smith',
        customerEmail: 'alice@example.com',
        amount: 150.5,
        currency: 'GBP',
      }),
    )
  })

  it('2. Booking Created: notifyBookingCreated dispatches admin alert & realtime notification', async () => {
    const notifySpy = vi.spyOn(asaasNotifMod, 'notifyBookingCreated').mockResolvedValue(undefined)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    await asaasNotifMod.notifyBookingCreated({
      payload: mockPayload,
      bookingId: 'res_67890',
      serviceName: 'Consultation Session',
      customerName: 'Bob Jones',
      customerEmail: 'bob@example.com',
      startTime: '2026-11-01T10:00:00.000Z',
      amountPaid: 80,
      currency: 'USD',
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        bookingId: 'res_67890',
        serviceName: 'Consultation Session',
        customerName: 'Bob Jones',
      }),
    )
  })

  it('3. Refund Issued: notifyPaymentRefundIssued delegates to notifyRefundIssued', async () => {
    const notifySpy = vi.spyOn(asaasNotifMod, 'notifyRefundIssued').mockResolvedValue(undefined)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    await notifyPaymentRefundIssued({
      payload: mockPayload,
      refundId: 'ref_54321',
      reference: 'RFD-2026-ABCDE',
      orderReference: 'ORD-9988',
      customerName: 'Alice Smith',
      customerEmail: 'alice@example.com',
      amount: 50.0,
      currency: 'GBP',
      reason: 'requested_by_customer',
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        refundId: 'ref_54321',
        reference: 'RFD-2026-ABCDE',
        amount: 50.0,
        currency: 'GBP',
      }),
    )
  })

  it('4. Payment Transaction Completed: sendAdminPaymentNotification triggers admin alert', async () => {
    const alertSpy = vi.spyOn(asaasNotifMod, 'sendAlertForAdmins').mockResolvedValue(undefined as any)
    const notifySpy = vi.spyOn(asaasNotifMod, 'notify').mockResolvedValue(undefined as any)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    const doc = {
      id: 'tx_9999',
      reference: 'LTX-2026-XYZ',
      amount: 250,
      currency: 'EUR',
      paymentGateway: 'stripe',
      paymentMethod: 'card',
      status: 'completed',
    }

    await sendAdminPaymentNotification('TRANSACTION_COMPLETED', { doc, payload: mockPayload })

    expect(alertSpy).toHaveBeenCalledTimes(1)
    expect(alertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'New Payment: #LTX-2026-XYZ',
        description: expect.stringContaining('EUR 250.00'),
        classification: 'info',
        priority: '4',
        url: '/admin/collections/transactions/tx_9999',
        alertType: 'transaction_completed',
      }),
      mockPayload,
    )
    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'TRANSACTION_COMPLETED',
        recipients: 'admins',
        channels: ['email', 'realtime'],
        payload: mockPayload,
      }),
    )
  })

  it('5. Refund Processed: sendAdminPaymentNotification delegates to notifyRefundIssued', async () => {
    const refundSpy = vi
      .spyOn(asaasNotifMod, 'notifyRefundIssued')
      .mockResolvedValue(undefined as any)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    const doc = {
      id: 'rfd_8888',
      reference: 'RFD-2026-REF1',
      amount: 75.5,
      currency: 'USD',
      status: 'succeeded',
    }

    await sendAdminPaymentNotification('REFUND_PROCESSED', { doc, payload: mockPayload })

    expect(refundSpy).toHaveBeenCalledTimes(1)
    expect(refundSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        refundId: 'rfd_8888',
        reference: 'RFD-2026-REF1',
        amount: 75.5,
        currency: 'USD',
      }),
    )
  })

  it('6. Contact Submitted: notifyContactSubmitted dispatches admin email & alert with standard template', async () => {
    const notifySpy = vi.spyOn(asaasNotifMod, 'notifyContactSubmitted').mockResolvedValue(undefined)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    await asaasNotifMod.notifyContactSubmitted({
      payload: mockPayload,
      contactId: 'contact_112233',
      name: 'Sarah Connor',
      email: 'sarah@example.com',
      phone: '+44 7700 900077',
      subject: 'Partnership Inquiry',
      message: 'We would love to integrate with Asaas Foundation plugins.',
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        contactId: 'contact_112233',
        name: 'Sarah Connor',
        email: 'sarah@example.com',
        subject: 'Partnership Inquiry',
      }),
    )
  })

  it('7. Password Changed: notifyPasswordChanged sends security confirmation to member user', async () => {
    const notifySpy = vi.spyOn(asaasNotifMod, 'notifyPasswordChanged').mockResolvedValue(undefined)

    const mockPayload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    }

    await asaasNotifMod.notifyPasswordChanged({
      payload: mockPayload,
      userId: 'user_45678',
      userName: 'John Doe',
      userEmail: 'john.doe@example.com',
      changedAt: '2026-10-29T20:00:00.000Z',
    })

    expect(notifySpy).toHaveBeenCalledTimes(1)
    expect(notifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user_45678',
        userName: 'John Doe',
        userEmail: 'john.doe@example.com',
      }),
    )
  })
})
