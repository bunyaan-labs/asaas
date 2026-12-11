import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { cookies } from 'next/headers'
import { i18n } from '@/essentials/i18n'
import { getActiveRates } from '../../../payments/currency/fxSync.service'
import { calculateRevenueStats } from './calculateRevenueStats'
import { RevenueClientWidget } from './RevenueClientWidget'

function extractRelId(val: unknown): string {
  if (val == null) return ''
  if (typeof val === 'object') {
    const id = (val as Record<string, unknown>).id ?? (val as Record<string, unknown>)._id
    return id != null ? String(id) : ''
  }
  return String(val)
}

async function batchFetchByIds(
  payload: any,
  collection: string,
  ids: Set<string>,
): Promise<Map<string, any>> {
  const map = new Map<string, any>()
  if (ids.size === 0) return map
  const idList = Array.from(ids)
  const res = await payload
    .find({
      collection: collection as any,
      where: { id: { in: idList } },
      limit: idList.length,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] }))

  for (const doc of res?.docs ?? []) {
    if (doc?.id != null) {
      map.set(String(doc.id), doc)
    }
  }
  return map
}

export const RevenueStatsWidget: React.FC = async () => {
  const payload = await getPayload({ config })

  const cookieStore = await cookies()
  const locale = cookieStore.get('payload-lng')?.value || 'en'
  const t = (i18n[locale as keyof typeof i18n]?.adminDashboard || i18n.en.adminDashboard) as any

  const [
    fxState,
    { docs: transactions },
    { docs: subscriptions },
    { docs: reservations },
    { docs: orders },
  ] = await Promise.all([
    getActiveRates(payload),
    payload
      .find({
        collection: 'transactions',
        where: {
          status: { in: ['completed', 'pending'] },
        },
        limit: 10000,
        depth: 0,
        select: {
          amount: true,
          status: true,
          type: true,
          processedAt: true,
          createdAt: true,
          currency: true,
          reference: true,
          stripePaymentIntentId: true,
          paypalOrderId: true,
          molliePaymentId: true,
          metadata: true,
        },
      })
      .catch(() => ({ docs: [] })),
    payload
      .find({
        collection: 'subscriptions',
        limit: 10000,
        depth: 0,
        select: {
          status: true,
          createdAt: true,
          canceledAt: true,
          updatedAt: true,
        },
      })
      .catch(() => ({ docs: [] })),
    payload
      .find({
        collection: 'reservations' as any,
        where: {
          status: { not_equals: 'cancelled' },
        },
        limit: 10000,
        depth: 0,
        select: {
          service: true,
          amountPaid: true,
          remainingBalance: true,
          paymentStatus: true,
          status: true,
          createdAt: true,
          startTime: true,
          transactionReference: true,
        },
      })
      .catch(() => ({ docs: [] })),
    payload
      .find({
        collection: 'orders' as any,
        limit: 10000,
        depth: 0,
        select: {
          orderType: true,
          items: true,
          transactions: true,
          service: true,
          reservation: true,
          amount: true,
          currency: true,
        },
      })
      .catch(() => ({ docs: [] })),
  ])

  const defaultCurrency = fxState.base

  // In manual mode ("Fixed Price Per Currency"), batch-load referenced catalog docs
  // so foreign-currency orders resolve their items' store-default-currency prices in O(1) queries.
  let productsById = new Map<string, any>()
  let variantsById = new Map<string, any>()
  let servicesById = new Map<string, any>()
  const customDocsByKey = new Map<string, any>()

  const hasForeignTx =
    transactions.some((tx: any) => {
      const code = typeof tx?.currency === 'string' ? tx.currency.trim().toUpperCase() : ''
      return Boolean(code) && code !== defaultCurrency
    }) ||
    orders.some((ord: any) => {
      const code = typeof ord?.currency === 'string' ? ord.currency.trim().toUpperCase() : ''
      return Boolean(code) && code !== defaultCurrency
    })

  if (fxState.mode === 'manual' && hasForeignTx) {
    const productIds = new Set<string>()
    const variantIds = new Set<string>()
    const serviceIds = new Set<string>()
    const customIdsByCollection = new Map<string, Set<string>>()

    for (const order of orders as any[]) {
      for (const item of Array.isArray(order?.items) ? order.items : []) {
        const prodId = extractRelId(item?.product)
        const varId = extractRelId(item?.variant)
        if (prodId) productIds.add(prodId)
        if (varId) variantIds.add(varId)
        if (!prodId && !varId && typeof item?.collection === 'string') {
          const docId = extractRelId(item?.docId ?? item?.id)
          if (docId) {
            const set = customIdsByCollection.get(item.collection) ?? new Set<string>()
            set.add(docId)
            customIdsByCollection.set(item.collection, set)
          }
        }
      }
      const orderSvcId = extractRelId(order?.service)
      if (orderSvcId) serviceIds.add(orderSvcId)
    }

    for (const tx of transactions as any[]) {
      if (tx?.metadata?.serviceId) serviceIds.add(String(tx.metadata.serviceId))
    }
    for (const res of reservations as any[]) {
      const resSvcId = extractRelId(res?.service)
      if (resSvcId) serviceIds.add(resSvcId)
    }

    const [prodMap, varMap, svcMap, ...customMaps] = await Promise.all([
      batchFetchByIds(payload, 'products', productIds),
      batchFetchByIds(payload, 'variants', variantIds),
      batchFetchByIds(payload, 'services', serviceIds),
      ...Array.from(customIdsByCollection.entries()).map(async ([slug, ids]) => ({
        slug,
        map: await batchFetchByIds(payload, slug, ids),
      })),
    ])

    productsById = prodMap
    variantsById = varMap
    servicesById = svcMap
    for (const entry of customMaps) {
      for (const [id, doc] of entry.map.entries()) {
        customDocsByKey.set(`${entry.slug}:${id}`, doc)
      }
    }
  }

  const revenue = calculateRevenueStats({
    transactions,
    subscriptions,
    reservations,
    orders,
    productsById,
    variantsById,
    servicesById,
    customDocsByKey,
    defaultCurrency,
    conversionMode: fxState.mode,
    rates: fxState.rates,
  })

  return (
    <RevenueClientWidget
      totalCompleted={revenue.totalCompleted}
      totalPending={revenue.totalPending}
      totalRefunded={revenue.totalRefunded}
      totalSales={revenue.totalSales}
      totalActiveSubscriptions={revenue.totalActiveSubscriptions}
      totalBookingsRevenue={revenue.totalBookingsRevenue}
      totalBookingsSales={revenue.totalBookingsSales}
      unconvertedCount={revenue.unconvertedCount}
      unconvertedCurrencies={revenue.unconvertedCurrencies}
      stats={revenue.stats}
      dailyData={revenue.dailyData}
      weeklyData={revenue.weeklyData}
      monthlyData={revenue.monthlyData}
      dict={t}
      locale={locale}
      defaultCurrency={defaultCurrency}
    />
  )
}
