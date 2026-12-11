'use client'

import React from 'react'

export interface LiveTickerValueProps {
  value: React.ReactNode
  isHighlighted?: boolean
  className?: string
}

export const LiveTickerValue: React.FC<LiveTickerValueProps> = ({
  value,
  isHighlighted = false,
  className = '',
}) => {
  return (
    <span
      className={`multisites-ticker ${isHighlighted ? 'multisites-ticker--flash' : ''} ${className}`.trim()}
      data-highlighted={isHighlighted ? 'true' : 'false'}
    >
      {value}
    </span>
  )
}
