'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'

export interface ScreenShareToggleProps {
  variant?: 'icon' | 'button'
  className?: string
}

export function ScreenShareToggle({ variant = 'icon', className }: ScreenShareToggleProps) {
  const { isScreenSharing, toggleScreenShare } = useLiveMedia()
  return (
    <button
      type="button"
      onClick={() => void toggleScreenShare()}
      title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
      aria-label={isScreenSharing ? 'Stop sharing' : 'Share screen'}
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: variant === 'icon' ? 44 : undefined, height: variant === 'icon' ? 44 : undefined,
        padding: variant === 'button' ? '8px 16px' : undefined, gap: variant === 'button' ? 6 : undefined,
        borderRadius: variant === 'icon' ? '50%' : 8, border: 'none',
        backgroundColor: isScreenSharing ? '#4f46e5' : 'rgba(255,255,255,0.1)',
        color: '#fff', cursor: 'pointer', transition: 'background-color 0.15s',
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
      </svg>
      {variant === 'button' && <span>{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>}
    </button>
  )
}
