'use client'
import React from 'react'
import { lkTheme } from '../theme'

export interface ControlBarProps {
  variant?: 'floating' | 'docked'
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}

export function ControlBar({ variant = 'docked', className, style, children }: ControlBarProps) {
  const base: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 16px',
    backgroundColor: lkTheme.surface,
    backdropFilter: variant === 'floating' ? 'blur(8px)' : undefined,
    borderRadius: variant === 'floating' ? 999 : undefined,
    boxShadow: variant === 'floating' ? '0 4px 24px rgba(0,0,0,0.4)' : undefined,
    border: variant === 'floating' ? `1px solid ${lkTheme.border}` : undefined,
  }

  return (
    <div role="toolbar" className={className} style={{ ...base, ...style }}>
      {children}
    </div>
  )
}
