'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import type { Header as HeaderType } from '@/payload-types'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { HeaderNavVariantA } from './VariantA'
import { HeaderNavVariantB } from './VariantB'
import { HeaderNavVariantC } from './VariantC'
import { useSession } from '@/auth/client'

type HeaderNavProps = {
  data: HeaderType
  logoURL?: string | null
  darkLogoURL?: string | null
  siteTitle?: string | null
  isLoggedIn: boolean
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  data,
  logoURL,
  darkLogoURL,
  siteTitle,
  isLoggedIn,
}) => {
  const navItems = (data?.navItems || []).filter(
    (item): item is typeof item & { link: NonNullable<typeof item.link> } => Boolean(item?.link),
  )
  const ctas = data?.ctas || []

  const { settings } = useAppSettings()
  const enableEcommerce = settings?.enableEcommerce !== false

  // languages / currencies are now select fields → string | string[] | null
  const rawLanguages = settings?.languages
  const rawCurrencies =
    (settings as any)?.supportedCurrencies && (settings as any)?.supportedCurrencies.length > 0
      ? (settings as any).supportedCurrencies
      : settings?.currencies && (settings as any)?.currencies.length > 0
        ? settings.currencies
        : ['USD', 'EUR', 'GBP']

  const toArray = (v: unknown): string[] =>
    !v ? [] : Array.isArray(v) ? v : typeof v === 'string' ? [v] : []

  const languages = toArray(rawLanguages)
    .map((v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''))
    .filter(Boolean)
  const currencies = toArray(rawCurrencies)
    .map((v) => (v && typeof v === 'string' ? v.toUpperCase() : v))
    .filter(Boolean)

  const showSearch = data.showSearch ?? false
  const showSiteTitle = data.showSiteName ?? false
  const showLanguage = data.showLanguage ?? false
  const showCurrency =
    data.showCurrency === true ||
    currencies.length > 1 ||
    (data.showCurrency !== false && currencies.length > 0)
  const showCart = enableEcommerce && ((data as any).showCart ?? true)
  const showThemeModes = (data as any).showThemeModes ?? true
  const showNotifications = (data as any).showNotifications ?? true

  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchFocused, setSearchFocused] = React.useState(false)

  const variant = data?.variant || 'A'
  const pathname = usePathname()

  const { data: session, isPending } = useSession()
  const userIsLoggedIn = isPending ? isLoggedIn : !!session

  const filteredCtas = ctas.filter((cta: any) => {
    const visibility = typeof cta?.visibility === 'string' ? cta.visibility : 'all'

    if (visibility === 'all') return true
    if (visibility === 'loggedIn') return userIsLoggedIn
    if (visibility === 'loggedOut') return !userIsLoggedIn
    return true
  })

  const variantProps = {
    logoURL,
    darkLogoURL,
    siteTitle,
    showSiteTitle,
    pathname,
    navItems,
    ctas: filteredCtas,
    showSearch,
    showLanguage,
    showCurrency,
    showCart,
    showThemeModes,
    showNotifications,
    languages,
    currencies,
    isLoggedIn: userIsLoggedIn,
    searchOpen,
    setSearchOpen,
    searchFocused,
    setSearchFocused,
  }

  if (variant === 'A') return <HeaderNavVariantA {...variantProps} />
  if (variant === 'B') return <HeaderNavVariantB {...variantProps} />
  if (variant === 'C') return <HeaderNavVariantC {...variantProps} />

  return <HeaderNavVariantA {...variantProps} />
}
