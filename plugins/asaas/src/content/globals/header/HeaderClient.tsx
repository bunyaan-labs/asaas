'use client'
import { useHeaderTheme } from '@/theme/providers/HeaderTheme.provider'
import Link from 'next/link'
import React from 'react'
import type { Header } from '@/payload-types'
import { BrandLogo } from '@/content/globals/shared/BrandLogo'
import { HeaderNav } from '@/content/globals/header/nav'

interface HeaderClientProps {
  data: Header
  logoURL: string | null
  darkLogoURL?: string | null
  siteName: string | null
  isLoggedIn: boolean
}

export const HeaderClient: React.FC<HeaderClientProps> = ({
  data,
  logoURL,
  darkLogoURL,
  siteName,
  isLoggedIn,
}) => {
  /* Storing the value in a useState to avoid hydration errors */
  const { headerTheme } = useHeaderTheme()

  if ((data as any)?.hideHeader === true) {
    return null
  }

  const { variant, showSiteName } = data

  if (variant === 'A' || variant === 'B' || variant === 'C') {
    return (
      <header
        className="relative z-20 bg-header-bg/95 text-header-foreground border-b border-header-foreground/15 shadow-xs backdrop-blur-md transition-colors duration-300"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--header-bg, var(--primary)) 96%, transparent)',
          color: 'var(--header-foreground, var(--primary-foreground))',
        }}
        suppressHydrationWarning
        {...(headerTheme ? { 'data-theme': headerTheme } : {})}
      >
        <HeaderNav
          data={data}
          logoURL={logoURL}
          darkLogoURL={darkLogoURL}
          siteTitle={siteName}
          isLoggedIn={isLoggedIn}
        />
      </header>
    )
  }

  return (
    <header
      className="relative z-20 bg-header-bg/95 text-header-foreground border-b border-header-foreground/15 shadow-xs backdrop-blur-md transition-colors duration-300"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--header-bg, var(--primary)) 96%, transparent)',
        color: 'var(--header-foreground, var(--primary-foreground))',
      }}
      suppressHydrationWarning
      {...(headerTheme ? { 'data-theme': headerTheme } : {})}
    >
      <div className="container">
        <div className="h-16 flex items-center justify-between">
          <Link className="flex items-center gap-2.5 sm:gap-3" href="/">
            <BrandLogo
              surface="header"
              logoURL={logoURL}
              darkLogoURL={darkLogoURL}
              siteName={siteName}
              showSiteName={showSiteName}
            />
          </Link>

          <HeaderNav
            data={data}
            logoURL={logoURL}
            darkLogoURL={darkLogoURL}
            siteTitle={siteName}
            isLoggedIn={isLoggedIn}
          />
        </div>
      </div>
    </header>
  )
}
