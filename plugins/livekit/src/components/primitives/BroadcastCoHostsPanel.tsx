'use client'
import React from 'react'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { renderLiveKitIcon } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'
import { lkTheme } from '../theme'

export interface CoHostParticipantSummary {
  identity: string
  name?: string
}

export interface BroadcastCoHostsPanelProps {
  coHosts: CoHostParticipantSummary[]
  viewers: CoHostParticipantSummary[]
  invitedIdentities?: string[]
  pendingIdentity?: string | null
  error?: string | null
  onPromote: (identity: string) => void
  onDemote: (identity: string) => void
  onKick?: (identity: string) => void
  onClose?: () => void
  locale?: LiveKitLocale
  className?: string
  style?: React.CSSProperties
}

export function BroadcastCoHostsPanel({
  coHosts,
  viewers,
  invitedIdentities = [],
  pendingIdentity = null,
  error = null,
  onPromote,
  onDemote,
  onKick,
  onClose,
  locale: explicitLocale,
  className,
  style,
}: BroadcastCoHostsPanelProps) {
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const resolvedIcons = useLiveKitIcons()

  return (
    <div
      dir={dir}
      role="region"
      aria-label={t.coHosts}
      data-testid="lk-cohosts-panel"
      className={className ? `lk-cohosts-panel ${className}` : 'lk-cohosts-panel'}
      style={{
        backgroundColor: lkTheme.surfaceElevated,
        color: lkTheme.surfaceElevatedText,
        border: `1px solid ${lkTheme.border}`,
        fontFamily: lkTheme.fontSans,
        ...style,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingBottom: 8,
          borderBottom: `1px solid ${lkTheme.border}`,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700 }}>
          {t.coHosts} ({coHosts.length})
        </span>
        {onClose && (
          <button
            type="button"
            aria-label={t.close}
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              border: 'none',
              borderRadius: 6,
              background: 'transparent',
              color: lkTheme.textMuted,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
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
            padding: '6px 10px',
            borderRadius: 8,
            backgroundColor: lkTheme.danger,
            color: lkTheme.dangerText,
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {/* Active Co-Hosts */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: lkTheme.textMuted, textTransform: 'uppercase' }}>
          {t.activeCoHosts} ({coHosts.length})
        </div>
        {coHosts.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {coHosts.map((person) => {
              const label = person.name?.trim() || person.identity
              const busy = pendingIdentity === person.identity
              return (
                <div
                  key={person.identity}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 8,
                    backgroundColor: lkTheme.surfaceSubtle,
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      backgroundColor: lkTheme.primary,
                      color: lkTheme.primaryText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {label[0]?.toUpperCase() ?? '?'}
                  </div>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 13,
                      color: lkTheme.text,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </span>
                  <button
                    type="button"
                    data-testid="lk-demote-cohost-btn"
                    disabled={busy}
                    aria-label={`${t.removeCoHost} ${label}`}
                    onClick={() => onDemote(person.identity)}
                    style={{
                      padding: '5px 10px',
                      minHeight: 30,
                      borderRadius: 6,
                      border: 'none',
                      backgroundColor: lkTheme.danger,
                      color: lkTheme.dangerText,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: busy ? 'wait' : 'pointer',
                      opacity: busy ? 0.6 : 1,
                      flexShrink: 0,
                      touchAction: 'manipulation',
                    }}
                  >
                    {t.removeCoHost}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Connected Viewers */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: lkTheme.textMuted, textTransform: 'uppercase' }}>
          {t.connectedViewers} ({viewers.length})
        </div>
        {viewers.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12, color: lkTheme.textMuted, lineHeight: 1.4 }}>
            {t.noViewersToInvite}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {viewers.map((person) => {
              const label = person.name?.trim() || person.identity
              const busy = pendingIdentity === person.identity
              const isInvited = invitedIdentities.includes(person.identity)
              return (
                <div
                  key={person.identity}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 8,
                    backgroundColor: lkTheme.surfaceSubtle,
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      backgroundColor: lkTheme.secondary,
                      color: lkTheme.secondaryText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {label[0]?.toUpperCase() ?? '?'}
                  </div>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 13,
                      color: lkTheme.text,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      data-testid="lk-promote-cohost-btn"
                      disabled={busy || isInvited}
                      aria-label={isInvited ? `${t.coHostInvited} ${label}` : `${t.addCoHost} ${label}`}
                      onClick={() => onPromote(person.identity)}
                      style={{
                        padding: '5px 10px',
                        minHeight: 30,
                        borderRadius: 6,
                        border: 'none',
                        backgroundColor: isInvited ? lkTheme.secondary : lkTheme.primary,
                        color: isInvited ? lkTheme.secondaryText : lkTheme.primaryText,
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: busy ? 'wait' : isInvited ? 'default' : 'pointer',
                        opacity: busy || isInvited ? 0.65 : 1,
                        flexShrink: 0,
                        touchAction: 'manipulation',
                      }}
                    >
                      {isInvited ? t.coHostInvited : t.addCoHost}
                    </button>
                    {onKick && (
                      <button
                        type="button"
                        data-testid="lk-kick-viewer-btn"
                        disabled={busy}
                        aria-label={`${t.kickViewer} ${label}`}
                        onClick={() => onKick(person.identity)}
                        style={{
                          padding: '5px 8px',
                          minHeight: 30,
                          borderRadius: 6,
                          border: 'none',
                          backgroundColor: lkTheme.danger,
                          color: lkTheme.dangerText,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: busy ? 'wait' : 'pointer',
                          opacity: busy ? 0.6 : 1,
                          flexShrink: 0,
                          touchAction: 'manipulation',
                        }}
                      >
                        {t.kickViewer}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
