'use client'
import React from 'react'

export interface TipJarButtonProps {
  onClick: () => void
  className?: string
  label?: string
}

export function TipJarButton({ onClick, className, label = 'Super Chat' }: TipJarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={className}
      title="Send a Super Chat"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 16px',
        backgroundColor: '#fbbf24',
        color: '#000',
        border: 'none',
        borderRadius: 20,
        cursor: 'pointer',
        fontWeight: 700,
        fontSize: 13,
      }}
    >
      <span>💛</span>
      <span>{label}</span>
    </button>
  )
}
