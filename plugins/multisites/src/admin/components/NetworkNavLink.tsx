'use client'

import React, { useEffect, useState } from 'react'
import { useConfig, useTranslation } from '@payloadcms/ui'
import { getMultisitesTranslations, resolveMultisitesLocale } from '../../i18n'

const COLLAPSED_STORAGE_KEY = 'multisites_nav_group_collapsed'

export interface NetworkNavLinkProps {
  locale?: string
  adminRoute?: string
}

function ChevronIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={collapsed ? 'multisites-nav-chevron--collapsed' : 'multisites-nav-chevron'}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function GlobeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  )
}

function ZapIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  )
}

function ShieldAlertIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  )
}

export const NetworkNavLink: React.FC<NetworkNavLinkProps> = ({
  locale: localeProp,
  adminRoute: adminRouteProp,
}) => {
  let detectedLang: string | undefined
  try {
    const translation = useTranslation?.()
    detectedLang = translation?.i18n?.language
  } catch {
    detectedLang = undefined
  }

  let detectedAdminRoute: string | undefined
  try {
    const cfg = useConfig?.()
    detectedAdminRoute = cfg?.config?.routes?.admin
  } catch {
    detectedAdminRoute = undefined
  }

  const locale = resolveMultisitesLocale(localeProp ?? detectedLang)
  const isRtl = locale === 'ar'
  const t = getMultisitesTranslations(locale).nav
  const baseAdmin = (adminRouteProp ?? detectedAdminRoute ?? '/admin').replace(/\/+$/, '')

  const [collapsed, setCollapsed] = useState(false)
  const [pathname, setPathname] = useState<string>('')

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        setPathname(window.location.pathname || '')
        const saved = window.localStorage?.getItem(COLLAPSED_STORAGE_KEY)
        if (saved === 'true') {
          setCollapsed(true)
        }
      }
    } catch {
      // Ignore storage/window access errors
    }
  }, [])

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        if (typeof window !== 'undefined') {
          window.localStorage?.setItem(COLLAPSED_STORAGE_KEY, String(next))
        }
      } catch {
        // Ignore storage access errors
      }
      return next
    })
  }

  const hubHref = `${baseAdmin}/multisites`
  const eventsHref = `${baseAdmin}/multisites/events`
  const securityHref = `${baseAdmin}/multisites/security`

  const cleanPath = pathname.replace(/\/+$/, '')
  const isHubActive =
    cleanPath === hubHref || cleanPath.startsWith(`${hubHref}/sites/`)
  const isEventsActive = cleanPath === eventsHref || cleanPath.startsWith(`${eventsHref}/`)
  const isSecurityActive = cleanPath === securityHref || cleanPath.startsWith(`${securityHref}/`)

  const items = [
    {
      href: hubHref,
      label: t.dashboard,
      icon: <GlobeIcon />,
      active: isHubActive,
    },
    {
      href: eventsHref,
      label: t.events,
      icon: <ZapIcon />,
      active: isEventsActive,
    },
    {
      href: securityHref,
      label: t.security,
      icon: <ShieldAlertIcon />,
      active: isSecurityActive,
    },
  ]

  return (
    <div
      className={`nav-group multisites-nav-group${collapsed ? ' multisites-nav-group--collapsed' : ''}`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <button
        type="button"
        className="nav-group__toggle multisites-nav-group__toggle"
        aria-expanded={!collapsed}
        onClick={toggleCollapsed}
      >
        <span className="nav-group__label multisites-nav-group__label">{t.commandGroup}</span>
        <span className="nav-group__indicator multisites-nav-group__indicator" aria-hidden="true">
          <ChevronIcon collapsed={collapsed} />
        </span>
      </button>

      {!collapsed ? (
        <nav className="nav-group__content multisites-nav-group__content" aria-label={t.commandGroup}>
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`nav__link multisites-nav-item${item.active ? ' active' : ''}`}
              aria-current={item.active ? 'page' : undefined}
            >
              {item.active ? <div className="nav__link-indicator" /> : null}
              <span className="nav__link-label multisites-nav-item__label">
                {item.icon}
                <span>{item.label}</span>
              </span>
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  )
}
