'use client'

import React from 'react'

export interface AlertsSkeletonProps {
  /** Number of skeleton cards to render. Defaults to 5. */
  count?: number
  /** Optional custom CSS class name. */
  className?: string
  /** Optional container style overrides. */
  style?: React.CSSProperties
}

/**
 * Single skeleton card matching the exact dimensions and layout of AlertCard:
 * - 4px priority accent border on inline-start
 * - Top row: Priority badge pill + Title line, Date + Action icon placeholder
 * - Bottom row: Description text line
 * - Soft, subdued shimmer animation that is gentle and never harsh or glaring
 */
export const SkeletonAlertCard: React.FC = () => (
  <div
    style={{
      padding: '0.75rem 1rem',
      borderRadius: '8px',
      border: '1px solid var(--theme-elevation-150, #e2e8f0)',
      borderInlineStart: '4px solid var(--theme-elevation-200, #cbd5e1)',
      background: 'var(--theme-elevation-50, #ffffff)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.45rem',
      boxSizing: 'border-box',
    }}
  >
    {/* Top Row: Priority Pill + Title on start side, Date + Action placeholder on end side */}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
        {/* Priority Badge Pill (e.g. HIGH / CRITICAL / INFO) */}
        <div
          className="alerts-skeleton-shimmer"
          style={{
            width: '48px',
            height: '18px',
            borderRadius: '999px',
            flexShrink: 0,
          }}
        />
        {/* Title Line */}
        <div
          className="alerts-skeleton-shimmer"
          style={{
            width: '38%',
            minWidth: '130px',
            maxWidth: '320px',
            height: '14px',
            borderRadius: '4px',
          }}
        />
      </div>

      {/* Date & Action Button Placeholder */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
        <div
          className="alerts-skeleton-shimmer"
          style={{
            width: '65px',
            height: '12px',
            borderRadius: '3px',
          }}
        />
        <div
          className="alerts-skeleton-shimmer"
          style={{
            width: '18px',
            height: '18px',
            borderRadius: '4px',
          }}
        />
      </div>
    </div>

    {/* Bottom Row: Description Line */}
    <div
      className="alerts-skeleton-shimmer"
      style={{
        width: '58%',
        maxWidth: '520px',
        height: '11px',
        borderRadius: '3px',
      }}
    />
  </div>
)

/**
 * AlertsSkeleton — Dedicated skeleton loader for the Alerts Page and Widgets.
 * Displays multiple SkeletonAlertCard placeholders with smooth shimmer animation.
 */
export const AlertsSkeleton: React.FC<AlertsSkeletonProps> = ({
  count = 5,
  className,
  style,
}) => {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.625rem',
        ...style,
      }}
    >
      <style>{`
        @keyframes alerts-shimmer {
          0% {
            background-position: -200% 0;
          }
          100% {
            background-position: 200% 0;
          }
        }
        .alerts-skeleton-shimmer {
          background: linear-gradient(
            90deg,
            rgba(148, 163, 184, 0.08) 0%,
            rgba(148, 163, 184, 0.20) 50%,
            rgba(148, 163, 184, 0.08) 100%
          );
          background-size: 200% 100%;
          animation: alerts-shimmer 1.8s ease-in-out infinite;
        }
      `}</style>

      {Array.from({ length: count }).map((_, i) => (
        <SkeletonAlertCard key={i} />
      ))}
    </div>
  )
}

export default AlertsSkeleton
