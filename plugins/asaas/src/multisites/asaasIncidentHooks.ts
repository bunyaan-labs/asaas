import type { Config } from 'payload'
import {
  emitNetworkEvent,
  reportAdminPrivilegeEscalation,
  trackDocumentDeletionBurst,
} from '@bunyaan/payload-multisites'
import { getRoleChecks } from '../auth/roleChecks'
import { fromSmallestUnit } from '../core/utils/currency'

function appendAfterChangeHook(config: Config, slug: string, hook: any): void {
  const col = config.collections?.find((c) => c.slug === slug)
  if (!col) return
  if (!col.hooks) col.hooks = {}
  col.hooks.afterChange = [...(col.hooks.afterChange ?? []), hook]
}

/**
 * Wires non-blocking Asaas domain event forwarders and security incident
 * detectors onto core Asaas collections when running in `agent` or `both` role.
 */
export function attachAsaasMultisitesHooks(config: Config): Config {
  const { isAdmin } = getRoleChecks()

  // 1. eCommerce orders -> instant KPI delta + event feed
  appendAfterChangeHook(config, 'orders', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    const currency = String(doc.currency || 'USD').toUpperCase()
    const amount =
      typeof doc.amount === 'number' && Number.isFinite(doc.amount)
        ? fromSmallestUnit(doc.amount, currency)
        : typeof doc.total === 'number' && Number.isFinite(doc.total)
          ? doc.total
          : 0
    const isPending = doc.status === 'processing' || doc.status === 'pending'
    emitNetworkEvent(req.payload, {
      category: 'commerce',
      eventType: 'commerce.order_placed',
      severity: 'info',
      title: `Order #${doc.reference || doc.id} placed (${currency} ${amount})`,
      entityCollection: 'orders',
      entityId: String(doc.id),
      deepLinkPath: `/admin/collections/orders/${doc.id}`,
      metricsDelta: {
        orders24h: 1,
        ...(isPending ? { pendingOrders: 1 } : {}),
        ...(amount > 0 ? { revenue24h: { [currency]: amount } } : {}),
      },
    })
    return doc
  })

  // 2. Refunds ledger
  appendAfterChangeHook(config, 'refunds', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    emitNetworkEvent(req.payload, {
      category: 'commerce',
      eventType: 'commerce.refund_recorded',
      severity: 'warning',
      title: `Refund recorded (#${doc.id})`,
      entityCollection: 'refunds',
      entityId: String(doc.id),
      deepLinkPath: `/admin/collections/refunds/${doc.id}`,
      metricsDelta: { openRefunds: 1 },
    })
    return doc
  })

  // 3. Reservations
  appendAfterChangeHook(config, 'reservations', async ({ doc, previousDoc, operation, req }: any) => {
    if (!doc) return doc
    if (operation === 'create') {
      emitNetworkEvent(req.payload, {
        category: 'booking',
        eventType: 'booking.created',
        severity: 'info',
        title: `New reservation #${doc.id}`,
        entityCollection: 'reservations',
        entityId: String(doc.id),
        deepLinkPath: `/admin/collections/reservations/${doc.id}`,
        metricsDelta: { bookingsToday: 1, pendingBookings: doc.status === 'pending' ? 1 : 0 },
      })
    } else if (doc.status === 'cancelled' && previousDoc?.status !== 'cancelled') {
      emitNetworkEvent(req.payload, {
        category: 'booking',
        eventType: 'booking.cancelled',
        severity: 'notice',
        title: `Reservation #${doc.id} cancelled`,
        entityCollection: 'reservations',
        entityId: String(doc.id),
        deepLinkPath: `/admin/collections/reservations/${doc.id}`,
        metricsDelta: { pendingBookings: -1 },
      })
    }
    return doc
  })

  // 4. CRM Contacts
  appendAfterChangeHook(config, 'contacts', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    emitNetworkEvent(req.payload, {
      category: 'content',
      eventType: 'content.contact_submitted',
      severity: 'info',
      title: `New contact message${doc.subject ? `: ${doc.subject}` : ''}`,
      entityCollection: 'contacts',
      entityId: String(doc.id),
      deepLinkPath: `/admin/collections/contacts/${doc.id}`,
      metricsDelta: { unreadContacts: 1 },
    })
    return doc
  })

  // 5. Social reviews
  appendAfterChangeHook(config, 'social-reviews', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    const scoreVal = doc.score ?? doc.rating ?? ''
    emitNetworkEvent(req.payload, {
      category: 'content',
      eventType: 'social.review_pending',
      severity: 'info',
      title: `New review submitted (${scoreVal}★)`,
      entityCollection: 'social-reviews',
      entityId: String(doc.id),
      deepLinkPath: `/admin/collections/social-reviews/${doc.id}`,
      metricsDelta: { pendingReviews: 1 },
    })
    return doc
  })

  // 6. Users -> pending approvals & real-time INC_ADMIN_PRIVILEGE_ESCALATION detection
  appendAfterChangeHook(config, 'users', async ({ doc, previousDoc, operation, req }: any) => {
    if (!doc) return doc
    const nowAdmin = isAdmin(doc)
    const wasAdmin = previousDoc ? isAdmin(previousDoc) : false

    if ((operation === 'create' && nowAdmin) || (operation === 'update' && !wasAdmin && nowAdmin)) {
      reportAdminPrivilegeEscalation(req.payload, {
        targetEmail: doc.email,
        actorEmail: req?.user?.email,
        reason: operation === 'create' ? 'created' : 'promoted',
      })
    }

    if (operation === 'create') {
      emitNetworkEvent(req.payload, {
        category: 'auth',
        eventType: doc.approveStatus === 'pending' ? 'auth.user_pending_approval' : 'auth.user_registered',
        severity: doc.approveStatus === 'pending' ? 'notice' : 'info',
        title: `New user registered: ${doc.email || doc.id}`,
        entityCollection: 'users',
        entityId: String(doc.id),
        deepLinkPath: `/admin/collections/users/${doc.id}`,
        metricsDelta: { usersTotal: 1 },
      })
    }
    return doc
  })

  // 7. DeletionLogs -> INC_BULK_DELETION_BURST detector
  appendAfterChangeHook(config, 'deletion-logs', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    trackDocumentDeletionBurst(req.payload, {
      collection: String(doc.collectionSlug || 'unknown'),
      actorEmail: req?.user?.email,
    })
    return doc
  })

  // 8. High-priority Admin Alerts
  appendAfterChangeHook(config, 'alerts', async ({ doc, operation, req }: any) => {
    if (operation !== 'create' || !doc) return doc
    if (doc.priority === '4' || doc.priority === '5') {
      emitNetworkEvent(req.payload, {
        category: 'system',
        eventType: 'system.high_priority_alert',
        severity: doc.priority === '5' ? 'error' : 'warning',
        title: String(doc.title || 'High Priority Site Alert'),
        summary: doc.description ? String(doc.description) : undefined,
        metricsDelta: { unseenAlerts: 1 },
      })
    }
    return doc
  })

  return config
}
