import type { FleetSummaryTotals, MetricsDelta } from '../../types'

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {}
}

function toNum(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : 0
}

/**
 * Atomically patches a spoke site's cached `latestSummary` JSON with incoming
 * event deltas so live Hub KPIs tick instantaneously between 5-min full syncs.
 */
export function applyMetricsDeltaToSummary(
  existingSummary: unknown,
  delta: MetricsDelta | undefined | null,
): Record<string, unknown> {
  const base = asRecord(existingSummary)
  if (!delta) return base

  const metrics = { ...asRecord(base.metrics) }
  const ecommerce = { ...asRecord(metrics.ecommerce) }
  const reservations = { ...asRecord(metrics.reservations) }
  const content = { ...asRecord(metrics.content) }
  const analytics = { ...asRecord(metrics.analytics) }

  if (typeof delta.orders24h === 'number') {
    ecommerce.orders24h = Math.max(0, toNum(ecommerce.orders24h) + delta.orders24h)
    metrics.orders24h = ecommerce.orders24h
  }
  if (typeof delta.pendingOrders === 'number') {
    ecommerce.pendingOrders = Math.max(0, toNum(ecommerce.pendingOrders) + delta.pendingOrders)
  }
  if (typeof delta.openRefunds === 'number') {
    ecommerce.openRefunds = Math.max(0, toNum(ecommerce.openRefunds) + delta.openRefunds)
  }
  if (typeof delta.failedTransactions24h === 'number') {
    ecommerce.failedTransactions24h = Math.max(
      0,
      toNum(ecommerce.failedTransactions24h) + delta.failedTransactions24h,
    )
  }
  if (delta.revenue24h && typeof delta.revenue24h === 'object') {
    const rev = { ...asRecord(ecommerce.revenue24h) } as Record<string, number>
    for (const [currency, amount] of Object.entries(delta.revenue24h)) {
      if (typeof amount === 'number' && Number.isFinite(amount)) {
        rev[currency] = Math.round(((rev[currency] ?? 0) + amount) * 100) / 100
      }
    }
    ecommerce.revenue24h = rev
  }

  if (typeof delta.bookingsToday === 'number') {
    reservations.bookingsToday = Math.max(0, toNum(reservations.bookingsToday) + delta.bookingsToday)
  }
  if (typeof delta.pendingBookings === 'number') {
    reservations.pendingBookings = Math.max(
      0,
      toNum(reservations.pendingBookings) + delta.pendingBookings,
    )
  }
  if (typeof delta.unreadContacts === 'number') {
    content.unreadContacts = Math.max(0, toNum(content.unreadContacts) + delta.unreadContacts)
  }
  if (typeof delta.pendingReviews === 'number') {
    content.pendingReviews = Math.max(0, toNum(content.pendingReviews) + delta.pendingReviews)
  }
  if (typeof delta.usersTotal === 'number') {
    metrics.usersTotal = Math.max(0, toNum(metrics.usersTotal) + delta.usersTotal)
  }
  if (typeof delta.unseenAlerts === 'number') {
    analytics.unseenAlerts = Math.max(0, toNum(analytics.unseenAlerts) + delta.unseenAlerts)
  }
  if (typeof delta.activeVisitors === 'number') {
    analytics.activeVisitors = Math.max(0, delta.activeVisitors)
    metrics.activeVisitors = analytics.activeVisitors
  }

  if (delta.custom && typeof delta.custom === 'object') {
    const custom = { ...asRecord(metrics.custom) } as Record<string, number>
    for (const [k, v] of Object.entries(delta.custom)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        custom[k] = (custom[k] ?? 0) + v
      }
    }
    metrics.custom = custom
  }

  metrics.ecommerce = ecommerce
  metrics.reservations = reservations
  metrics.content = content
  metrics.analytics = analytics

  return {
    ...base,
    metrics,
    deltaUpdatedAt: new Date().toISOString(),
  }
}

export function mergeMetricDeltas(a: MetricsDelta, b: MetricsDelta): MetricsDelta {
  const merged: MetricsDelta = { ...a }

  const numericKeys: Array<
    Exclude<keyof MetricsDelta, 'revenue24h' | 'custom' | 'activeVisitors'>
  > = [
    'orders24h',
    'pendingOrders',
    'openRefunds',
    'failedTransactions24h',
    'bookingsToday',
    'pendingBookings',
    'unreadContacts',
    'pendingReviews',
    'usersTotal',
    'unseenAlerts',
  ]

  for (const key of numericKeys) {
    const av = a[key]
    const bv = b[key]
    if (typeof av === 'number' || typeof bv === 'number') {
      merged[key] = (av ?? 0) + (bv ?? 0)
    }
  }

  if (typeof b.activeVisitors === 'number') {
    merged.activeVisitors = b.activeVisitors
  }

  if (a.revenue24h || b.revenue24h) {
    const rev: Record<string, number> = { ...(a.revenue24h ?? {}) }
    for (const [currency, amt] of Object.entries(b.revenue24h ?? {})) {
      rev[currency] = Math.round(((rev[currency] ?? 0) + amt) * 100) / 100
    }
    merged.revenue24h = rev
  }

  if (a.custom || b.custom) {
    const custom: Record<string, number> = { ...(a.custom ?? {}) }
    for (const [k, v] of Object.entries(b.custom ?? {})) {
      custom[k] = (custom[k] ?? 0) + v
    }
    merged.custom = custom
  }

  return merged
}

export function computeFleetTotals(
  sites: Array<Record<string, unknown>>,
  sslWarningDays = 14,
): FleetSummaryTotals {
  const totals: FleetSummaryTotals = {
    totalSites: sites.length,
    online: 0,
    degraded: 0,
    offline: 0,
    maintenance: 0,
    paused: 0,
    pending: 0,
    openIncidents: 0,
    criticalIncidents: 0,
    outdatedSites: 0,
    expiringSslSites: 0,
    orders24h: 0,
    pendingOrders: 0,
    openRefunds: 0,
    bookingsToday: 0,
    failedTransactions24h: 0,
    pendingReviews: 0,
    revenue24h: {},
    activeVisitors: 0,
    unreadContacts: 0,
    pendingBookings: 0,
  }

  for (const site of sites) {
    const status = String(site.status ?? 'pending')
    if (status === 'online') totals.online += 1
    else if (status === 'degraded') totals.degraded += 1
    else if (status === 'offline') totals.offline += 1
    else if (status === 'maintenance') totals.maintenance += 1
    else if (status === 'paused') totals.paused += 1
    else totals.pending += 1

    totals.openIncidents += toNum(site.openIncidents)

    const verStatus = String(site.versionStatus ?? 'unknown')
    if (verStatus === 'outdated' || verStatus === 'advisory') {
      totals.outdatedSites += 1
    }

    if (typeof site.sslDaysRemaining === 'number' && site.sslDaysRemaining <= sslWarningDays) {
      totals.expiringSslSites += 1
    }

    const summary = asRecord(site.latestSummary)
    const metrics = asRecord(summary.metrics)
    const ecommerce = asRecord(metrics.ecommerce)
    const reservations = asRecord(metrics.reservations)
    const content = asRecord(metrics.content)
    const analytics = asRecord(metrics.analytics)

    totals.orders24h += toNum(ecommerce.orders24h ?? metrics.orders24h)
    totals.pendingOrders = (totals.pendingOrders ?? 0) + toNum(ecommerce.pendingOrders)
    totals.openRefunds = (totals.openRefunds ?? 0) + toNum(ecommerce.openRefunds)
    totals.failedTransactions24h =
      (totals.failedTransactions24h ?? 0) + toNum(ecommerce.failedTransactions24h)
    totals.bookingsToday = (totals.bookingsToday ?? 0) + toNum(reservations.bookingsToday)
    totals.pendingBookings += toNum(reservations.pendingBookings)
    totals.unreadContacts += toNum(content.unreadContacts)
    totals.pendingReviews = (totals.pendingReviews ?? 0) + toNum(content.pendingReviews)
    totals.activeVisitors += toNum(analytics.activeVisitors ?? metrics.activeVisitors)

    const revMap = asRecord(ecommerce.revenue24h)
    for (const [currency, amount] of Object.entries(revMap)) {
      if (typeof amount === 'number' && Number.isFinite(amount)) {
        totals.revenue24h[currency] =
          Math.round(((totals.revenue24h[currency] ?? 0) + amount) * 100) / 100
      }
    }
  }

  return totals
}
