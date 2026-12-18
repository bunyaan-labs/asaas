'use client'

import React from 'react'

export interface BlockSettingsButtonProps {
  onClick: () => void
  disabled?: boolean
}

/**
 * Circular button with gear/cog icon for opening block settings.
 * Styled to match the move buttons (#1f2937 bg, white icon).
 */
export const BlockSettingsButton: React.FC<BlockSettingsButtonProps> = ({
  onClick,
  disabled = false,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title="Block settings"
      aria-label="Block settings"
      className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 cursor-pointer hover:bg-white/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ color: '#ffffff' }}
    >
      {/* Gear/Cog SVG Icon */}
      <svg
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    </button>
  )
}
