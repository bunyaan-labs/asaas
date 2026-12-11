import type { Payload } from 'payload'
import { registerMetricCollector } from '@bunyaan/payload-multisites'
import { getLiveVisitorsStats } from '../analytics/admin/live-visitors/service'
import { fromSmallestUnit } from '../core/utils/currency'

function hasCol(payload: Payload, slug: string): boolean {
  return ((payload.config?.collections ?? []) as Array<{ slug: string }>).some(
    (c) => c.slug === slug,
  )
}

async function safeCount(
  payload: Payload,
  collection: string,
  where?: Record<string, any>,
): Promise<number> {
  if (!hasCol(payload, collection)) return 0
  try {
    const res = await payload.count({
      collection: collection as any,
      ...(where ? { where } : {}),
      overrideAccess: true,
    })
    return res?.totalDocs ?? 0
  } catch {
    return 0
  }
}

async function aggregateOrdersWindow(
  payload: Payload,
  sinceIso: string,
): Promise<{ count: number; revenue: Record<string, number> }> {
  if (!hasCol(payload, 'orders')) return { count: 0, revenue: {} }
  try {
    const res = await payload.find({
      collection: 'orders' as any,
      where: { createdAt: { greater_than_equal: sinceIso } },
      limit: 500,
      depth: 0,
      overrideAccess: true,
    })
    const docs = (res?.docs ?? []) as Array<Record<string, any>>
    const revenue: Record<string, number> = {}
    for (const o of docs) {
      const currency = String(o.currency || 'USD').toUpperCase()
      const amt =
        typeof o.amount === 'number' && Number.isFinite(o.amount)
          ? fromSmallestUnit(o.amount, currency)
          : typeof o.total === 'number' && Number.isFinite(o.total)
            ? o.total
            : 0
      if (Number.isFinite(amt)) {
        revenue[currency] = Math.round(((revenue[currency] ?? 0) + amt) * 100) / 100
      }
    }
    return {
      count: res?.totalDocs ?? docs.length,
      revenue,
    }
  } catch {
    return { count: 0, revenue: {} }
  }
}

export async function collectAsaasEcosystemMetrics(
  payload: Payload,
): Promise<Record<string, unknown>> {
  const now = Date.now()
  const ago24h = new Date(now - 86_400_000).toISOString()
  const ago7d = new Date(now - 7 * 86_400_000).toISOString()
  const ago30d = new Date(now - 30 * 86_400_000).toISOString()
  const todayStart = new Date()
  todayStart.setUTCHours(0, 0, 0, 0)
  const todayEnd = new Date(todayStart.getTime() + 86_400_000)
  const next7dEnd = new Date(todayStart.getTime() + 7 * 86_400_000)

  const [
    orders24hRes,
    orders7dRes,
    orders30dRes,
    pendingOrders,
    openRefunds,
    outOfStockProducts,
    lowStockProducts,
    failedTransactions24h,
    bookingsToday,
    bookingsNext7d,
    pendingBookings,
    cancellations7d,
    pagesPublished,
    pagesDraft,
    postsPublished,
    postsDraft,
    unreadContacts,
    pendingReviews,
    subscribersTotal,
    unseenAlerts,
    recentDeletions24h,
    failedRealtimeDeliveries24h,
    liveVisitors,
  ] = await Promise.all([
    aggregateOrdersWindow(payload, ago24h),
    aggregateOrdersWindow(payload, ago7d),
    aggregateOrdersWindow(payload, ago30d),
    safeCount(payload, 'orders', { status: { equals: 'processing' } }),
    safeCount(payload, 'refunds', { createdAt: { greater_than_equal: ago24h } }),
    // Important: -1 means unlimited stock in Asaas, never count -1 as out-of-stock
    safeCount(payload, 'products', { inventory: { equals: 0 } }),
    safeCount(payload, 'products', {
      and: [{ inventory: { greater_than: 0 } }, { inventory: { less_than_equal: 5 } }],
    }),
    safeCount(payload, 'transactions', {
      and: [{ status: { equals: 'failed' } }, { createdAt: { greater_than_equal: ago24h } }],
    }),
    safeCount(payload, 'reservations', {
      and: [
        { startTime: { greater_than_equal: todayStart.toISOString() } },
        { startTime: { less_than: todayEnd.toISOString() } },
      ],
    }),
    safeCount(payload, 'reservations', {
      and: [
        { startTime: { greater_than_equal: todayStart.toISOString() } },
        { startTime: { less_than: next7dEnd.toISOString() } },
      ],
    }),
    safeCount(payload, 'reservations', { status: { equals: 'pending' } }),
    safeCount(payload, 'reservations', {
      and: [{ status: { equals: 'cancelled' } }, { updatedAt: { greater_than_equal: ago7d } }],
    }),
    safeCount(payload, 'pages', { _status: { equals: 'published' } }),
    safeCount(payload, 'pages', { _status: { equals: 'draft' } }),
    safeCount(payload, 'posts', { _status: { equals: 'published' } }),
    safeCount(payload, 'posts', { _status: { equals: 'draft' } }),
    safeCount(payload, 'contacts', { replySent: { not_equals: true } }),
    safeCount(payload, 'social-reviews', { status: { equals: 'pending' } }),
    safeCount(payload, 'subscribers'),
    safeCount(payload, 'alerts', { seen: { not_equals: true } }),
    safeCount(payload, 'deletion-logs', { deletedAt: { greater_than_equal: ago24h } }),
    safeCount(payload, 'realtime-logs', {
      and: [{ event: { contains: 'failed' } }, { createdAt: { greater_than_equal: ago24h } }],
    }),
    getLiveVisitorsStats(payload).catch(() => ({ totalActive: 0 })),
  ])

  return {
    ecommerce: {
      orders24h: orders24hRes.count,
      orders7d: orders7dRes.count,
      orders30d: orders30dRes.count,
      revenue24h: orders24hRes.revenue,
      revenue7d: orders7dRes.revenue,
      revenue30d: orders30dRes.revenue,
      pendingOrders,
      openRefunds,
      outOfStockProducts,
      lowStockProducts,
      failedTransactions24h,
    },
    reservations: {
      bookingsToday,
      bookingsNext7d,
      pendingBookings,
      cancellations7d,
    },
    content: {
      pagesPublished,
      pagesDraft,
      postsPublished,
      postsDraft,
      unreadContacts,
      pendingReviews,
      subscribersTotal,
    },
    analytics: {
      unseenAlerts,
      activeVisitors: liveVisitors?.totalActive ?? 0,
      recentDeletions24h,
      failedRealtimeDeliveries24h,
    },
  }
}

let _collectorRegistered = false

export function registerAsaasMetricCollectors(): void {
  if (_collectorRegistered) return
  _collectorRegistered = true
  registerMetricCollector({
    id: 'asaas-ecosystem',
    collect: ({ payload }) => collectAsaasEcosystemMetrics(payload),
  })
}
