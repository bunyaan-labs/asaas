'use client'
import React, { useState } from 'react'
import {
  LIVEKIT_BROADCAST_REACTIONS,
  type BroadcastRankTier,
  type LiveKitReactionOption,
  type ReactionTallyEntry,
} from '../../hooks/useLiveReactions'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface BroadcastScoreboardProps {
  totalPoints: number
  totalReactions: number
  breakdown: ReactionTallyEntry[]
  /** Top most-awarded emojis sorted by count descending (falls back to sorting `breakdown`). */
  topAwarded?: ReactionTallyEntry[]
  rank: BroadcastRankTier
  reactionOptions?: readonly LiveKitReactionOption[]
  locale?: LiveKitLocale
  defaultExpanded?: boolean
  /** When true, positions statically inside a dedicated top bar instead of floating over video. */
  inline?: boolean
  className?: string
  style?: React.CSSProperties
}

export function BroadcastScoreboard({
  totalPoints,
  totalReactions,
  breakdown,
  topAwarded,
  rank,
  reactionOptions,
  locale: explicitLocale,
  defaultExpanded = false,
  inline = false,
  className,
  style,
}: BroadcastScoreboardProps) {
  const { dir, locale, t } = useLiveKitLocale(explicitLocale)
  const [expanded, setExpanded] = useState(defaultExpanded)

  const rankLabel = locale === 'ar' ? rank.labelAr : rank.labelEn
  const legendSource =
    reactionOptions && reactionOptions.length > 0
      ? reactionOptions
      : LIVEKIT_BROADCAST_REACTIONS
  const topLegend = [...legendSource].sort((a, b) => b.points - a.points).slice(0, 5)
  const mostAwarded = (
    topAwarded && topAwarded.length > 0
      ? topAwarded
      : [...breakdown].sort(
          (a, b) =>
            b.count - a.count ||
            b.totalPoints - a.totalPoints ||
            b.pointsEach - a.pointsEach,
        )
  ).slice(0, 4)

  const baseClass = inline ? 'lk-broadcast-scoreboard lk-broadcast-scoreboard--inline' : 'lk-broadcast-scoreboard'

  return (
    <div
      dir={dir}
      data-testid="lk-broadcast-scoreboard"
      className={className ? `${baseClass} ${className}` : baseClass}
      style={style}
    >
      <button
        type="button"
        data-testid="lk-broadcast-points-pill"
        className="lk-broadcast-points-pill"
        aria-expanded={expanded}
        aria-label={`${t.totalPoints}: ${totalPoints} ${t.points}`}
        onClick={() => setExpanded((prev) => !prev)}
        style={{
          backgroundColor: lkTheme.overlay,
          color: lkTheme.overlayText,
        }}
      >
        <span aria-hidden="true">{rank.emoji}</span>
        <span data-testid="lk-broadcast-total-points">
          {totalPoints.toLocaleString()} {t.points}
        </span>
        <span
          data-testid="lk-broadcast-rank"
          style={{
            padding: '1px 7px',
            borderRadius: 999,
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          {rankLabel}
        </span>
        <span aria-hidden="true" style={{ fontSize: 10, opacity: 0.8 }}>
          {expanded ? '▲' : '▼'}
        </span>
      </button>

      {!expanded && mostAwarded.length > 0 && (
        <div
          className="lk-broadcast-tally-chips"
          data-testid="lk-broadcast-tally-chips"
          aria-live="polite"
        >
          {mostAwarded.map((entry) => (
            <span
              key={entry.emoji}
              title={`${locale === 'ar' ? entry.labelAr : entry.labelEn}: ${entry.count} (${entry.totalPoints.toLocaleString()} ${t.points})`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '2px 7px',
                borderRadius: 999,
                backgroundColor: lkTheme.overlay,
                color: lkTheme.overlayText,
                border: '1px solid rgba(255, 255, 255, 0.14)',
                fontSize: 11,
                fontWeight: 600,
                backdropFilter: 'blur(8px)',
              }}
            >
              <span aria-hidden="true">{entry.emoji}</span>
              <span>×{entry.count}</span>
            </span>
          ))}
        </div>
      )}

      {expanded && (
        <div
          className="lk-broadcast-points-panel"
          data-testid="lk-broadcast-points-breakdown"
          style={{
            backgroundColor: lkTheme.overlay,
            color: lkTheme.overlayText,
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
              {t.reactionRankings} ({totalReactions})
            </span>
            <span>
              {totalPoints.toLocaleString()} {t.points}
            </span>
          </div>

          {breakdown.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {breakdown.map((entry) => (
                <div
                  key={entry.emoji}
                  data-testid="lk-broadcast-tally-row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '4px 6px',
                    borderRadius: 8,
                    backgroundColor: entry.featured
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(255, 255, 255, 0.05)',
                    fontSize: 12,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    <span aria-hidden="true" style={{ fontSize: 15 }}>
                      {entry.emoji}
                    </span>
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {locale === 'ar' ? entry.labelAr : entry.labelEn}
                    </span>
                    <span style={{ color: lkTheme.overlayTextMuted, fontWeight: 700 }}>
                      ×{entry.count}
                    </span>
                  </span>
                  <span style={{ whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700 }}>
                    ({entry.totalPoints.toLocaleString()} {t.points})
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
              <p style={{ margin: 0, color: lkTheme.overlayTextMuted }}>{t.noReactionsYet}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {topLegend.map((item) => (
                  <span
                    key={item.key}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '2px 7px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    <span aria-hidden="true">{item.emoji}</span>
                    <span>{item.points}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
