'use client'
import React from 'react'

export interface Reaction {
  id: string
  emoji: string
  sender?: string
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
        return (
          <div
            key={r.id}
            className="lk-floating-reaction"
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
            {r.sender && <span className="lk-floating-reaction-sender">{r.sender}</span>}
          </div>
        )
      })}
    </div>
  )
}
