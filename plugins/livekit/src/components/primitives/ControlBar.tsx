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
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '8px 14px',
    maxWidth: '100%',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 20,
    pointerEvents: 'auto',
    backgroundColor: lkTheme.surface,
    color: lkTheme.surfaceText,
    fontFamily: lkTheme.fontSans,
    backdropFilter: variant === 'floating' ? 'blur(8px)' : undefined,
    borderRadius: variant === 'floating' ? 999 : undefined,
    boxShadow: variant === 'floating' ? '0 4px 24px rgba(0,0,0,0.4)' : undefined,
    border: variant === 'floating' ? `1px solid ${lkTheme.border}` : undefined,
  }

  const variantClass = `lk-control-bar lk-control-bar--${variant}`
  const mergedClassName = className ? `${variantClass} ${className}` : variantClass

  return (
    <div role="toolbar" className={mergedClassName} style={{ ...base, ...style }}>
      {children}
    </div>
  )
}
