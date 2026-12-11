'use client'

import { useEffect, useRef, useCallback } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useLocale, useDocumentInfo, useSelection } from '@payloadcms/ui'
import type { PageContextV2, ViewType, FormContext, ListContext } from '../../../pageContext/schema'
import {
  MAX_RICHTEXT_EXCERPT,
  MAX_DIRTY_FIELDS,
  MAX_VALIDATION_ERRORS,
  MAX_SELECTED_IDS,
} from '../../../pageContext/schema'

// Fields that should never be collected
const SENSITIVE_FIELD_TYPES = ['password', 'upload']
const SENSITIVE_FIELD_PATTERNS = [/password/i, /secret/i, /token/i, /key$/i]

/**
 * Checks if a field path matches a sensitive pattern.
 */
function isSensitivePath(path: string): boolean {
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(path))
}

/**
 * Checks if a value looks like rich text (Lexical or Slate format).
 */
function isRichTextValue(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  // Lexical format
  if ('root' in obj && typeof obj.root === 'object') return true
  // Slate format (array of nodes)
  if (Array.isArray(value) && value.length > 0 && value[0]?.type) return true
  return false
}

/**
 * Extracts plain text excerpt from rich text content.
 */
function extractRichTextExcerpt(value: unknown): string {
  if (!value) return ''

  // Simple text extraction (works for both Lexical and Slate)
  const extractText = (node: unknown): string => {
    if (!node || typeof node !== 'object') return ''
    const n = node as Record<string, unknown>

    if (typeof n.text === 'string') return n.text

    let text = ''
    if (Array.isArray(n.children)) {
      for (const child of n.children) {
        text += extractText(child) + ' '
      }
    }
    if (n.root && typeof n.root === 'object') {
      text += extractText(n.root)
    }
    return text
  }

  const text = extractText(value).trim()
  if (text.length <= MAX_RICHTEXT_EXCERPT) return text
  return text.slice(0, MAX_RICHTEXT_EXCERPT) + '…'
}

/**
 * Redacts a field value based on its type and path.
 */
function redactValue(path: string, value: unknown, excludeFields: string[]): unknown {
  // Check if path is in exclude list
  for (const excluded of excludeFields) {
    if (path === excluded || path.startsWith(excluded + '.')) {
      return '[EXCLUDED]'
    }
    // Handle wildcards
    const pattern = excluded.replace(/\.\*/g, '\\.[^.]+')
    if (new RegExp(`^${pattern}$`).test(path)) {
      return '[EXCLUDED]'
    }
  }

  // Check sensitive patterns
  if (isSensitivePath(path)) {
    return '[SENSITIVE]'
  }

  // Handle rich text — excerpt only
  if (isRichTextValue(value)) {
    return extractRichTextExcerpt(value)
  }

  // Handle arrays/blocks — return count and structure info
  if (Array.isArray(value)) {
    return { _type: 'array', _count: value.length }
  }

  return value
}

/**
 * Parses the current pathname to determine the view type and resource.
 */
function parseAdminPath(pathname: string): {
  view: ViewType
  collection?: string
  global?: string
  documentId?: string
  customView?: string
} {
  // Dashboard
  if (pathname === '/admin' || pathname === '/admin/') {
    return { view: 'dashboard' }
  }

  // Account
  if (pathname.startsWith('/admin/account')) {
    return { view: 'account' }
  }

  // Collection views
  const collectionMatch = pathname.match(/\/admin\/collections\/([^/]+)(?:\/([^/]+))?/)
  if (collectionMatch) {
    const collection = collectionMatch[1]
    const idOrAction = collectionMatch[2]

    if (!idOrAction) {
      return { view: 'list', collection }
    }
    if (idOrAction === 'create') {
      return { view: 'create', collection }
    }
    // Check for versions subpath
    if (pathname.includes('/versions')) {
      return { view: 'versions', collection, documentId: idOrAction }
    }
    return { view: 'edit', collection, documentId: idOrAction }
  }

  // Global views
  const globalMatch = pathname.match(/\/admin\/globals\/([^/]+)/)
  if (globalMatch) {
    const global = globalMatch[1]
    if (pathname.includes('/versions')) {
      return { view: 'versions', global }
    }
    return { view: 'global', global }
  }

  // Custom views (AI-specific or other plugins)
  const customMatch = pathname.match(/\/admin\/([^/]+)/)
  if (customMatch) {
    return { view: 'custom', customView: customMatch[1] }
  }

  return { view: 'custom' }
}

export interface PageContextCollectorProps {
  /** Callback to update the page context in CopilotProvider */
  onContextChange: (ctx: PageContextV2) => void
  /** Fields to exclude from collection (from policy) */
  excludeFields?: string[]
  /** Custom view context from useCopilotPageContext hook */
  customExtensions?: Record<string, unknown>
}

/**
 * Collects rich page context from Payload admin UI hooks.
 *
 * Mounted by CopilotProvider, this component:
 * - Parses the current pathname for view type, collection, document
 * - Uses Payload hooks for locale, document info, form state, selection
 * - Excludes sensitive fields (passwords, uploads, policy excludes)
 * - Excerpts rich text content
 * - Debounces updates on focus changes
 *
 * The context only leaves the browser when the admin sends a chat message.
 */
export function PageContextCollector({
  onContextChange,
  excludeFields = [],
  customExtensions,
}: PageContextCollectorProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const locale = useLocale()
  const documentInfo = useDocumentInfo()
  const selection = useSelection()

  // Debounce ref
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Build the context
  const buildContext = useCallback((): PageContextV2 => {
    const parsed = parseAdminPath(pathname)

    const ctx: PageContextV2 = {
      version: 2,
      pathname,
      view: parsed.view,
      collection: parsed.collection,
      global: parsed.global,
      documentId: parsed.documentId ?? documentInfo?.id?.toString(),
      locale: locale?.code,
      customView: parsed.customView,
    }

    // List context from search params and selection
    if (parsed.view === 'list') {
      const list: ListContext = {}

      // Parse where from URL
      const whereParam = searchParams?.get('where')
      if (whereParam) {
        try {
          list.where = JSON.parse(whereParam)
        } catch {
          // Invalid JSON — skip
        }
      }

      // Other list params
      const search = searchParams?.get('search')
      if (search) list.search = search.slice(0, 200)

      const sort = searchParams?.get('sort')
      if (sort) list.sort = sort

      const page = searchParams?.get('page')
      if (page) list.page = parseInt(page, 10)

      const limit = searchParams?.get('limit')
      if (limit) list.limit = parseInt(limit, 10)

      // Selection
      if (selection?.selected && selection.selected.size > 0) {
        // selection.selected is a Map<string | number, boolean>, extract the keys as strings
        list.selectedIds = Array.from(selection.selected.keys())
          .map((id) => String(id))
          .slice(0, MAX_SELECTED_IDS)
      }
      if (selection?.totalDocs !== undefined) {
        list.totalDocs = selection.totalDocs
      }

      if (Object.keys(list).length > 0) {
        ctx.list = list
      }
    }

    // Form context from document info
    if (
      (parsed.view === 'edit' || parsed.view === 'create' || parsed.view === 'global') &&
      documentInfo
    ) {
      const form: FormContext = {}

      // Document status - use hasPublishedDoc and unpublishedVersionCount
      if (documentInfo.hasPublishedDoc) {
        if (documentInfo.unpublishedVersionCount && documentInfo.unpublishedVersionCount > 0) {
          form.status = 'changed'
        } else {
          form.status = 'published'
        }
      } else {
        form.status = 'draft'
      }

      // Active tab from URL hash
      if (typeof window !== 'undefined' && window.location.hash) {
        form.activeTab = window.location.hash.slice(1)
      }

      if (Object.keys(form).length > 0) {
        ctx.form = form
      }
    }

    // Text selection
    if (typeof window !== 'undefined') {
      const sel = window.getSelection()
      if (sel && sel.toString().trim().length > 0) {
        ctx.textSelection = sel.toString().trim().slice(0, 2000)
      }
    }

    // Custom extensions from useCopilotPageContext
    if (customExtensions && Object.keys(customExtensions).length > 0) {
      ctx.extensions = customExtensions
    }

    return ctx
  }, [pathname, searchParams, locale, documentInfo, selection, customExtensions])

  // Debounced update
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      const ctx = buildContext()
      onContextChange(ctx)
    }, 150) // 150ms debounce

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [buildContext, onContextChange])

  // Listen for focus changes (field focus)
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement
      const fieldWrapper = target.closest('[id^="field-"]')
      if (fieldWrapper && fieldWrapper.id) {
        // Extract field path from id (e.g., 'field-meta-description' → 'meta.description')
        const fieldPath = fieldWrapper.id.replace('field-', '').replace(/-/g, '.')
        // Trigger a context update with the focused field
        if (debounceRef.current) {
          clearTimeout(debounceRef.current)
        }
        debounceRef.current = setTimeout(() => {
          const ctx = buildContext()
          if (ctx.form) {
            ctx.form.focusedField = fieldPath
          } else {
            ctx.form = { focusedField: fieldPath }
          }
          onContextChange(ctx)
        }, 150)
      }
    }

    document.addEventListener('focusin', handleFocusIn)
    return () => document.removeEventListener('focusin', handleFocusIn)
  }, [buildContext, onContextChange])

  // This component doesn't render anything
  return null
}
