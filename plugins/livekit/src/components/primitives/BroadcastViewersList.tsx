'use client'
import React from 'react'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { renderLiveKitIcon } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'
import { lkTheme } from '../theme'

export interface BroadcastViewerEntry {
  identity: string
  name?: string
  isLocal?: boolean
}

export interface BroadcastViewersListProps {
  viewers: BroadcastViewerEntry[]
  onKick?: (identity: string) => void
  pendingKickIdentity?: string | null
  error?: string | null
  onClose?: () => void
  locale?: LiveKitLocale
  className?: string
  style?: React.CSSProperties
}

export function BroadcastViewersList({
  viewers,
  onKick,
  pendingKickIdentity = null,
  error = null,
  onClose,
  locale: explicitLocale,
  className,
  style,
}: BroadcastViewersListProps) {
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const resolvedIcons = useLiveKitIcons()

  const sortedViewers = [...viewers].sort((a, b) => {
    if (a.isLocal && !b.isLocal) return -1
    if (!a.isLocal && b.isLocal) return 1
    const nameA = a.name?.trim() || a.identity
    const nameB = b.name?.trim() || b.identity
    return nameA.localeCompare(nameB)
  })

  return (
    <div
      dir={dir}
      role="region"
      aria-label={t.viewersList}
      data-testid="lk-stream-viewers-list"
      className={className ? `lk-broadcast-viewers-panel ${className}` : 'lk-broadcast-viewers-panel'}
      style={{
        backgroundColor: lkTheme.overlay,
        color: lkTheme.overlayText,
        fontFamily: lkTheme.fontSans,
        ...style,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingBottom: 6,
          marginBottom: 8,
          borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        <span>
          {t.viewersList} ({viewers.length})
        </span>
        {onClose && (
          <button
            type="button"
            aria-label={t.close}
            onClick={onClose}
            style={{
              width: 24,
              height: 24,
              border: 'none',
              borderRadius: 6,
              background: 'transparent',
              color: lkTheme.overlayTextMuted,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              padding: 0,
              touchAction: 'manipulation',
            }}
          >
            {renderLiveKitIcon(resolvedIcons.close)}
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: 8,
            padding: '5px 8px',
            borderRadius: 6,
            backgroundColor: lkTheme.danger,
            color: lkTheme.dangerText,
            fontSize: 11,
          }}
        >
          {error}
        </div>
      )}

      {sortedViewers.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, color: lkTheme.overlayTextMuted, lineHeight: 1.4 }}>
          {t.noViewersYet}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sortedViewers.map((viewer) => {
            const label = viewer.name?.trim() || viewer.identity
            return (
              <div
                key={viewer.identity}
                data-testid="lk-stream-viewer-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 6px',
                  borderRadius: 8,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  fontSize: 12,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    backgroundColor: lkTheme.primary,
                    color: lkTheme.primaryText,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {label[0]?.toUpperCase() ?? '?'}
                </span>
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {label}
                  {viewer.isLocal && (
                    <span style={{ color: lkTheme.overlayTextMuted, marginInlineStart: 4, fontSize: 11 }}>
                      ({t.you})
                    </span>
                  )}
                </span>
                {onKick && !viewer.isLocal && (
                  <button
                    type="button"
                    data-testid="lk-kick-viewer-btn"
                    disabled={pendingKickIdentity === viewer.identity}
                    aria-label={`${t.kickViewer} ${label}`}
                    onClick={() => onKick(viewer.identity)}
                    style={{
                      padding: '3px 8px',
                      borderRadius: 6,
                      border: 'none',
                      backgroundColor: lkTheme.danger,
                      color: lkTheme.dangerText,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: pendingKickIdentity === viewer.identity ? 'wait' : 'pointer',
                      opacity: pendingKickIdentity === viewer.identity ? 0.6 : 1,
                      flexShrink: 0,
                      touchAction: 'manipulation',
                    }}
                  >
                    {t.kickViewer}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
