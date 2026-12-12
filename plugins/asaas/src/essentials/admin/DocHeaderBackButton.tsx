'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/**
 * Injects navigation buttons in Payload CMS admin headers:
 * 1. Document Edit/Create view (/admin/collections/:slug/:id) → Back Arrow button returning to collection list.
 * 2. Collection List view (/admin/collections/:slug) → Dashboard button returning to /admin.
 * 3. Global Edit view (/admin/globals/:slug) → Dashboard button returning to /admin.
 */
export function DocHeaderBackButton() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!pathname) return

    // ── Determine route context ──────────────────────────────────────────────
    const docMatch = pathname.match(/^\/admin\/collections\/([^/]+)\/(.+)$/)
    const collectionListMatch = pathname.match(/^\/admin\/collections\/([^/]+)$/)
    const globalMatch = pathname.match(/^\/admin\/globals\/([^/]+)$/)

    const isArabic =
      typeof document !== 'undefined' &&
      (document.documentElement.dir === 'rtl' ||
        document.documentElement.lang === 'ar' ||
        document.cookie.includes('payload-lng=ar'))

    const DASHBOARD_SVG = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect width="7" height="9" x="3" y="3" rx="1"></rect>
        <rect width="7" height="5" x="14" y="3" rx="1"></rect>
        <rect width="7" height="9" x="14" y="12" rx="1"></rect>
        <rect width="7" height="5" x="3" y="16" rx="1"></rect>
      </svg>
    `

    const BACK_ARROW_SVG = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 12H5"></path>
        <path d="M12 19l-7-7 7-7"></path>
      </svg>
    `

    // Clean up helper — only remove buttons injected by this component
    const removeAllInjected = () => {
      document.querySelectorAll('[data-asaas-injected="true"]').forEach((el) => el.remove())
    }

    if (docMatch) {
      // ── 1. Document Edit/Create View ─────────────────────────────────────────
      const collectionSlug = docMatch[1]
      const targetUrl = `/admin/collections/${collectionSlug}`
      const titleText = isArabic ? `العودة إلى ${collectionSlug}` : `Back to ${collectionSlug}`

      const injectDocBack = () => {
        const title = document.querySelector<HTMLElement>('h1.doc-header__title, .doc-header__title, h1')
        if (!title || !title.parentElement) return

        title.parentElement.classList.add('doc-header__title-container')

        let btn = document.querySelector<HTMLAnchorElement>(
          '.doc-header__back-btn[data-asaas-injected="true"]'
        )
        if (btn) {
          if (btn.getAttribute('href') !== targetUrl) {
            btn.setAttribute('href', targetUrl)
          }
          if (title.previousElementSibling !== btn) {
            title.before(btn)
          }
          return
        }

        btn = document.createElement('a')
        btn.className = 'doc-header__back-btn'
        btn.setAttribute('data-asaas-injected', 'true')
        btn.href = targetUrl
        btn.title = titleText
        btn.setAttribute('aria-label', titleText)
        btn.innerHTML = BACK_ARROW_SVG

        btn.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          router.push(targetUrl)
        })

        title.before(btn)
      }

      injectDocBack()
      const observer = new MutationObserver(() => injectDocBack())
      observer.observe(document.body, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    if (collectionListMatch) {
      // ── 2. Collection List View ──────────────────────────────────────────────
      const targetUrl = '/admin'
      const titleText = isArabic ? 'العودة إلى لوحة التحكم' : 'Back to Dashboard'

      const injectListDashboard = () => {
        const title = document.querySelector<HTMLElement>(
          'h1.list-header__title, .list-header__title, .collection-list__header h1, h1'
        )
        if (!title || !title.parentElement) return

        title.parentElement.classList.add('doc-header__title-container')

        let btn = document.querySelector<HTMLAnchorElement>(
          '.header__dashboard-btn[data-asaas-injected="true"]'
        )
        if (btn) {
          if (btn.getAttribute('href') !== targetUrl) {
            btn.setAttribute('href', targetUrl)
          }
          if (title.previousElementSibling !== btn) {
            title.before(btn)
          }
          return
        }

        btn = document.createElement('a')
        btn.className = 'header__dashboard-btn list-header__dashboard-btn'
        btn.setAttribute('data-asaas-injected', 'true')
        btn.href = targetUrl
        btn.title = titleText
        btn.setAttribute('aria-label', titleText)
        btn.innerHTML = DASHBOARD_SVG

        btn.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          router.push(targetUrl)
        })

        title.before(btn)
      }

      injectListDashboard()
      const observer = new MutationObserver(() => injectListDashboard())
      observer.observe(document.body, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    if (globalMatch) {
      // ── 3. Global Edit View ──────────────────────────────────────────────────
      const targetUrl = '/admin'
      const titleText = isArabic ? 'العودة إلى لوحة التحكم' : 'Back to Dashboard'

      const injectGlobalDashboard = () => {
        const title = document.querySelector<HTMLElement>('h1.doc-header__title, .doc-header__title, h1')
        if (!title || !title.parentElement) return

        title.parentElement.classList.add('doc-header__title-container')

        let btn = document.querySelector<HTMLAnchorElement>(
          '.header__dashboard-btn[data-asaas-injected="true"]'
        )
        if (btn) {
          if (btn.getAttribute('href') !== targetUrl) {
            btn.setAttribute('href', targetUrl)
          }
          if (title.previousElementSibling !== btn) {
            title.before(btn)
          }
          return
        }

        btn = document.createElement('a')
        btn.className = 'header__dashboard-btn doc-header__dashboard-btn'
        btn.setAttribute('data-asaas-injected', 'true')
        btn.href = targetUrl
        btn.title = titleText
        btn.setAttribute('aria-label', titleText)
        btn.innerHTML = DASHBOARD_SVG

        btn.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          router.push(targetUrl)
        })

        title.before(btn)
      }

      injectGlobalDashboard()
      const observer = new MutationObserver(() => injectGlobalDashboard())
      observer.observe(document.body, { childList: true, subtree: true })
      return () => observer.disconnect()
    }

    // Default: not on a view that requires injected buttons
    removeAllInjected()
  }, [pathname, router])

  return null
}
