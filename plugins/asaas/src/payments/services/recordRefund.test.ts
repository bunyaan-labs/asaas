import { describe, it, expect, vi, beforeEach } from 'vitest'
import { recordRefundSettlement } from './recordRefund'
import { handleRefund } from '../adapters/stripe/web-hooks/handleRefund'
import { sendAdminPaymentNotification } from '../utils/notifications'
import * as payableLifecycleMod from './payableLifecycle.service'
import * as notifMod from '../../export/notifications'

function createRefundMockPayload() {
  const db: Record<string, any[]> = {
    transactions: [],
    refunds: [],
    orders: [],
  }

  let seq = 1
  const matchContains = (val: any, target: any) =>
    Array.isArray(val) ? val.map(String).includes(String(target)) : String(val) === String(target)

  const matchesClause = (doc: any, clause: Record<string, any>): boolean => {
    for (const [k, cond] of Object.entries(clause)) {
      if (k === 'and' && Array.isArray(cond)) {
        if (!cond.every((sub) => matchesClause(doc, sub))) return false
        continue
      }
      if (k === 'or' && Array.isArray(cond)) {
        if (!cond.some((sub) => matchesClause(doc, sub))) return false
        continue
      }
      const val = k.split('.').reduce((acc: any, part) => (acc ? acc[part] : undefined), doc)
      if (cond && typeof cond === 'object') {
        if ('equals' in cond && String(val) !== String(cond.equals)) return false
        if ('contains' in cond && !matchContains(val, cond.contains)) return false
      }
    }
    return true
  }

  return {
    db,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    find: vi.fn(async ({ collection, where }: any) => {
      const list = db[collection] || []
      const docs = where ? list.filter((d) => matchesClause(d, where)) : list
      return { docs, totalDocs: docs.length }
    }),
    findByID: vi.fn(async ({ collection, id }: any) => {
      const list = db[collection] || []
      return list.find((d) => String(d.id) === String(id)) || null
    }),
    create: vi.fn(async ({ collection, data }: any) => {
      // Enforce the exact `min: 0` non-negative constraint of Transactions.amount
      if (collection === 'transactions' && (typeof data.amount !== 'number' || data.amount < 0)) {
        throw new Error(`ValidationError: Transaction Amount must be >= 0 (received ${data.amount})`)
      }
      const doc = {
        id: `${collection}_${seq++}`,
        ...data,
        ...(collection === 'refunds' && !data.reference
          ? { reference: `RFD-2026-TEST${seq}` }
          : {}),
      }
      if (!db[collection]) db[collection] = []
      db[collection].push(doc)
      return doc
    }),
    update: vi.fn(async ({ collection, id, data }: any) => {
      const list = db[collection] || []
      const idx = list.findIndex((d) => String(d.id) === String(id))
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...data }
        return list[idx]
      }
      return null
    }),
  } as any
}

describe('Refund Settlement & Stripe charge.refunded Webhook', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('records full Stripe refund with positive transaction amount, marks split orders refunded, and unpacks chunked items', async () => {
    const payload = createRefundMockPayload()
    const payableSpy = vi
      .spyOn(payableLifecycleMod, 'dispatchPayablePaymentRefunded')
      .mockResolvedValue({ dispatched: 2, errors: [] })

    const rawItemsJson = JSON.stringify([
      {
        collection: 'products',
        id: 'prod_shirt',
        variantId: 'var_m_black',
        title: 'Relaxed Fit Vintage Wash T-Shirt',
        quantity: 2,
      },
      {
        collection: 'products',
        id: 'prod_sub',
        title: 'Asaas Pro Membership',
        quantity: 3,
        isSubscription: true,
      },
    ])
    // Simulate Stripe 500-char metadata chunking (`items` + `items_1`)
    const splitAt = Math.floor(rawItemsJson.length / 2)

    payload.db.transactions.push({
      id: 'tx_charge_1',
      type: 'charge',
      amount: 211.98,
      currency: 'USD',
      status: 'completed',
      paymentGateway: 'stripe',
      paymentMethod: 'card',
      stripePaymentIntentId: 'pi_refund_full_1',
      metadata: {
        recipientName: 'Mohammed Alzayyan',
        customerEmail: 'mohzayyan99@gmail.com',
        items: rawItemsJson.slice(0, splitAt),
        items_1: rawItemsJson.slice(splitAt),
      },
    })

    payload.db.orders.push(
      {
        id: 'ord_reg_1',
        orderType: 'product',
        status: 'completed',
        amount: 6498,
        transactions: ['tx_charge_1'],
      },
      {
        id: 'ord_sub_1',
        orderType: 'subscription',
        status: 'completed',
        amount: 14700,
        transactions: ['tx_charge_1'],
      },
    )

    const event: any = {
      id: 'evt_refund_1',
      data: {
        object: {
          id: 'ch_1',
          payment_intent: 'pi_refund_full_1',
          amount: 21198,
          amount_refunded: 21198,
          currency: 'usd',
          refunded: true,
          refunds: {
            data: [{ id: 're_stripe_full_1', amount: 21198, reason: 'requested_by_customer' }],
          },
        },
      },
    }

    await handleRefund({ event, payload, stripe: {} as any })

    // 1. Refunds collection & positive `type: 'refund'` Transaction created cleanly
    expect(payload.db.refunds).toHaveLength(1)
    expect(payload.db.refunds[0]).toEqual(
      expect.objectContaining({
        transaction: 'tx_charge_1',
        type: 'full',
        amount: 211.98,
        currency: 'USD',
        status: 'succeeded',
        reason: 'requested_by_customer',
      }),
    )

    const refundTx = payload.db.transactions.find((t: any) => t.type === 'refund')
    expect(refundTx).toBeDefined()
    expect(refundTx.amount).toBe(211.98)
    expect(refundTx.status).toBe('completed')
    expect(refundTx.metadata.originalTransactionId).toBe('tx_charge_1')
    expect(refundTx.metadata.externalRefundId).toBe('re_stripe_full_1')
    expect(refundTx.metadata.recipientName).toBe('Mohammed Alzayyan')

    // 2. Both split orders updated to 'refunded'
    expect(payload.db.orders.every((o: any) => o.status === 'refunded')).toBe(true)

    // 3. Chunked items unpacked cleanly and dispatched to restore inventory
    expect(payableSpy).toHaveBeenCalledTimes(1)
    expect(payableSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        isFullRefund: true,
        refundAmountInSmallestUnit: 21198,
        currency: 'USD',
        rawItems: JSON.parse(rawItemsJson),
      }),
    )

    // 4. Re-delivering the exact same Stripe webhook is strictly idempotent
    await handleRefund({ event, payload, stripe: {} as any })
    expect(payload.db.refunds).toHaveLength(1)
    expect(payload.db.transactions.filter((t: any) => t.type === 'refund')).toHaveLength(1)
  })

  it('self-heals missing refund transaction & order status when a prior full refund doc already exists', async () => {
    const payload = createRefundMockPayload()
    vi.spyOn(payableLifecycleMod, 'dispatchPayablePaymentRefunded').mockResolvedValue({
      dispatched: 1,
      errors: [],
    })

    payload.db.transactions.push({
      id: 'tx_charge_legacy',
      type: 'charge',
      amount: 211.98,
      currency: 'USD',
      status: 'completed',
      paymentGateway: 'stripe',
      paymentMethod: 'card',
      stripePaymentIntentId: 'pi_recover_1',
    })
    payload.db.refunds.push({
      id: 'rfd_existing_1',
      reference: 'RFD-2026-65N1B',
      transaction: 'tx_charge_legacy',
      type: 'full',
      amount: 211.98,
      currency: 'USD',
      status: 'succeeded',
    })
    payload.db.orders.push({
      id: 'ord_recover_1',
      orderType: 'product',
      status: 'completed',
      transactions: ['tx_charge_legacy'],
      items: [{ product: 'prod_1', quantity: 2 }],
    })

    const res = await recordRefundSettlement({
      payload,
      originalTransaction: payload.db.transactions[0],
      refundAmountSmallest: 21198,
      currency: 'USD',
      isFullRefund: true,
      externalRefundId: 're_recover_1',
    })

    expect(payload.db.refunds).toHaveLength(1)
    expect(res.refundDoc.id).toBe('rfd_existing_1')
    expect(res.refundTransaction).toBeDefined()
    expect(res.refundTransaction.amount).toBe(211.98)
    expect(payload.db.orders[0].status).toBe('refunded')
  })

  it('transitions orders to refunded only when cumulative partial refunds reach the full charge', async () => {
    const payload = createRefundMockPayload()
    const payableSpy = vi
      .spyOn(payableLifecycleMod, 'dispatchPayablePaymentRefunded')
      .mockResolvedValue({ dispatched: 1, errors: [] })

    payload.db.transactions.push({
      id: 'tx_partial_1',
      type: 'charge',
      amount: 100,
      currency: 'USD',
      status: 'completed',
      paymentGateway: 'stripe',
      paymentMethod: 'card',
      stripePaymentIntentId: 'pi_partial_1',
      metadata: { items: JSON.stringify([{ collection: 'products', id: 'prod_1', quantity: 1 }]) },
    })
    payload.db.orders.push({
      id: 'ord_partial_1',
      orderType: 'product',
      status: 'completed',
      transactions: ['tx_partial_1'],
    })

    await recordRefundSettlement({
      payload,
      originalTransaction: payload.db.transactions[0],
      refundAmountSmallest: 4000,
      currency: 'USD',
      isFullRefund: false,
      externalRefundId: 're_part_1',
    })

    expect(payload.db.orders[0].status).toBe('completed')
    expect(payableSpy).toHaveBeenLastCalledWith(expect.objectContaining({ isFullRefund: false }))

    await recordRefundSettlement({
      payload,
      originalTransaction: payload.db.transactions[0],
      refundAmountSmallest: 6000,
      currency: 'USD',
      isFullRefund: false,
      externalRefundId: 're_part_2',
    })

    expect(payload.db.refunds).toHaveLength(2)
    expect(payload.db.transactions.filter((t: any) => t.type === 'refund')).toHaveLength(2)
    expect(payload.db.orders[0].status).toBe('refunded')
    expect(payableSpy).toHaveBeenLastCalledWith(expect.objectContaining({ isFullRefund: true }))
  })

  it('resolves guest recipientName and email from linked transaction during REFUND_PROCESSED alerts', async () => {
    const refundNotifySpy = vi
      .spyOn(notifMod, 'notifyRefundIssued')
      .mockResolvedValue(undefined as any)

    const payload: any = {
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      findByID: vi.fn().mockResolvedValue({
        id: 'tx_guest_1',
        metadata: {
          recipientName: 'Mohammed Alzayyan',
          guestEmail: 'mohzayyan99@gmail.com',
        },
      }),
    }

    await sendAdminPaymentNotification(
      'REFUND_PROCESSED',
      {
        id: 'rfd_guest_1',
        reference: 'RFD-2026-GUEST',
        transaction: 'tx_guest_1',
        amount: 211.98,
        currency: 'USD',
        type: 'full',
        reason: 'other',
      },
      payload,
    )

    expect(refundNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: 'Mohammed Alzayyan',
        customerEmail: 'mohzayyan99@gmail.com',
        amount: 211.98,
      }),
    )
  })
})
