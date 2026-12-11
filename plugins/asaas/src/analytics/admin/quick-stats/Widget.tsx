import React from 'react'
import type { Payload } from 'payload'
import { cookies, headers } from 'next/headers'
import { i18n } from '../../i18n'
import {
  getRegisteredQuickStats,
  resolveLocalizedLabel,
  type QuickStatItem,
  type DashboardWidgetCustomizations,
} from '../../../admin/widgets/widgetRegistry'

type StatCard = {
  id?: string
  collection?: string
  label: string
  value: number | string
  icon: string
  href: string
  color: string
  order?: number
  details?: { label: string; value: number | string }[]
}

type QuickStatsWidgetProps = {
  payload?: Payload
}

export const QuickStatsWidget: React.FC<QuickStatsWidgetProps> = async (props) => {
  let payload = props?.payload
  if (!payload) {
    try {
      const { getPayload } = await import('payload')
      // @ts-ignore
      const config = await import('@payload-config').then((m) => m.default || m)
      payload = await getPayload({ config })
    } catch {
      // payload not available
    }
  }

  if (!payload) return null

  // Get current user for permission check if available
  let user: any = null
  try {
    const authResult = await payload.auth({ headers: await headers() })
    user = authResult?.user
  } catch {
    // ignore auth error
  }

  const customDashboardOptions: DashboardWidgetCustomizations =
    (payload.config.custom as any)?.dashboardOptions || {}

  // Get Locale from Payload's cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('payload-lng')?.value || 'en'
  const t = (i18n[locale as keyof typeof i18n]?.adminDashboard || i18n.en.adminDashboard) as Record<
    string,
    string
  >

  // Fetch counts in parallel
  const [
    usersTotal,
    usersApproved,
    usersPending,
    usersRejected,
    pagesTotal,
    pagesPublished,
    pagesDraft,
    contactsTotal,
    contactsReplied,
    contactsNotReplied,
    postsTotal,
    postsPublished,
    postsDraft,
    productsTotal,
    productsInStock,
    productsOutOfStock,
    subscribersTotal,
    transactionsTotal,
    transactionsCompleted,
    transactionsPending,
    reservationsTotal,
    reservationsConfirmed,
    reservationsPending,
    reservationsCancelled,
  ] = await Promise.all([
    payload.count({ collection: 'users' }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'users', where: { approveStatus: { equals: 'approved' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({
        collection: 'users',
        where: {
          or: [
            { approveStatus: { equals: 'pending' } },
            { approveStatus: { exists: false } },
            { approveStatus: { equals: null } },
          ],
        },
      })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'users', where: { approveStatus: { equals: 'rejected' } } })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'pages' }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'pages', where: { _status: { equals: 'published' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'pages', where: { _status: { equals: 'draft' } } })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'contacts' }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'contacts', where: { replySent: { equals: true } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'contacts', where: { replySent: { not_equals: true } } })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'posts' }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'posts', where: { _status: { equals: 'published' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'posts', where: { _status: { equals: 'draft' } } })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'products' as any }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'products' as any, where: { inventory: { greater_than: 0 } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({
        collection: 'products' as any,
        where: {
          or: [{ inventory: { equals: 0 } }, { inventory: { less_than_equal: 0 } }],
        },
      })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'subscribers' }).catch(() => ({ totalDocs: 0 })),
    payload.count({ collection: 'transactions' }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'transactions', where: { status: { equals: 'completed' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'transactions', where: { status: { equals: 'pending' } } })
      .catch(() => ({ totalDocs: 0 })),

    payload.count({ collection: 'reservations' as any }).catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'reservations' as any, where: { status: { equals: 'confirmed' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'reservations' as any, where: { status: { equals: 'pending' } } })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({ collection: 'reservations' as any, where: { status: { equals: 'cancelled' } } })
      .catch(() => ({ totalDocs: 0 })),
  ])

  const defaultStats: StatCard[] = [
    {
      id: 'users',
      collection: 'users',
      label: t.users,
      value: usersTotal.totalDocs,
      icon: '👥',
      href: '/admin/collections/users',
      color: 'indigo',
      order: 10,
      details: [
        { label: t.approved, value: usersApproved.totalDocs },
        { label: t.pending, value: usersPending.totalDocs },
        { label: t.rejected, value: usersRejected.totalDocs },
      ],
    },
    {
      id: 'pages',
      collection: 'pages',
      label: t.pages,
      value: pagesTotal.totalDocs,
      icon: '📄',
      href: '/admin/collections/pages',
      color: 'blue',
      order: 20,
      details: [
        { label: t.published, value: pagesPublished.totalDocs },
        { label: t.draft, value: pagesDraft.totalDocs },
      ],
    },
    {
      id: 'posts',
      collection: 'posts',
      label: t.posts,
      value: postsTotal.totalDocs,
      icon: '✍️',
      href: '/admin/collections/posts',
      color: 'purple',
      order: 30,
      details: [
        { label: t.published, value: postsPublished.totalDocs },
        { label: t.draft, value: postsDraft.totalDocs },
      ],
    },
    {
      id: 'products',
      collection: 'products',
      label: t.products || (locale === 'ar' ? 'المنتجات' : 'Products'),
      value: productsTotal.totalDocs,
      icon: '🛍️',
      href: '/admin/collections/products',
      color: 'rose',
      order: 40,
      details: [
        {
          label: t.inStock || (locale === 'ar' ? 'متوفر' : 'In Stock'),
          value: productsInStock.totalDocs,
        },
        {
          label: t.outOfStock || (locale === 'ar' ? 'نفذ' : 'Out of Stock'),
          value: productsOutOfStock.totalDocs,
        },
      ],
    },
    {
      id: 'contacts',
      collection: 'contacts',
      label: t.contacts,
      value: contactsTotal.totalDocs,
      icon: '📬',
      href: '/admin/collections/contacts',
      color: 'green',
      order: 50,
      details: [
        { label: t.replied, value: contactsReplied.totalDocs },
        { label: t.notReplied, value: contactsNotReplied.totalDocs },
      ],
    },
    {
      id: 'subscribers',
      collection: 'subscribers',
      label: t.subscribers || (locale === 'ar' ? 'المشتركين' : 'Subscribers'),
      value: subscribersTotal.totalDocs,
      icon: '🔔',
      href: '/admin/collections/subscribers',
      color: 'amber',
      order: 60,
    },
    {
      id: 'transactions',
      collection: 'transactions',
      label: t.transactions || (locale === 'ar' ? 'المعاملات' : 'Transactions'),
      value: transactionsTotal.totalDocs,
      icon: '💰',
      href: '/admin/collections/transactions',
      color: 'emerald',
      order: 70,
      details: [
        { label: t.completed, value: transactionsCompleted.totalDocs },
        { label: t.pending, value: transactionsPending.totalDocs },
      ],
    },
    {
      id: 'reservations',
      collection: 'reservations',
      label: t.bookings || (locale === 'ar' ? 'الحجوزات' : 'Bookings'),
      value: reservationsTotal.totalDocs,
      icon: '📅',
      href: '/admin/collections/reservations',
      color: 'blue',
      order: 80,
      details: [
        {
          label: t.confirmed || (locale === 'ar' ? 'مؤكدة' : 'Confirmed'),
          value: reservationsConfirmed.totalDocs,
        },
        {
          label: t.pending || (locale === 'ar' ? 'قيد الانتظار' : 'Pending'),
          value: reservationsPending.totalDocs,
        },
        {
          label: t.cancelled || (locale === 'ar' ? 'ملغية' : 'Cancelled'),
          value: reservationsCancelled.totalDocs,
        },
      ],
    },
  ]

  // Combine custom registered stats and config options
  const registeredStats = getRegisteredQuickStats()
  const configStats: QuickStatItem[] =
    customDashboardOptions.quickStats || customDashboardOptions.quickSummary || []

  const seenIds = new Set<string>()
  const combinedCustomStats: QuickStatItem[] = []
  for (const item of [...registeredStats, ...configStats]) {
    const identifier = item.id || (item.collection ? `stat-${item.collection}` : undefined)
    if (identifier && seenIds.has(identifier)) continue
    if (identifier) seenIds.add(identifier)
    combinedCustomStats.push(item)
  }

  // Resolve custom stat counts and details in parallel
  const customCards: StatCard[] = (
    await Promise.all(
      combinedCustomStats.map(async (stat) => {
        if (typeof stat.permission === 'function') {
          try {
            if (!stat.permission(user)) return null
          } catch {
            return null
          }
        }

        let mainValue: number | string = 0
        if (typeof stat.value === 'function') {
          try {
            mainValue = await stat.value(payload)
          } catch {
            mainValue = 0
          }
        } else if (stat.value !== undefined) {
          mainValue = stat.value
        } else if (stat.collection) {
          try {
            const res = await payload.count({
              collection: stat.collection as any,
              where: stat.where,
            })
            mainValue = res.totalDocs
          } catch {
            mainValue = 0
          }
        }

        let details: { label: string; value: number | string }[] | undefined = undefined
        if (stat.details && Array.isArray(stat.details)) {
          details = await Promise.all(
            stat.details.map(async (detail) => {
              let detailValue: number | string = 0
              if (typeof detail.count === 'function') {
                try {
                  detailValue = await detail.count(payload)
                } catch {
                  detailValue = 0
                }
              } else if (detail.value !== undefined) {
                detailValue = detail.value
              } else if (stat.collection && detail.where) {
                try {
                  const res = await payload.count({
                    collection: stat.collection as any,
                    where: detail.where,
                  })
                  detailValue = res.totalDocs
                } catch {
                  detailValue = 0
                }
              }

              return {
                label: resolveLocalizedLabel(detail.label, locale),
                value: detailValue,
              }
            }),
          )
        }

        const card: StatCard = {
          id: stat.id,
          collection: stat.collection,
          label: resolveLocalizedLabel(stat.label, locale),
          value: mainValue,
          icon: stat.icon || '📊',
          href: stat.href || (stat.collection ? `/admin/collections/${stat.collection}` : '#'),
          color: stat.color || 'indigo',
          order: stat.order ?? 100,
          details,
        }
        return card
      }),
    )
  ).filter(Boolean) as StatCard[]

  let allStats: StatCard[] = [...defaultStats, ...customCards]

  // Filter if filterQuickStats / filterQuickSummary function provided
  const filterFn =
    customDashboardOptions.filterQuickStats || customDashboardOptions.filterQuickSummary
  if (typeof filterFn === 'function') {
    allStats = allStats.filter((stat) => {
      try {
        return filterFn(stat as any)
      } catch {
        return true
      }
    })
  }

  // Sort by order
  allStats.sort((a, b) => (a.order ?? 100) - (b.order ?? 100))

  return (
    <div className="asaas-dashboard" style={{ padding: '0 0 1rem' }}>
      <div className="asaas-dashboard__stats" style={{ marginBottom: 0 }}>
        {allStats.map((stat, idx) => {
          const displayLabel =
            stat.label ||
            (stat.collection
              ? resolveLocalizedLabel(
                  (payload.collections as any)?.[stat.collection]?.config?.labels?.plural,
                  locale,
                ) ||
                stat.collection.charAt(0).toUpperCase() + stat.collection.slice(1)
              : '')

          return (
            <a
              key={stat.id || `${stat.label || stat.collection}-${idx}`}
              href={stat.href}
              className={`asaas-stat-card asaas-stat-card--${stat.color}`}
            >
              <div className="asaas-stat-card__top">
                <span className="asaas-stat-card__icon">{stat.icon}</span>
                <div className="asaas-stat-card__body">
                  <span className="asaas-stat-card__value">{stat.value}</span>
                  <span className="asaas-stat-card__label">{displayLabel}</span>
                </div>
                <span className="asaas-stat-card__arrow">→</span>
              </div>
              {stat.details && stat.details.length > 0 && (
                <div className="asaas-stat-card__details">
                  {stat.details.map((detail, dIdx) => (
                    <span key={dIdx} className="asaas-stat-card__detail-item">
                      <strong>{detail.value}</strong> {detail.label}
                    </span>
                  ))}
                </div>
              )}
            </a>
          )
        })}
      </div>
    </div>
  )
}

