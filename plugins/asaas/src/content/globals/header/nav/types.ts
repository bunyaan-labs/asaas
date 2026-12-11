import type React from 'react'

import type { HeaderNavItemLink } from './shared'
import type { Header as HeaderType } from '@/payload-types'

export type HeaderNavVariantProps = {
  logoURL?: string | null
  darkLogoURL?: string | null
  siteTitle?: string | null
  showSiteTitle: boolean
  pathname: string
  navItems: { link: HeaderNavItemLink }[]
  ctas: NonNullable<HeaderType['ctas']>
  showSearch: boolean
  showLanguage: boolean
  showCurrency: boolean
  showCart?: boolean
  showThemeModes: boolean
  showNotifications?: boolean
  languages: string[]
  currencies: string[]
  isLoggedIn: boolean
  searchOpen: boolean
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>
  searchFocused: boolean
  setSearchFocused: React.Dispatch<React.SetStateAction<boolean>>
}
