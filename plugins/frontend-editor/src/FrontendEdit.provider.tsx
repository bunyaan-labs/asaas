'use client'

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'

interface EditableUser {
  /** Payload user id — the only identity data needed for access decisions */
  id: string
  /**
   * Normalized role list. Built from the /me response and supports both
   * single-role (`role: 'admin'`) and multi-role (`roles: ['admin', ...]`)
   * users, regardless of how the auth collection stores roles.
   */
  roles: string[]
  /** Optional display data (toolbar avatar/tooltip) — never used for access */
  email?: string
}

export interface FrontendEditContextValue {
  /** Whether the current visitor has edit permissions */
  canEdit: boolean
  /** The currently authenticated Payload user, or null */
  user: EditableUser | null
  /** Whether the edit mode is toggled on (via the floating toolbar) */
  editModeActive: boolean
  /** Convenience alias for editModeActive */
  isEditModeActive?: boolean
  toggleEditMode: () => void
  /** Currently active frontend locale code (e.g. 'en', 'ar') */
  locale: string
  /** Set the active frontend locale */
  setLocale: (code: string) => void
  /** Available locales for the frontend locale switcher */
  availableLocales: LocaleConfig[]
  /** Text direction derived from the active locale */
  dir: LocaleDirection
}

export const FrontendEditContext = createContext<FrontendEditContextValue>({
  canEdit: false,
  user: null,
  editModeActive: false,
  isEditModeActive: false,
  toggleEditMode: () => {},
  locale: detectClientLocale(),
  setLocale: () => {},
  availableLocales: [
    { code: 'en', label: 'English' },
    { code: 'ar', label: 'العربية', rtl: true },
  ],
  dir: 'ltr',
})

export const useFrontendEdit = () => useContext(FrontendEditContext)

export interface FrontendEditProviderProps {
  children: React.ReactNode
  /**
   * Roles that are allowed to edit. Defaults to ['admin', 'editor'].
   * Pass an empty array to allow any authenticated user.
   */
  allowedRoles?: string[]
  /**
   * The `/me` endpoint of your auth-enabled collection. Override this when
   * your auth collection is not `users` (e.g. `/api/members/me`).
   * @default '/api/users/me'
   */
  meEndpoint?: string
  /**
   * Active frontend locale (e.g. 'ar' or 'en').
   * If omitted, will be auto-detected from <html> attributes (lang, dir) and cookies.
   */
  locale?: string
  /**
   * Available locales for the frontend locale switcher.
   * @default [{ code: 'en', label: 'English' }, { code: 'ar', label: 'العربية', rtl: true }]
   */
  availableLocales?: LocaleConfig[]
}

/**
 * Attempts to extract a normalized user from the /me response body.
 * Returns null if the response doesn't contain a recognisable user shape.
 */
function extractUser(data: unknown): EditableUser | null {
  if (!data || typeof data !== 'object') return null

  // Payload wraps the user under a `user` key in the /me response
  const root = data as Record<string, unknown>
  const u: Record<string, unknown> =
    root.user && typeof root.user === 'object' ? (root.user as Record<string, unknown>) : root

  if (!u || typeof u.id === 'undefined') return null

  // Accept multi-role (`roles` array) or single-role (`role` string)
  const roles: string[] = Array.isArray(u.roles)
    ? (u.roles as unknown[]).filter((r): r is string => typeof r === 'string')
    : typeof u.role === 'string'
      ? [u.role]
      : []

  return {
    id: String(u.id),
    roles,
    email: typeof u.email === 'string' ? u.email : undefined,
  }
}

import {
  detectClientLocale,
  isRtlLocale,
  getLocaleDirection,
  LocaleConfig,
  LocaleDirection,
} from '@bunyaan/locale-utils'

// Module-level flag: the editor CSS is static and only needs to be injected once per browser session.
// Subsequent remounts (e.g. navigation) skip re-injection since the style element persists in <head>.
let cssInjected = false

// Static CSS injected once into document.head when edit mode is first activated.
// All rules are scoped to [data-frontend-edit-active="true"] so they are harmless
// when edit mode is inactive.
const FRONTEND_EDITOR_ACTIVE_CSS = `
              /* Prevent horizontal scrollbar on the page */
              [data-frontend-edit-active="true"] {
                overflow-x: hidden !important;
              }
              
              html[data-frontend-edit-active="true"],
              body[data-frontend-edit-active="true"] {
                overflow-x: hidden !important;
                max-width: 100vw !important;
              }

              /* Frontend Editor Active Styles: Allow editing controls to overflow containers and stay on top of all DOM elements */
              /* Use overflow: visible only on specific editable elements, not containers, to minimize layout shift */
              [data-frontend-edit-active="true"] [data-editable-control] {
                z-index: 2147483640 !important;
                pointer-events: auto !important;
              }

              [data-frontend-edit-active="true"] [data-editable="text"] {
                position: relative !important;
              }

              [data-frontend-edit-active="true"] [data-editable="text-active"] {
                position: relative !important;
                z-index: 2147483640 !important;
                overflow: visible !important;
                background-color: #ffffff !important;
                -webkit-text-fill-color: initial !important;
                white-space: normal !important;
              }

              [data-frontend-edit-active="true"] [data-editable="text-active"] * {
                -webkit-text-fill-color: initial;
              }

              [data-frontend-edit-active="true"] [data-editable="text-active"] input,
              [data-frontend-edit-active="true"] [data-editable="text-active"] textarea {
                background-color: #ffffff !important;
                color: #000000 !important;
                -webkit-text-fill-color: #000000 !important;
                caret-color: #000000 !important;
              }

              [data-frontend-edit-active="true"] [data-editable="text-active"] input::placeholder,
              [data-frontend-edit-active="true"] [data-editable="text-active"] textarea::placeholder {
                color: #64748b !important;
                -webkit-text-fill-color: #64748b !important;
                opacity: 1 !important;
              }

              [data-frontend-edit-active="true"] [data-editable="image"] {
                position: relative !important;
              }

              [data-frontend-edit-active="true"] [data-editable="background"] {
                position: relative !important;
              }
              
              /* Only apply overflow:visible to elements that actually need it (when actively editing) */
              [data-frontend-edit-active="true"] .truncate:has([data-editable="text-active"]) {
                overflow: visible !important;
                text-overflow: clip !important;
                white-space: normal !important;
              }
            `

export const FrontendEditProvider: React.FC<FrontendEditProviderProps> = ({
  children,
  allowedRoles = ['admin', 'editor'],
  meEndpoint = '/api/users/me',
  locale: localeProp,
  availableLocales = [
    { code: 'en', label: 'English' },
    { code: 'ar', label: 'العربية', rtl: true },
  ],
}) => {
  const [user, setUser] = useState<EditableUser | null>(null)
  const [editModeActive, setEditModeActive] = useState(false)
  // Use a stable server-safe default to prevent SSR hydration mismatches.
  // `detectClientLocale()` reads `document.lang` which exists only in the browser,
  // so calling it inside useState would return 'en' on the server but 'ar' on the
  // client — causing React to unmount the entire page on locale switch.
  // The useEffect below syncs the actual locale after hydration.
  const [activeLocale, setActiveLocale] = useState<string>(localeProp || 'en')

  // Synchronize locale from prop or observe DOM lang/dir changes
  useEffect(() => {
    if (localeProp) {
      setActiveLocale(localeProp)
      return
    }

    const syncLocale = () => {
      const current = detectClientLocale()
      setActiveLocale((prev) => (prev !== current ? current : prev))
    }

    syncLocale()

    if (
      typeof MutationObserver !== 'undefined' &&
      typeof document !== 'undefined' &&
      document.documentElement
    ) {
      const observer = new MutationObserver(() => {
        syncLocale()
      })
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['lang', 'dir'],
      })
      return () => observer.disconnect()
    }
  }, [localeProp])

  useEffect(() => {
    let cancelled = false

    const checkAuth = async () => {
      try {
        const res = await fetch(meEndpoint, {
          credentials: 'include',
          // Treat any non-2xx as "not authenticated" — don't throw
          headers: { Accept: 'application/json' },
        })

        if (!res.ok) {
          // 401 / 403 are expected for unauthenticated visitors — not an error
          if (!cancelled) setUser(null)
          return
        }

        let data: unknown
        try {
          data = await res.json()
        } catch {
          // Response body is not valid JSON — treat as unauthenticated
          if (!cancelled) setUser(null)
          return
        }

        if (!cancelled) {
          setUser(extractUser(data))
        }
      } catch (err) {
        // Network error, CORS failure, or other fetch problem.
        // Silently degrade to "not authenticated" — the page should still
        // render correctly for regular visitors.
        if (!cancelled) setUser(null)
        if (process.env.NODE_ENV === 'development') {
          console.warn('[FrontendEditProvider] Failed to check auth:', err)
        }
      }
    }

    checkAuth()

    // Cleanup: ignore the state update if the component unmounted while
    // the request was in flight (prevents React "setState on unmounted" warning)
    return () => {
      cancelled = true
    }
  }, [meEndpoint])

  const canEdit =
    user !== null &&
    (allowedRoles.length === 0 || user.roles.some((role) => allowedRoles.includes(role)))

  const toggleEditMode = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      setEditModeActive((v) => !v)
      return
    }

    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth

    // Find a stable anchor element near the top-center of the visible area
    const findStableAnchor = (): { element: Element; offsetFromTop: number } | null => {
      // Sample points in the upper-middle portion of viewport (more likely to be stable)
      const samplePoints = [
        { x: viewportWidth / 2, y: viewportHeight * 0.25 },
        { x: viewportWidth / 2, y: viewportHeight * 0.4 },
        { x: viewportWidth / 3, y: viewportHeight * 0.3 },
        { x: (viewportWidth * 2) / 3, y: viewportHeight * 0.3 },
      ]

      for (const point of samplePoints) {
        let element = document.elementFromPoint(point.x, point.y)

        while (element && element !== document.body && element !== document.documentElement) {
          const tagName = element.tagName.toLowerCase()
          const rect = element.getBoundingClientRect()

          // Prefer semantic/structural elements that won't change much
          const isStableElement =
            ['section', 'article', 'main', 'div', 'figure', 'header'].includes(tagName) ||
            ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName) ||
            tagName === 'img'

          if (
            isStableElement &&
            rect.height >= 40 &&
            rect.width >= 100 &&
            rect.top < viewportHeight &&
            rect.bottom > 0
          ) {
            return { element, offsetFromTop: rect.top }
          }

          element = element.parentElement
        }
      }

      return null
    }

    const anchor = findStableAnchor()
    const scrollYBefore = window.scrollY

    // Temporarily lock scroll position to prevent visible jump
    const htmlEl = document.documentElement
    const bodyEl = document.body

    // Store original styles
    const originalHtmlOverflow = htmlEl.style.overflow
    const originalBodyOverflow = bodyEl.style.overflow
    const originalHtmlPosition = htmlEl.style.position
    const originalBodyPosition = bodyEl.style.position
    const originalHtmlTop = htmlEl.style.top
    const originalBodyTop = bodyEl.style.top
    const originalHtmlWidth = htmlEl.style.width
    const originalBodyWidth = bodyEl.style.width

    // Lock the body in place to prevent scroll jump
    bodyEl.style.position = 'fixed'
    bodyEl.style.top = `-${scrollYBefore}px`
    bodyEl.style.width = '100%'
    bodyEl.style.overflow = 'hidden'

    // Toggle edit mode
    setEditModeActive((v) => !v)

    // Restore scroll position after React updates
    const unlockAndRestore = () => {
      // Restore original styles
      htmlEl.style.overflow = originalHtmlOverflow
      bodyEl.style.overflow = originalBodyOverflow
      htmlEl.style.position = originalHtmlPosition
      bodyEl.style.position = originalBodyPosition
      htmlEl.style.top = originalHtmlTop
      bodyEl.style.top = originalBodyTop
      htmlEl.style.width = originalHtmlWidth
      bodyEl.style.width = originalBodyWidth

      // Restore scroll position
      window.scrollTo(0, scrollYBefore)

      // Fine-tune based on anchor if available
      if (anchor && anchor.element.isConnected) {
        requestAnimationFrame(() => {
          const newRect = anchor.element.getBoundingClientRect()
          const deltaY = newRect.top - anchor.offsetFromTop
          if (Math.abs(deltaY) > 1) {
            window.scrollBy({ top: deltaY, behavior: 'instant' })
          }
        })
      }
    }

    // Wait for React to finish updating, then unlock
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        unlockAndRestore()
      })
    })
  }, [])

  // Inject the editor CSS once into document.head on first activation.
  // The CSS is scoped to [data-frontend-edit-active="true"] so it is inert when
  // edit mode is off. Using a module-level flag prevents re-injection on remount.
  useEffect(() => {
    if (typeof document === 'undefined' || cssInjected) return
    const styleId = 'frontend-editor-overflow-styles'
    if (document.getElementById(styleId)) {
      cssInjected = true
      return
    }
    const style = document.createElement('style')
    style.id = styleId
    style.textContent = FRONTEND_EDITOR_ACTIVE_CSS
    document.head.appendChild(style)
    cssInjected = true
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return

    if (editModeActive) {
      document.body.setAttribute('data-frontend-edit-active', 'true')
      document.documentElement.setAttribute('data-frontend-edit-active', 'true')
    } else {
      document.body.removeAttribute('data-frontend-edit-active')
      document.documentElement.removeAttribute('data-frontend-edit-active')
    }

    return () => {
      document.body.removeAttribute('data-frontend-edit-active')
      document.documentElement.removeAttribute('data-frontend-edit-active')
    }
  }, [editModeActive])

  return (
    <FrontendEditContext.Provider
      value={{
        canEdit,
        user,
        editModeActive,
        isEditModeActive: editModeActive,
        toggleEditMode,
        locale: activeLocale,
        setLocale: (code: string) => setActiveLocale(code),
        availableLocales,
        dir: getLocaleDirection(activeLocale),
      }}
    >
      {children}
    </FrontendEditContext.Provider>
  )
}
