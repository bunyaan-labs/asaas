'use client'

import React from 'react'
import { Logo } from '@/ui'
import { cn } from '@/core'

export interface BrandLogoProps {
  /** Whether the logo is rendered inside the Header or Footer chrome. */
  surface: 'header' | 'footer'
  logoURL?: string | null
  darkLogoURL?: string | null
  siteName?: string | null
  showSiteName?: boolean | null
  siteNameClassName?: string
  imageClassName?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

/**
 * Renders the theme-aware site logo and optional site name for Header and Footer.
 *
 * Driven by CSS variables emitted by ThemeVariables / buildThemeOverrideCss so that:
 * - Default fallback SVG adapts cleanly when the Header/Footer surface is light vs. dark/brand.
 * - Dual uploaded logos (`logoURL` + `darkLogoURL`) swap dynamically with the Header/Footer contrast.
 * - Single uploaded logos are always displayed without forced color inversion.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  surface,
  logoURL,
  darkLogoURL,
  siteName,
  showSiteName,
  siteNameClassName,
  imageClassName = 'w-auto h-auto max-h-9 sm:max-h-10 max-w-[140px] object-contain',
  loading = 'eager',
  priority = 'high',
}) => {
  const hasBothLogos = Boolean(logoURL && darkLogoURL)
  const hasAnyCustomLogo = Boolean(logoURL || darkLogoURL)
  // Omit alt when siteName text is visibly rendered beside the logo in the same link
  const isSiteNameVisible = Boolean(showSiteName && siteName)
  const lightLogoAlt = isSiteNameVisible ? '' : siteName || 'Site logo'
  const darkLogoAlt = isSiteNameVisible ? '' : siteName || 'Dark Site logo'

  return (
    <>
      {hasBothLogos ? (
        <>
          <Logo
            loading={loading}
            priority={priority}
            className={imageClassName}
            style={{ display: `var(--${surface}-logo-light-display, none)` }}
            src={logoURL || undefined}
            alt={lightLogoAlt}
          />
          <Logo
            loading={loading}
            priority={priority}
            className={imageClassName}
            style={{ display: `var(--${surface}-logo-dark-display, block)` }}
            src={darkLogoURL || undefined}
            alt={darkLogoAlt}
          />
        </>
      ) : (
        <Logo
          loading={loading}
          priority={priority}
          className={imageClassName}
          style={
            hasAnyCustomLogo
              ? undefined
              : { filter: `var(--${surface}-logo-filter, invert(0))` }
          }
          src={logoURL || darkLogoURL || undefined}
          alt={lightLogoAlt}
        />
      )}
      {showSiteName && siteName ? (
        <span
          className={cn(
            'text-lg sm:text-xl font-bold tracking-tight text-inherit whitespace-nowrap leading-none',
            siteNameClassName,
          )}
        >
          {siteName}
        </span>
      ) : null}
    </>
  )
}
