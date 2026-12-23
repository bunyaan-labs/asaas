'use client'
import React, { useState, useEffect } from 'react'

export interface Reaction {
  id: string
  emoji: string
  sender?: string
}

export interface ReactionOverlayProps {
  reactions: Reaction[]
  className?: string
}

export function ReactionOverlay({ reactions, className }: ReactionOverlayProps) {
  return (
    <div
      className={className}
      style={{
        position: 'absolute', bottom: 80, right: 16,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
        gap: 4, pointerEvents: 'none',
      }}
    >
      {reactions.slice(-5).map((r) => (
        <span key={r.id} style={{ fontSize: 28, animation: 'float-up 2s ease-out forwards' }}>
          {r.emoji}
        </span>
      ))}
    </div>
  )
}
