'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const STORAGE_KEY = 'payload_nav_scroll'

function findScrollableNav(): HTMLElement | null {
  // Try all common Payload sidebar selectors
  const candidates = [
    document.querySelector<HTMLElement>('[data-sidebar]'),
    document.querySelector<HTMLElement>('nav.nav'),
    document.querySelector<HTMLElement>('aside nav'),
    document.querySelector<HTMLElement>('.nav'),
    document.querySelector<HTMLElement>('aside'),
    document.querySelector<HTMLElement>('[class*="nav__scroll"]'),
    document.querySelector<HTMLElement>('[class*="sidebar"]'),
  ]

  for (const el of candidates) {
    if (!el) continue
    if (el.scrollHeight > el.clientHeight) return el
    // Check immediate children for the scrollable container
    for (const child of Array.from(el.children)) {
      const c = child as HTMLElement
      if (c.scrollHeight > c.clientHeight) return c
    }
  }
  return null
}

export function NavScrollRestoration() {
  const pathname = usePathname()

  useEffect(() => {
    // 1. Restore scroll after navigation
    const restore = () => {
      const nav = findScrollableNav()
      if (!nav) return

      const saved = sessionStorage.getItem(STORAGE_KEY)
      if (saved !== null) {
        nav.scrollTop = parseInt(saved, 10)
      }

      // 2. Save scroll on every scroll event
      const onScroll = () => {
        sessionStorage.setItem(STORAGE_KEY, String(nav.scrollTop))
      }
      nav.addEventListener('scroll', onScroll, { passive: true })

      return () => nav.removeEventListener('scroll', onScroll)
    }

    // Defer slightly so Payload's React tree has painted
    const timer = setTimeout(restore, 80)
    return () => clearTimeout(timer)
  }, [pathname])

  return null
}
