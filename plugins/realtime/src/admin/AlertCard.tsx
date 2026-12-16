'use client'

import React, { useState, useCallback } from 'react'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { dismissAlertAction, markAlertsAsSeenAction } from '../actions/alerts.action'
import { useRealtimeDateFormat } from './useRealtimeDateFormat'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlertCardData {
  id: string | number
  title: string
  description?: string | null
  priority: '1' | '2' | '3' | '4' | '5'
  classification?: 'info' | 'warning' | 'danger'
  alertType?: string
  icon?: string | null
  url?: string | null
  isDismissible?: boolean
  seen?: boolean
  seenAt?: string | null
  dismissed?: boolean
  dismissedAt?: string | null
  status?: 'active' | 'dismissed' | 'resolved' | 'expired'
  createdAt: string
}

export interface AlertCardProps {
  alert: AlertCardData
  /** Called after a successful dismiss/resolve so the parent can update state. */
  onDismiss?: (id: string | number) => void
  /** Called when the card is clicked so parent can mark as seen optimistically. */
  onMarkSeen?: (id: string | number) => void
  /** Locale code for date and label formatting (e.g. 'en', 'ar'). Defaults to 'en'. */
  locale?: string
  /** Whether to render the description text if available. Defaults to false. */
  showDescription?: boolean
  /** Custom container style override. */
  style?: React.CSSProperties
  /** Optional custom CSS class name. */
  className?: string
}

// ─── Theme & Localization Constants ──────────────────────────────────────────

const PRIORITY_STYLES: Record<
  string,
  {
    border: string
    badge: string
    badgeText: string
    labels: { en: string; ar: string }
  }
> = {
  '1': {
    border: '#3b82f6',
    badge: 'rgba(59, 130, 246, 0.12)',
    badgeText: '#2563eb',
    labels: { en: 'Low', ar: 'منخفض' },
  },
  '2': {
    border: '#3b82f6',
    badge: 'rgba(59, 130, 246, 0.12)',
    badgeText: '#2563eb',
    labels: { en: 'Low', ar: 'منخفض' },
  },
  '3': {
    border: '#f59e0b',
    badge: 'rgba(245, 158, 11, 0.14)',
    badgeText: '#d97706',
    labels: { en: 'Medium', ar: 'متوسط' },
  },
  '4': {
    border: '#f97316',
    badge: 'rgba(249, 115, 22, 0.15)',
    badgeText: '#ea580c',
    labels: { en: 'High', ar: 'مرتفع' },
  },
  '5': {
    border: '#ef4444',
    badge: 'rgba(239, 68, 68, 0.15)',
    badgeText: '#dc2626',
    labels: { en: 'Critical', ar: 'حرج' },
  },
}

const CLASSIFICATION_ICONS: Record<string, string> = {
  info: 'ℹ️',
  warning: '⚠️',
  danger: '🚨',
}

/**
 * AlertCard — Framework-agnostic, responsive alert card component.
 *
 * Implements Alert Lifecycle:
 * - Seen: Attention / impression (badge counter decrements when seen)
 * - Resolved: Execution / problem resolution (green badge, audit trail preserved)
 */
export const AlertCard: React.FC<AlertCardProps> = ({
  alert,
  onDismiss,
  onMarkSeen,
  locale = 'en',
  showDescription = false,
  style,
  className,
}) => {
  const [isDismissing, setIsDismissing] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const { formatDateTime } = useRealtimeDateFormat(locale)

  const isArabic = isRtlLocale(locale)
  const isUnseen = !alert.seen

  const pStyle = PRIORITY_STYLES[alert.priority] || PRIORITY_STYLES['3']
  const priorityLabel = isArabic ? pStyle.labels.ar : pStyle.labels.en

  const defaultIcon =
    alert.icon || (alert.classification ? CLASSIFICATION_ICONS[alert.classification] : null)
  const targetUrl = alert.url || `/admin/collections/alerts/${alert.id}`

  const handleClick = useCallback(() => {
    if (!alert.seen) {
      onMarkSeen?.(alert.id)
      markAlertsAsSeenAction([alert.id]).catch((err) => {
        console.error('[AlertCard] Failed to mark as seen:', err)
      })
    }
  }, [alert.id, alert.seen, onMarkSeen])

  const handleDismiss = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (isDismissing) return
      setIsDismissing(true)

      try {
        if (onDismiss) {
          onDismiss(alert.id)
        } else {
          await dismissAlertAction(alert.id)
        }
      } catch (err) {
        console.error('[AlertCard] Failed to dismiss alert:', err)
        setIsDismissing(false)
      }
    },
    [alert.id, isDismissing, onDismiss],
  )

  const formattedDate = formatDateTime(alert.createdAt) || alert.createdAt

  // ── Subtle Semantic Layering (Enterprise standard: GitHub / Linear / Stripe) ──
  let cardBg = 'var(--theme-elevation-50, #ffffff)'
  let cardBorder = '1px solid var(--theme-elevation-150, #e2e8f0)'

  if (isUnseen) {
    cardBg = isHovered ? 'rgba(59, 130, 246, 0.08)' : 'rgba(59, 130, 246, 0.04)'
    cardBorder = '1px solid rgba(59, 130, 246, 0.28)'
  } else if (isHovered) {
    cardBg = 'var(--theme-elevation-100, #f8fafc)'
  }

  const cardStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.375rem',
    textDecoration: 'none',
    color: 'inherit',
    background: cardBg,
    border: cardBorder,
    borderInlineStart: `4px solid ${pStyle.border}`,
    borderRadius: '8px',
    padding: '0.75rem 1rem',
    transition: 'all 0.18s ease-in-out',
    opacity: isDismissing ? 0.4 : 1,
    transform: isDismissing ? 'scale(0.98)' : 'scale(1)',
    cursor: 'pointer',
    position: 'relative',
    direction: isArabic ? 'rtl' : 'ltr',
    ...style,
  }

  return (
    <a
      href={targetUrl}
      style={cardStyle}
      className={className}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label={alert.title}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          minWidth: 0,
        }}
      >
        {/* Left: Priority badge + Icon + Unseen Indicator + Title */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          {/* Priority badge — ALWAYS visible so admin knows severity level */}
          <span
            style={{
              background: pStyle.badge,
              color: pStyle.badgeText,
              fontSize: '0.6875rem',
              fontWeight: 700,
              padding: '0.15rem 0.5rem',
              borderRadius: '999px',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              flexShrink: 0,
              lineHeight: 1.4,
            }}
          >
            {priorityLabel}
          </span>

          {defaultIcon && (
            <span
              style={{
                fontSize: '0.9375rem',
                flexShrink: 0,
                lineHeight: 1,
              }}
              aria-hidden="true"
            >
              {defaultIcon}
            </span>
          )}

          {/* Blue indicator dot: glowing for new unseen */}
          {isUnseen && (
            <span
              title={isArabic ? 'تنبيه جديد لم يُشاهد بعد' : 'New unseen alert'}
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#3b82f6',
                boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.3)',
                flexShrink: 0,
              }}
              aria-label={isArabic ? 'جديد' : 'New'}
            />
          )}

          <span
            style={{
              fontWeight: isUnseen ? 700 : 500,
              fontSize: '0.875rem',
              color: isUnseen
                ? 'var(--theme-text, #0f172a)'
                : 'var(--theme-elevation-800, #334155)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {alert.title}
          </span>
        </div>

        {/* Right: Date + Dismiss Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              color: 'var(--theme-elevation-500, #64748b)',
              fontSize: '0.75rem',
              whiteSpace: 'nowrap',
            }}
          >
            {formattedDate}
          </span>

          {/* Dismiss button only appears if alert is dismissible */}
          {alert.isDismissible !== false && (
            <button
              type="button"
              onClick={handleDismiss}
              disabled={isDismissing}
              title={isArabic ? 'إغلاق التنبيه' : 'Dismiss alert'}
              aria-label={isArabic ? 'إغلاق التنبيه' : 'Dismiss alert'}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--theme-elevation-600, #64748b)',
                cursor: isDismissing ? 'not-allowed' : 'pointer',
                padding: '0.25rem',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                lineHeight: 1,
                fontSize: '0.875rem',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#ef4444'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--theme-elevation-600, #64748b)'
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Optional Description */}
      {showDescription && alert.description && (
        <div
          style={{
            fontSize: '0.8125rem',
            color: 'var(--theme-elevation-600, #475569)',
            marginInlineStart: '0.25rem',
            lineHeight: 1.45,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {alert.description}
        </div>
      )}
    </a>
  )
}

export default AlertCard
