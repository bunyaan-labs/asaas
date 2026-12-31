'use client'
import React from 'react'
import { LIVEKIT_FEATURED_REACTION_EMOJIS } from '../../hooks/useLiveReactions'

export interface Reaction {
  id: string
  emoji: string
  sender?: string
  points?: number
  lanePercent?: number
  swayPx?: number
}

export interface ReactionOverlayProps {
  reactions: Reaction[]
  className?: string
}

export function ReactionOverlay({ reactions, className }: ReactionOverlayProps) {
  return (
    <div
      className={className ? `lk-reaction-overlay ${className}` : 'lk-reaction-overlay'}
      data-testid="lk-reaction-overlay"
      aria-live="polite"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 25,
      }}
    >
      {reactions.slice(-16).map((r, idx) => {
        const lane = r.lanePercent ?? 72 + (idx % 4) * 5
        const sway = r.swayPx ?? (idx % 2 === 0 ? 12 : -12)
        const isFeatured = LIVEKIT_FEATURED_REACTION_EMOJIS.has(r.emoji)
        const hasPoints = typeof r.points === 'number' && r.points > 0
        const itemClass = isFeatured
          ? 'lk-floating-reaction lk-floating-reaction--featured'
          : 'lk-floating-reaction'
        return (
          <div
            key={r.id}
            className={itemClass}
            style={
              {
                left: `${lane}%`,
                '--lk-sway': `${sway}px`,
              } as React.CSSProperties
            }
          >
            <span className="lk-floating-reaction-emoji" aria-hidden="true">
              {r.emoji}
            </span>
            {(r.sender || hasPoints) && (
              <span className="lk-floating-reaction-sender">
                {r.sender}
                {r.sender && hasPoints ? ' ' : ''}
                {hasPoints && (
                  <span style={{ fontWeight: 800 }}>+{r.points}</span>
                )}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
