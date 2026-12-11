'use client'

import React from 'react'
import { Globe } from 'lucide-react'
import {
  FaDiscord,
  FaFacebook,
  FaFacebookF,
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaLinkedinIn,
  FaPinterest,
  FaReddit,
  FaSnapchat,
  FaSquareFacebook,
  FaSquareGithub,
  FaSquareInstagram,
  FaSquarePinterest,
  FaSquareReddit,
  FaSquareSnapchat,
  FaSquareThreads,
  FaSquareTwitter,
  FaSquareWhatsapp,
  FaSquareXTwitter,
  FaSquareYoutube,
  FaTelegram,
  FaThreads,
  FaTiktok,
  FaTwitch,
  FaTwitter,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from 'react-icons/fa6'
import { AsaasIcon, hasAsaasIcon } from '@/ui/components/AsaasIcon'
import { normalizeLocalizedField, resolveLink, sanitizeUrl } from '@/core'

type SocialIconComponent = React.ComponentType<{ className?: string }>

const SOCIAL_BRAND_ICONS: Record<string, SocialIconComponent> = {
  facebook: FaFacebook,
  fafacebook: FaFacebook,
  fafacebookf: FaFacebookF,
  fasquarefacebook: FaSquareFacebook,
  instagram: FaInstagram,
  fainstagram: FaInstagram,
  fasquareinstagram: FaSquareInstagram,
  linkedin: FaLinkedin,
  falinkedin: FaLinkedin,
  falinkedinin: FaLinkedinIn,
  x: FaXTwitter,
  xtwitter: FaXTwitter,
  faxtwitter: FaXTwitter,
  fasquarextwitter: FaSquareXTwitter,
  twitter: FaTwitter,
  fatwitter: FaTwitter,
  fasquaretwitter: FaSquareTwitter,
  youtube: FaYoutube,
  fayoutube: FaYoutube,
  fasquareyoutube: FaSquareYoutube,
  tiktok: FaTiktok,
  fatiktok: FaTiktok,
  whatsapp: FaWhatsapp,
  fawhatsapp: FaWhatsapp,
  fasquarewhatsapp: FaSquareWhatsapp,
  telegram: FaTelegram,
  fatelegram: FaTelegram,
  github: FaGithub,
  fagithub: FaGithub,
  discord: FaDiscord,
  fadiscord: FaDiscord,
  snapchat: FaSnapchat,
  fasnapchat: FaSnapchat,
  fasquaresnapchat: FaSquareSnapchat,
  threads: FaThreads,
  fathreads: FaThreads,
  fasquarethreads: FaSquareThreads,
  pinterest: FaPinterest,
  fapinterest: FaPinterest,
  fasquarepinterest: FaSquarePinterest,
  reddit: FaReddit,
  fareddit: FaReddit,
  fasquarereddit: FaSquareReddit,
  twitch: FaTwitch,
  fatwitch: FaTwitch,
}

function normalizeSocialIconKey(raw: string): string {
  return raw
    .trim()
    .replace(/^<\s*([A-Za-z0-9_:-]+)[^>]*\/?>$/, '$1')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

export function resolveSocialBrandIcon(identifier?: string | null): SocialIconComponent | null {
  if (!identifier) return null
  const key = normalizeSocialIconKey(identifier)
  if (!key) return null
  return SOCIAL_BRAND_ICONS[key] ?? null
}

export interface SocialLinkEntryInput {
  id?: string | null
  name?: string | Record<string, string> | null
  url?: any
  icon?: { name?: string | null } | null
  network?: string | null
}

export interface ResolvedSocialLink {
  href: string
  newTab: boolean
  label: string
  iconName: string
}

/**
 * Resolves either the new `{ name, url: string, icon }` shape or legacy `{ network, url: LinkGroup }`
 * records into a uniform descriptor for Footer and custom frontend consumers.
 */
export function resolveSocialLinkItem(
  item: SocialLinkEntryInput | null | undefined,
  locale = 'en',
): ResolvedSocialLink | null {
  if (!item || typeof item !== 'object') return null

  let href = ''
  let newTab = false

  if (typeof item.url === 'string') {
    href = sanitizeUrl(item.url)
    newTab = /^https?:\/\//i.test(href) || href.startsWith('//')
  } else if (item.url && typeof item.url === 'object') {
    const resolved = resolveLink(item.url, locale)
    href = resolved?.href || ''
    newTab = Boolean(resolved?.newTab)
  }

  if (!href) return null

  const label =
    normalizeLocalizedField(item.name, locale) ||
    (typeof item.network === 'string' && item.network) ||
    'Social link'

  const iconName =
    item.icon && typeof item.icon === 'object' && typeof item.icon.name === 'string'
      ? item.icon.name.trim()
      : ''

  return {
    href,
    newTab,
    label,
    iconName,
  }
}

export const SocialLinkIcon: React.FC<{
  iconName?: string | null
  fallbackLabel?: string | null
  className?: string
}> = ({ iconName, fallbackLabel, className = 'h-4 w-4' }) => {
  const BrandFromIconName = resolveSocialBrandIcon(iconName)
  if (BrandFromIconName) {
    return <BrandFromIconName className={className} aria-hidden="true" />
  }

  if (iconName && hasAsaasIcon(iconName)) {
    return <AsaasIcon type="name" name={iconName} className={className} />
  }

  const BrandFromLabel = resolveSocialBrandIcon(fallbackLabel)
  if (BrandFromLabel) {
    return <BrandFromLabel className={className} aria-hidden="true" />
  }

  return <Globe className={className} aria-hidden="true" />
}
