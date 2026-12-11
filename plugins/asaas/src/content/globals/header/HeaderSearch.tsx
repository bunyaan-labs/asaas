'use client'

import React from 'react'
import { SiteSearch, type SiteSearchProps } from '@/search/components/SiteSearch'

export type HeaderSearchProps = SiteSearchProps

/**
 * Header search component wrapper.
 * Re-exports the standalone `SiteSearch` component to maintain backwards compatibility
 * with all existing header variants while allowing any custom header to use `SiteSearch` directly.
 */
export const HeaderSearch: React.FC<HeaderSearchProps> = ({ variant = 'desktop', containerClassName, ...props }) => {
  const defaultHeaderContainerClass =
    variant === 'desktop'
      ? 'border-header-foreground/20 focus-within:border-header-foreground/45 focus-within:ring-header-foreground/30 shadow-xs'
      : ''

  return (
    <SiteSearch
      variant={variant}
      containerClassName={containerClassName ?? defaultHeaderContainerClass}
      {...props}
    />
  )
}

export default HeaderSearch
