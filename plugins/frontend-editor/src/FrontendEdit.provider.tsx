'use client'

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'
import {
  captureScrollAnchor,
  resolveScrollCorrection,
  type ScrollAnchorSnapshot,
} from './utils/scrollAnchor'
import { applyBlockPreviewOverrides } from './utils/blockPreview'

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
  /** Unsaved live-preview field overrides keyed by blockId -> dottedFieldPath -> value */
  blockPreviewOverrides: Record<string, Record<string, unknown>>
  /** Set a single dotted field override for live previewing a block */
  setBlockPreviewField: (blockId: string, fieldPath: string, value: unknown) => void
  /** Clear all live-preview overrides for a block (revert to saved props) */
  clearBlockPreview: (blockId: string) => void
  /** Reports whether a block type has a client-side live preview renderer */
  isBlockPreviewable: (blockType: string) => boolean
  /** ID of the block whose settings panel is currently open (ensures one panel at a time) */
  openSettingsBlockId: string | null
  /** Open or close the settings panel for a specific block */
  setOpenSettingsBlockId: (blockId: string | null) => void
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
  blockPreviewOverrides: {},
  setBlockPreviewField: () => {},
  clearBlockPreview: () => {},
  isBlockPreviewable: () => false,
  openSettingsBlockId: null,
  setOpenSettingsBlockId: () => {},
})

export const useFrontendEdit = () => useContext(FrontendEditContext)

/**
 * Returns active unsaved live-preview overrides for a single block (or undefined).
 */
export function useBlockPreviewOverrides(
  blockId?: string,
): Record<string, unknown> | undefined {
  const { editModeActive, canEdit, blockPreviewOverrides } = useFrontendEdit()
  if (!canEdit || !editModeActive || !blockId) return undefined
  return blockPreviewOverrides[blockId]
}

/**
 * Merges active live-preview overrides into a block's props without mutating them.
 * Allows custom client blocks to support zero-remount live preview directly.
 */
export function useBlockPreviewProps<T extends Record<string, unknown>>(
  blockId: string | undefined,
  baseProps: T,
): T {
  const overrides = useBlockPreviewOverrides(blockId)
  return React.useMemo(
    () => applyBlockPreviewOverrides(baseProps, overrides),
    [baseProps, overrides],
  )
}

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
  /**
   * Optional predicate indicating whether a block slug supports client-side
   * live preview when editing block settings.
   */
  isBlockPreviewable?: (blockType: string) => boolean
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
              /* Prevent horizontal scrollbar without forcing overflow-y: auto (which creates a scroll container and disrupts sticky positioning / scroll anchoring) */
              html[data-frontend-edit-active="true"],
              body[data-frontend-edit-active="true"] {
                overflow-x: clip !important;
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
  isBlockPreviewable: isBlockPreviewableProp,
}) => {
  const [user, setUser] = useState<EditableUser | null>(null)
  const [editModeActive, setEditModeActive] = useState(false)
  const [blockPreviewOverrides, setBlockPreviewOverrides] = useState<
    Record<string, Record<string, unknown>>
  >({})
  const [openSettingsBlockId, setOpenSettingsBlockId] = useState<string | null>(null)
  const pendingAnchorRef = useRef<ScrollAnchorSnapshot | null>(null)
  const isFirstLayoutEffectRef = useRef(true)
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

  const setBlockPreviewField = useCallback(
    (blockId: string, fieldPath: string, value: unknown) => {
      if (!blockId || !fieldPath) return
      setBlockPreviewOverrides((prev) => ({
        ...prev,
        [blockId]: {
          ...prev[blockId],
          [fieldPath]: value,
        },
      }))
    },
    [],
  )

  const clearBlockPreview = useCallback((blockId: string) => {
    if (!blockId) return
    setBlockPreviewOverrides((prev) => {
      if (!(blockId in prev)) return prev
      const next = { ...prev }
      delete next[blockId]
      return next
    })
  }, [])

  const isBlockPreviewable = useCallback(
    (blockType: string) => (isBlockPreviewableProp ? isBlockPreviewableProp(blockType) : false),
    [isBlockPreviewableProp],
  )

  // Clear unsaved block previews and close any settings panel when leaving edit mode
  useEffect(() => {
    if (!editModeActive) {
      setOpenSettingsBlockId(null)
      setBlockPreviewOverrides((prev) => (Object.keys(prev).length === 0 ? prev : {}))
    }
  }, [editModeActive])

  const toggleEditMode = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      setEditModeActive((v) => !v)
      return
    }

    pendingAnchorRef.current = captureScrollAnchor(document, window)
    setEditModeActive((v) => !v)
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

  // Sync the edit-mode attribute and compensate any layout shift synchronously
  // before the browser paints, avoiding body position:fixed scroll-to-0 flicker.
  useLayoutEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return

    if (editModeActive) {
      document.body.setAttribute('data-frontend-edit-active', 'true')
      document.documentElement.setAttribute('data-frontend-edit-active', 'true')
    } else {
      document.body.removeAttribute('data-frontend-edit-active')
      document.documentElement.removeAttribute('data-frontend-edit-active')
    }

    if (isFirstLayoutEffectRef.current) {
      isFirstLayoutEffectRef.current = false
      return
    }

    const anchor = pendingAnchorRef.current
    pendingAnchorRef.current = null
    if (!anchor) return

    const applyCorrection = () => {
      const nextTop = resolveScrollCorrection(anchor, document, window)
      if (nextTop !== null) {
        window.scrollTo({ top: nextTop, behavior: 'instant' })
      }
      return window.scrollY
    }

    const scrollYAfterSync = applyCorrection()

    // One guarded follow-up check in case a child reacts to editModeActive in useEffect
    let rafId = 0
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        // Do not fight manual user scrolling between frames
        if (Math.abs(window.scrollY - scrollYAfterSync) <= 1) {
          applyCorrection()
        }
      })
    }

    return () => {
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId)
      }
    }
  }, [editModeActive])

  // Ensure edit-mode attributes are removed when the provider unmounts
  useEffect(() => {
    return () => {
      if (typeof document === 'undefined') return
      document.body.removeAttribute('data-frontend-edit-active')
      document.documentElement.removeAttribute('data-frontend-edit-active')
    }
  }, [])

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
        blockPreviewOverrides,
        setBlockPreviewField,
        clearBlockPreview,
        isBlockPreviewable,
        openSettingsBlockId,
        setOpenSettingsBlockId,
      }}
    >
      {children}
    </FrontendEditContext.Provider>
  )
}
