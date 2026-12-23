'use client'
import React from 'react'

export interface HandRaiseButtonProps {
  isRaised: boolean
  onToggle: () => void
  className?: string
}

export function HandRaiseButton({ isRaised, onToggle, className }: HandRaiseButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={isRaised ? 'Lower hand' : 'Raise hand'}
      aria-label={isRaised ? 'Lower hand' : 'Raise hand'}
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 44, height: 44, borderRadius: '50%', border: 'none',
        backgroundColor: isRaised ? '#f59e0b' : 'rgba(255,255,255,0.1)',
        color: '#fff', cursor: 'pointer', fontSize: 20,
        transition: 'background-color 0.15s',
      }}
    >
      ✋
    </button>
  )
}
