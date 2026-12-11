import React from 'react'
import { cookies, headers } from 'next/headers'
import { i18n } from '@/essentials/i18n'
import { AlertsWidget } from '@bunyaan/payload-realtime/admin/AlertsWidget'
import {
  getRegisteredQuickActions,
  resolveLocalizedLabel,
  type QuickActionItem,
} from '../../../admin/widgets/widgetRegistry'

export const QuickActionsWidget: React.FC = async () => {
  const cookieStore = await cookies()
  const locale = cookieStore.get('payload-lng')?.value || 'en'
  const t = (i18n[locale as keyof typeof i18n]?.adminDashboard || i18n.en.adminDashboard) as Record<
    string,
    string
  >

  let user: any = null
  let customDashboardOptions: any = {}

  try {
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    const payload = await getPayload({ config })
    customDashboardOptions = (payload.config.custom as any)?.dashboardOptions || {}
    try {
      const authResult = await payload.auth({ headers: await headers() })
      user = authResult?.user
    } catch {
      // ignore auth error
    }
  } catch {
    // ignore
  }

  const defaultActions: QuickActionItem[] = [
    { label: t.newPage, href: '/admin/collections/pages/create', icon: '＋', order: 10 },
    {
      label: t.newProduct || (locale === 'ar' ? 'إضافة منتج' : 'Add Product'),
      href: '/admin/collections/products/create',
      icon: '＋',
      order: 20,
    },
    { label: t.newPost, href: '/admin/collections/posts/create', icon: '＋', order: 30 },
    { label: t.editHeader, href: '/admin/globals/header', icon: '⚙️', order: 40 },
    { label: t.editFooter, href: '/admin/globals/footer', icon: '⚙️', order: 50 },
    { label: t.themeSettings, href: '/admin/globals/theme', icon: '🎨', order: 60 },
    { label: t.siteSettings, href: '/admin/globals/settings', icon: '🔧', order: 70 },
    { label: t.transactions, href: '/admin/collections/transactions', icon: '💰', order: 80 },
    {
      label: t.viewBookings || (locale === 'ar' ? 'عرض الحجوزات' : 'View Bookings'),
      href: '/admin/collections/reservations',
      icon: '📅',
      order: 90,
    },
  ]

  // Combine default, programmatically registered, and config-registered actions
  const registered = getRegisteredQuickActions()
  const configActions: QuickActionItem[] = customDashboardOptions.quickActions || []

  let allActions: QuickActionItem[] = [...defaultActions, ...registered, ...configActions]

  // Filter permission if specified
  allActions = allActions.filter((action) => {
    if (typeof action.permission === 'function') {
      return action.permission(user)
    }
    return true
  })

  // Apply custom filter if provided
  const filterFn = customDashboardOptions.filterQuickActions
  if (typeof filterFn === 'function') {
    allActions = allActions.filter(filterFn)
  }

  // Sort by order if set
  allActions.sort((a, b) => (a.order ?? 100) - (b.order ?? 100))

  return (
    <div className="asaas-dashboard" style={{ padding: '0 0 1rem' }}>
      {/* 1. Alerts Section (rendered directly above Quick Actions) */}
      <AlertsWidget />

      {/* 2. Quick Actions Section */}
      <div className="asaas-dashboard__section" style={{ marginTop: '0.75rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.75rem',
          }}
        >
          <h2 className="asaas-dashboard__section-title" style={{ margin: 0 }}>
            {t.quickActions}
          </h2>
        </div>
        <div className="asaas-dashboard__quick-links">
          {allActions.map((link, idx) => {
            const displayLabel = resolveLocalizedLabel(link.label, locale)
            return (
              <a
                key={link.id || `${link.href}-${idx}`}
                href={link.href}
                target={link.target || '_self'}
                className="asaas-quick-link"
              >
                <span className="asaas-quick-link__icon">{link.icon || '＋'}</span>
                <span className="asaas-quick-link__label">{displayLabel}</span>
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
