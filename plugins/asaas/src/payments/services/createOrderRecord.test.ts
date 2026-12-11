import { describe, it, expect, vi } from 'vitest'
import {
  createOrderRecord,
  settleStripeTransactionAndOrder,
  linkSubscriptionToOrder,
} from './createOrderRecord'

function createInMemoryPayload() {
  const db: Record<string, any[]> = {
    transactions: [],
    orders: [],
    subscriptions: [],
  }
  let seq = 1

  const matchesWhere = (doc: any, where: any): boolean => {
    if (!where) return true
    if (where.stripePaymentIntentId?.equals) {
      return doc.stripePaymentIntentId === where.stripePaymentIntentId.equals
    }
    if (where.transactions?.contains) {
      return Array.isArray(doc.transactions) && doc.transactions.includes(where.transactions.contains)
    }
    if (Array.isArray(where.id?.in)) {
      return where.id.in.includes(String(doc.id))
    }
    return false
  }

  return {
    db,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    find: vi.fn(async ({ collection, where }: any) => {
      const rows = (db[collection] || []).filter((d) => matchesWhere(d, where))
      return { docs: rows, totalDocs: rows.length }
    }),
    create: vi.fn(async ({ collection, data }: any) => {
      const id = `${collection}_${seq++}`
      const doc = { id, ...data }
      db[collection] = db[collection] || []
      db[collection].push(doc)
      return doc
    }),
    update: vi.fn(async ({ collection, id, data }: any) => {
      const list = db[collection] || []
      const idx = list.findIndex((d) => d.id === id)
      if (idx === -1) return null
      list[idx] = { ...list[idx], ...data }
      return list[idx]
    }),
  } as any
}

describe('Transaction-First Order & Settlement Service', () => {
  it('prevents duplicate Transactions and Orders when browser verification and webhook race concurrently', async () => {
    const payload = createInMemoryPayload()

    const commonParams = {
      payload,
      paymentIntentId: 'pi_test_race_123',
      amountInSmallestUnit: 10300,
      currency: 'usd',
      customerEmail: 'Guest@Example.com',
      orderType: 'subscription' as const,
      items: [{ id: 'prod_1', quantity: 1 }],
      metadata: {
        deliveryMethodTitle: 'Express Shipping',
        deliveryCost: '5',
        taxAmount: '0',
      },
    }

    // Fire browser verify & Stripe webhook concurrently
    const [res1, res2] = await Promise.all([
      settleStripeTransactionAndOrder(commonParams),
      settleStripeTransactionAndOrder(commonParams),
    ])

    // Fire a subsequent webhook retry sequentially
    const res3 = await settleStripeTransactionAndOrder(commonParams)

    expect(payload.db.transactions).toHaveLength(1)
    expect(payload.db.orders).toHaveLength(1)

    expect(res1.order?.id).toBe(res2.order?.id)
    expect(res2.order?.id).toBe(res3.order?.id)
    expect(res1.order?.reference).toBe(payload.db.orders[0].id)
    expect(res3.isNewTransaction).toBe(false)

    const orderDoc = payload.db.orders[0]
    expect(orderDoc.transactions).toEqual([payload.db.transactions[0].id])
    expect(orderDoc.customerEmail).toBe('guest@example.com')
    expect(orderDoc.amount).toBe(10300)
    expect(orderDoc.currency).toBe('USD')
    expect(orderDoc.orderType).toBe('subscription')
    // Ensure non-schema fields and redundant orderReference are never written to orders
    expect(orderDoc).not.toHaveProperty('orderReference')
    expect(orderDoc).not.toHaveProperty('total')
    expect(orderDoc).not.toHaveProperty('paymentMethod')
    expect(orderDoc).not.toHaveProperty('paymentGateway')
    expect(orderDoc).not.toHaveProperty('transaction')
    expect(orderDoc).not.toHaveProperty('notes')
  })

  it('interprets small smallest-unit amounts accurately (e.g. $3.00 = 300 cents) without treating them as major units', async () => {
    const payload = createInMemoryPayload()

    const order = await createOrderRecord({
      payload,
      amount: 300,
      amountUnit: 'smallest',
      currency: 'USD',
      transactionId: 'tx_small_1',
      items: [{ product: 'prod_small', quantity: 1 }],
    })

    expect(order.created).toBe(true)
    expect(payload.db.orders[0].amount).toBe(300)
  })

  it('links a newly activated subscription to its existing Order without creating a duplicate Order', async () => {
    const payload = createInMemoryPayload()
    payload.db.subscriptions.push({ id: 'sub_db_1', status: 'active' })

    await settleStripeTransactionAndOrder({
      payload,
      paymentIntentId: 'pi_sub_link_999',
      amountInSmallestUnit: 4900,
      currency: 'usd',
      customerEmail: 'subguest@example.com',
      orderType: 'subscription',
      items: [{ id: 'prod_sub', quantity: 1 }],
    })

    const linkedOrderId = await linkSubscriptionToOrder({
      payload,
      subscriptionId: 'sub_db_1',
      paymentIntentId: 'pi_sub_link_999',
    })

    expect(linkedOrderId).toBe(payload.db.orders[0].id)
    expect(payload.db.orders).toHaveLength(1)
    expect(payload.db.orders[0].subscription).toBe('sub_db_1')
    expect(payload.db.subscriptions[0].order).toBe(payload.db.orders[0].id)
  })

  it('splits a mixed cart (4 regular + 3 subscriptions) into 1 Transaction and 2 idempotent Orders with exact cent reconciliation', async () => {
    const payload = createInMemoryPayload()
    payload.db.products = [
      { id: 'reg_1', title: 'Bottle', isSubscription: false, priceInUSD: 1500 },
      { id: 'reg_2', title: 'Mug', isSubscription: false, priceInUSD: 2000 },
      { id: 'reg_3', title: 'Shirt', isSubscription: false, priceInUSD: 3000 },
      { id: 'reg_4', title: 'Cap', isSubscription: false, priceInUSD: 1000 },
      { id: 'sub_1', title: 'Pro Plan', isSubscription: true, shippable: false, shippingRule: 'digital', priceInUSD: 4900 },
      { id: 'sub_2', title: 'VIP Plan', isSubscription: true, shippable: false, shippingRule: 'digital', priceInUSD: 2900 },
      { id: 'sub_3', title: 'Addon Plan', isSubscription: true, shippable: false, shippingRule: 'digital', priceInUSD: 1900 },
    ]
    payload.db.subscriptions.push({ id: 'sub_db_mix', status: 'active' })

    const mixedParams = {
      payload,
      paymentIntentId: 'pi_mixed_cart_7_items',
      // Regular subtotal = 7500 + 500 delivery = 8000 ($80.00); Sub subtotal = 9700 ($97.00); Total = 17700 ($177.00)
      amountInSmallestUnit: 17700,
      currency: 'usd',
      customerEmail: 'MixedBuyer@Example.com',
      orderType: 'subscription' as const,
      items: [
        { id: 'reg_1', quantity: 1, price: 1500 },
        { id: 'reg_2', quantity: 1, price: 2000 },
        { id: 'reg_3', quantity: 1, price: 3000 },
        { id: 'reg_4', quantity: 1, price: 1000 },
        { id: 'sub_1', quantity: 1, price: 4900 },
        { id: 'sub_2', quantity: 1, price: 2900 },
        { id: 'sub_3', quantity: 1, price: 1900 },
      ],
      metadata: {
        deliveryMethodTitle: 'Standard Shipping',
        deliveryCost: '500',
        taxAmount: '0',
        subscriptionInterval: 'month',
      },
    }

    const [firstCall, secondCall] = await Promise.all([
      settleStripeTransactionAndOrder(mixedParams),
      settleStripeTransactionAndOrder(mixedParams),
    ])
    const thirdCall = await settleStripeTransactionAndOrder(mixedParams)

    // 1 real bank Transaction + exactly 2 split Orders (product + subscription)
    expect(payload.db.transactions).toHaveLength(1)
    expect(payload.db.transactions[0].amount).toBe(177)
    expect(payload.db.orders).toHaveLength(2)

    const regOrder = payload.db.orders.find((o: any) => o.orderType === 'product')!
    const subOrder = payload.db.orders.find((o: any) => o.orderType === 'subscription')!
    expect(regOrder).toBeDefined()
    expect(subOrder).toBeDefined()

    expect(regOrder.amount).toBe(8000)
    expect(regOrder.items).toHaveLength(4)
    expect(regOrder.deliveryMethod?.deliveryCost).toBe(500)

    expect(subOrder.amount).toBe(9700)
    expect(subOrder.items).toHaveLength(3)
    expect(subOrder.deliveryMethod).toBeUndefined()
    expect(firstCall.recurringAmountSmallest).toBe(9700)
    expect(firstCall.orders).toHaveLength(2)
    expect(secondCall.order?.id).toBe(firstCall.order?.id)
    expect(thirdCall.isNewTransaction).toBe(false)

    // Linking the Subscription attaches strictly to the `subscription` Order, leaving `product` Order untouched
    const linkedId = await linkSubscriptionToOrder({
      payload,
      subscriptionId: 'sub_db_mix',
      paymentIntentId: 'pi_mixed_cart_7_items',
    })
    const refreshedSubOrder = payload.db.orders.find((o: any) => o.id === subOrder.id)!
    const refreshedRegOrder = payload.db.orders.find((o: any) => o.id === regOrder.id)!
    expect(linkedId).toBe(subOrder.id)
    expect(refreshedSubOrder.subscription).toBe('sub_db_mix')
    expect(refreshedRegOrder.subscription).toBeUndefined()
  })

  it('gives DB shippingRule="digital" precedence over stale client shippable=true during split settlement', async () => {
    const payload = createInMemoryPayload()
    payload.db.products = [
      { id: 'reg_shirt', title: 'Cotton Shirt', isSubscription: false, shippable: true, shippingRule: 'all', priceInUSD: 2500 },
      { id: 'sub_digital', title: 'Asaas Pro Membership', isSubscription: true, shippable: true, shippingRule: 'digital', priceInUSD: 4900 },
    ]

    await settleStripeTransactionAndOrder({
      payload,
      paymentIntentId: 'pi_stale_digital_flag',
      amountInSmallestUnit: 7900,
      currency: 'USD',
      customerEmail: 'buyer@example.com',
      orderType: 'subscription',
      items: [
        { id: 'reg_shirt', quantity: 1, price: 2500, shippable: true },
        { id: 'sub_digital', quantity: 1, price: 4900, shippable: true },
      ],
      metadata: {
        deliveryMethodTitle: 'Standard Shipping',
        deliveryCost: '500',
        recipientName: 'Buyer Name',
      },
    })

    const regOrder = payload.db.orders.find((o: any) => o.orderType === 'product')!
    const subOrder = payload.db.orders.find((o: any) => o.orderType === 'subscription')!
    expect(regOrder.amount).toBe(3000)
    expect(regOrder.deliveryMethod?.deliveryCost).toBe(500)
    expect(subOrder.amount).toBe(4900)
    expect(subOrder.deliveryMethod).toBeUndefined()
  })

  it('re-checks existing orders before each split leg so an interleaved subscription order never duplicates', async () => {
    const payload = createInMemoryPayload()
    payload.db.products = [
      { id: 'reg_shirt', title: 'Cotton Shirt', isSubscription: false, shippable: true, shippingRule: 'all', priceInUSD: 2500 },
      { id: 'sub_digital', title: 'Asaas Pro Membership', isSubscription: true, shippable: false, shippingRule: 'digital', priceInUSD: 4900 },
    ]

    // Simulate another worker creating the subscription order right while the product
    // order's afterChange hook (emails/inventory) is in progress.
    const originalCreate = payload.create
    let injectedInterleavedSub = false
    payload.create = vi.fn(async (args: any) => {
      const created = await originalCreate(args)
      if (args.collection === 'orders' && args.data?.orderType === 'product' && !injectedInterleavedSub) {
        injectedInterleavedSub = true
        payload.db.orders.push({
          id: 'order_interleaved_sub',
          orderType: 'subscription',
          status: 'completed',
          amount: 4900,
          currency: 'USD',
          transactions: args.data.transactions,
          items: [{ product: 'sub_digital', quantity: 1 }],
        })
      }
      return created
    })

    const res = await settleStripeTransactionAndOrder({
      payload,
      paymentIntentId: 'pi_interleaved_split_safe',
      amountInSmallestUnit: 7900,
      currency: 'USD',
      customerEmail: 'buyer@example.com',
      orderType: 'subscription',
      items: [
        { id: 'reg_shirt', quantity: 1, price: 2500, shippable: true },
        { id: 'sub_digital', quantity: 1, price: 4900, shippable: false },
      ],
      metadata: {
        deliveryMethodTitle: 'Standard Shipping',
        deliveryCost: '500',
        recipientName: 'Buyer Name',
      },
    })

    expect(payload.db.transactions).toHaveLength(1)
    expect(payload.db.orders).toHaveLength(2)
    expect(res.subscriptionOrder?.id).toBe('order_interleaved_sub')
    expect(res.subscriptionOrder?.created).toBe(false)
  })

  it('ignores UUID hold tokens passed as reservationId while preserving genuine reservation IDs', async () => {
    const payload = createInMemoryPayload()

    await createOrderRecord({
      payload,
      amount: 12000,
      amountUnit: 'smallest',
      currency: 'USD',
      transactionId: 'tx_hold_uuid',
      orderType: 'booking',
      reservationId: 'ddf86183-c49d-4a18-b355-d1931c042d18',
      serviceId: '6aed9148f976c6b69ceaf356',
      items: [{ collection: 'services', id: '6aed9148f976c6b69ceaf356', quantity: 1 }],
    })

    await createOrderRecord({
      payload,
      amount: 12000,
      amountUnit: 'smallest',
      currency: 'USD',
      transactionId: 'tx_real_res',
      orderType: 'booking',
      reservationId: '6b06d4002fd7d9a204498601',
      serviceId: '6aed9148f976c6b69ceaf356',
      items: [{ collection: 'services', id: '6aed9148f976c6b69ceaf356', quantity: 1 }],
    })

    expect(payload.db.orders[0]).not.toHaveProperty('reservation')
    expect(payload.db.orders[0].service).toBe('6aed9148f976c6b69ceaf356')
    expect(payload.db.orders[1].reservation).toBe('6b06d4002fd7d9a204498601')
  })
})
