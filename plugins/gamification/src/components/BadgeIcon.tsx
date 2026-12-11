'use client'

import React from 'react'

export interface BadgeIconProps {
  type?: 'media' | 'name' | 'none' | null
  media?: any
  name?: string | null
  className?: string
}

export function BadgeIcon({ type, media, name, className }: BadgeIconProps) {
  if (type === 'media' && media) {
    const url = typeof media === 'string' ? media : media.url || ''
    if (url) {
      return (
        <img
          src={url}
          alt=""
          className={className}
          loading="lazy"
        />
      )
    }
  }

  if (type === 'name' && name) {
    return <span className={`${name} ${className || ''}`} aria-hidden="true" />
  }

  return <span className={className}>🏅</span>
}

export default BadgeIcon
