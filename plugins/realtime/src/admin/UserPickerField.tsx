'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { stringify as qsStringify } from 'qs-esm'
import type { RelationshipFieldClientProps, Validate } from 'payload'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  useAuth,
  useConfig,
  useDocumentDrawer,
  useField,
  useListDrawer,
  useTranslation,
} from '@payloadcms/ui'
import { resolveAdminLocale } from './constants'

export type UserPickerFieldProps = RelationshipFieldClientProps

interface UserRecord {
  id: string | number
  name?: string | null
  fullName?: string | null
  displayName?: string | null
  firstName?: string | null
  lastName?: string | null
  username?: string | null
  email?: string | null
  phoneNumber?: string | null
  phone?: string | null
  role?: string | null
  [key: string]: unknown
}

interface SearchResponse {
  docs?: UserRecord[]
  totalDocs?: number
  totalPages?: number
  page?: number
  hasNextPage?: boolean
}

const PAGE_SIZE = 15

const CANDIDATE_SEARCH_FIELDS = [
  'name',
  'fullName',
  'displayName',
  'firstName',
  'lastName',
  'username',
  'email',
  'phoneNumber',
  'phone',
  'slug',
] as const

const COPY = {
  en: {
    searchPlaceholder: 'Search by name, email, username, phone, or ID...',
    browseUsers: 'Browse',
    browseTitle: 'Open full searchable users table',
    viewUser: 'View',
    clear: 'Clear',
    searching: 'Searching users...',
    loadingMore: 'Loading more...',
    loadMore: 'Load more users',
    noResults: 'No matching users found.',
    emptyHint: 'Type to filter or click Browse for full table view.',
    fetchError: 'Could not load users. Check permissions or try again.',
    loadingSelected: 'Loading selected user...',
    selectedUnavailable: 'Selected user ID:',
    showingOf: (shown: number, total: number) => `Showing ${shown} of ${total}`,
    idPrefix: 'ID:',
  },
  ar: {
    searchPlaceholder: 'ابحث بالاسم أو البريد أو اسم المستخدم أو الهاتف أو المعرف...',
    browseUsers: 'تصفح',
    browseTitle: 'فتح جدول المستخدمين الكامل القابل للبحث',
    viewUser: 'عرض',
    clear: 'مسح',
    searching: 'جاري البحث عن المستخدمين...',
    loadingMore: 'جاري تحميل المزيد...',
    loadMore: 'تحميل المزيد',
    noResults: 'لم يتم العثور على مستخدمين مطابقين.',
    emptyHint: 'اكتب للتصفية أو انقر على تصفح لعرض الجدول الكامل.',
    fetchError: 'تعذر تحميل المستخدمين. تحقق من الصلاحيات وحاول مجدداً.',
    loadingSelected: 'جاري تحميل بيانات المستخدم المحدد...',
    selectedUnavailable: 'معرف المستخدم المحدد:',
    showingOf: (shown: number, total: number) => `عرض ${shown} من ${total}`,
    idPrefix: 'المعرف:',
  },
}

function extractScalarId(value: unknown): string | number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'string' || typeof value === 'number') return value
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record.id === 'string' || typeof record.id === 'number') {
      return record.id
    }
    if (typeof record.value === 'string' || typeof record.value === 'number') {
      return record.value
    }
  }
  return null
}

function isExactIdCandidate(query: string): boolean {
  return (
    /^[0-9a-fA-F]{24}$/.test(query) ||
    /^\d+$/.test(query) ||
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(query)
  )
}

function getUserDisplayName(user: UserRecord, titleField?: string): string {
  if (titleField && typeof user[titleField] === 'string' && String(user[titleField]).trim()) {
    return String(user[titleField]).trim()
  }
  const full =
    user.name ||
    user.fullName ||
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
    user.username ||
    user.email
  if (typeof full === 'string' && full.trim()) {
    return full.trim()
  }
  return String(user.id)
}

function getUserMetaLine(user: UserRecord, primaryName: string): string {
  const parts: string[] = []
  if (user.email && user.email !== primaryName) {
    parts.push(user.email)
  }
  if (user.username && user.username !== primaryName) {
    parts.push(`@${user.username}`)
  }
  const phone = user.phoneNumber || user.phone
  if (phone && phone !== primaryName) {
    parts.push(phone)
  }
  if (parts.length === 0) {
    parts.push(`#${String(user.id)}`)
  }
  return parts.join(' · ')
}

function getInitials(label: string): string {
  const cleaned = label.replace(/^[@#]/, '').trim()
  if (!cleaned) return '?'
  const words = cleaned.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase()
  }
  return cleaned.slice(0, 2).toUpperCase()
}

function collectTopLevelTextFields(fields: unknown[] | undefined, out: Set<string>): void {
  if (!Array.isArray(fields)) return
  for (const item of fields) {
    if (!item || typeof item !== 'object') continue
    const f = item as {
      name?: string
      type?: string
      fields?: unknown[]
      tabs?: Array<{ name?: string; fields?: unknown[] }>
    }
    if (f.type === 'row' || f.type === 'collapsible') {
      collectTopLevelTextFields(f.fields, out)
      continue
    }
    if (f.type === 'tabs' && Array.isArray(f.tabs)) {
      for (const tab of f.tabs) {
        if (!tab?.name) {
          collectTopLevelTextFields(tab?.fields, out)
        }
      }
      continue
    }
    if (f.name && (f.type === 'text' || f.type === 'email' || f.type === 'textarea')) {
      out.add(f.name)
    }
  }
}

export const UserPickerField: React.FC<UserPickerFieldProps> = (props) => {
  const { field, path: pathFromProps, readOnly, validate } = props
  const { admin, label, localized, relationTo, required } = field

  const targetCollection = Array.isArray(relationTo)
    ? relationTo[0] || 'users'
    : relationTo || 'users'

  const { config, getEntityConfig } = useConfig()
  const { permissions } = useAuth()
  const { i18n } = useTranslation()

  const localeCode = resolveAdminLocale(i18n?.language)
  const isArabic = localeCode.startsWith('ar')
  const t = isArabic ? COPY.ar : COPY.en

  const { customComponents, disabled, path, setValue, showError, value } = useField<unknown>({
    potentiallyStalePath: pathFromProps,
    validate: validate as Validate | undefined,
  })

  const effectiveDisabled = Boolean(readOnly || disabled || admin?.readOnly)
  const selectedId = extractScalarId(value)

  const entityConfig = useMemo(
    () => getEntityConfig({ collectionSlug: targetCollection }),
    [getEntityConfig, targetCollection],
  )

  const useAsTitle = entityConfig?.admin?.useAsTitle
  const collectionApiPath = useMemo(() => {
    const serverURL = config?.serverURL ?? ''
    const apiRoute = config?.routes?.api ?? '/api'
    return `${serverURL}${apiRoute}/${targetCollection}`
  }, [config?.routes?.api, config?.serverURL, targetCollection])

  /**
   * Discover scalar identity fields actually declared on the target collection
   * so REST `where` filters never trigger Payload QueryError on unknown columns.
   */
  const searchableFields = useMemo(() => {
    const availableScalarFields = new Set<string>()
    collectTopLevelTextFields(entityConfig?.fields as unknown[] | undefined, availableScalarFields)

    const discovered: string[] = []
    if (useAsTitle && availableScalarFields.has(useAsTitle)) {
      discovered.push(useAsTitle)
    }
    for (const candidate of CANDIDATE_SEARCH_FIELDS) {
      if (availableScalarFields.has(candidate) && !discovered.includes(candidate)) {
        discovered.push(candidate)
      }
    }
    if (discovered.length === 0 && useAsTitle && useAsTitle !== 'id') {
      discovered.push(useAsTitle)
    }
    return discovered
  }, [entityConfig, useAsTitle])

  const canReadUsers = Boolean(permissions?.collections?.[targetCollection]?.read)

  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(() => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>
      if (obj.id !== undefined && (obj.email || obj.name || obj.username)) {
        return obj as UserRecord
      }
    }
    return null
  })
  const [loadingSelected, setLoadingSelected] = useState(false)

  const [searchText, setSearchText] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const [results, setResults] = useState<UserRecord[]>([])
  const [page, setPage] = useState(1)
  const [totalDocs, setTotalDocs] = useState(0)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchRequestRef = useRef<AbortController | null>(null)

  const [ListDrawer, , { closeDrawer: closeListDrawer, openDrawer: openListDrawer }] =
    useListDrawer({
      collectionSlugs: [targetCollection],
      selectedCollection: targetCollection,
    })

  const [DocumentDrawer, , { openDrawer: openDocumentDrawer }] = useDocumentDrawer({
    id: selectedId ?? undefined,
    collectionSlug: targetCollection,
  })

  // Debounce search query changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchText.trim())
    }, 280)
    return () => window.clearTimeout(timer)
  }, [searchText])

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!isOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [isOpen])

  // Resolve full record for currently selected user ID
  useEffect(() => {
    if (selectedId === null) {
      setSelectedUser(null)
      setLoadingSelected(false)
      return
    }

    if (selectedUser && String(selectedUser.id) === String(selectedId)) {
      return
    }

    const fromResults = results.find((item) => String(item.id) === String(selectedId))
    if (fromResults) {
      setSelectedUser(fromResults)
      return
    }

    const controller = new AbortController()
    setLoadingSelected(true)

    fetch(`${collectionApiPath}/${encodeURIComponent(String(selectedId))}?depth=0`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null
        return (await res.json()) as UserRecord
      })
      .then((doc) => {
        if (!controller.signal.aborted && doc && doc.id !== undefined) {
          setSelectedUser(doc)
        }
      })
      .catch(() => {
        // Fallback card renders the ID cleanly even if lookup fails
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingSelected(false)
        }
      })

    return () => controller.abort()
  }, [collectionApiPath, results, selectedId, selectedUser])

  const fetchUsers = useCallback(
    async (targetPage: number, query: string, append: boolean) => {
      searchRequestRef.current?.abort()
      const controller = new AbortController()
      searchRequestRef.current = controller

      if (append) {
        setIsLoadingMore(true)
      } else {
        setIsLoading(true)
      }
      setFetchError(null)

      const orConditions: Array<Record<string, unknown>> = []
      if (query.length > 0) {
        for (const fieldName of searchableFields) {
          orConditions.push({ [fieldName]: { like: query } })
        }
        if (isExactIdCandidate(query)) {
          orConditions.push({ id: { equals: query } })
        }
      }

      const sortField = searchableFields.includes(useAsTitle || '')
        ? useAsTitle
        : searchableFields[0] || '-createdAt'

      const body = qsStringify(
        {
          depth: 0,
          limit: PAGE_SIZE,
          page: targetPage,
          sort: sortField,
          ...(orConditions.length > 0 ? { where: { or: orConditions } } : {}),
        },
        { addQueryPrefix: false },
      )

      try {
        const res = await fetch(collectionApiPath, {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Payload-HTTP-Method-Override': 'GET',
          },
          body,
        })

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }

        const data = (await res.json()) as SearchResponse
        const docs = Array.isArray(data.docs) ? data.docs : []

        if (!controller.signal.aborted) {
          setResults((prev) => {
            if (!append) return docs
            const existingIds = new Set(prev.map((d) => String(d.id)))
            return [...prev, ...docs.filter((d) => !existingIds.has(String(d.id)))]
          })
          setPage(data.page ?? targetPage)
          setTotalDocs(data.totalDocs ?? docs.length)
          setHasNextPage(Boolean(data.hasNextPage))
          setActiveIndex(-1)
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError' && !controller.signal.aborted) {
          setFetchError(t.fetchError)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
          setIsLoadingMore(false)
        }
      }
    },
    [collectionApiPath, searchableFields, t.fetchError, useAsTitle],
  )

  useEffect(() => {
    if (!isOpen || effectiveDisabled) return
    void fetchUsers(1, debouncedQuery, false)
  }, [debouncedQuery, effectiveDisabled, fetchUsers, isOpen])

  useEffect(() => {
    return () => {
      searchRequestRef.current?.abort()
    }
  }, [])

  const handleSelectUser = useCallback(
    (doc: UserRecord) => {
      setSelectedUser(doc)
      setValue(doc.id)
      setIsOpen(false)
      setSearchText('')
    },
    [setValue],
  )

  const handleClear = useCallback(() => {
    if (effectiveDisabled) return
    setSelectedUser(null)
    setValue(null)
  }, [effectiveDisabled, setValue])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true)
      return
    }
    if (!isOpen) return

    if (e.key === 'Escape') {
      e.preventDefault()
      setIsOpen(false)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : -1))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) =>
        results.length > 0 ? (prev <= 0 ? results.length - 1 : prev - 1) : -1,
      )
      return
    }
    if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault()
      handleSelectUser(results[activeIndex])
    }
  }

  const fieldId = `field-${path.replace(/\./g, '__')}`
  const wrapperClassNames = [
    'field-type',
    'relationship',
    showError ? 'error' : '',
    effectiveDisabled ? 'read-only' : '',
    admin?.className || '',
  ]
    .filter(Boolean)
    .join(' ')

  const wrapperStyle: React.CSSProperties = {
    ...(admin?.width ? { '--field-width': admin.width } : {}),
    ...(admin?.style || {}),
  } as React.CSSProperties

  const selectedDisplayName = selectedUser
    ? getUserDisplayName(selectedUser, useAsTitle)
    : selectedId !== null
      ? String(selectedId)
      : ''

  return (
    <div
      ref={containerRef}
      id={fieldId}
      className={wrapperClassNames}
      style={wrapperStyle}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <RenderCustomComponent
        CustomComponent={customComponents?.Label}
        Fallback={
          <FieldLabel
            as="label"
            htmlFor={`${fieldId}-search`}
            label={label}
            localized={localized}
            path={path}
            required={required}
          />
        }
      />

      <div className="field-type__wrap" style={{ position: 'relative' }}>
        <RenderCustomComponent
          CustomComponent={customComponents?.Error}
          Fallback={<FieldError path={path} showError={showError} />}
        />

        {customComponents?.beforeInput}

        {/* Selected User Card */}
        {selectedId !== null && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.625rem 0.75rem',
              marginBottom: effectiveDisabled ? 0 : '0.5rem',
              borderRadius: 'var(--style-radius-s, 4px)',
              border: '1px solid var(--theme-elevation-150)',
              backgroundColor: 'var(--theme-elevation-50)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 }}>
              <span
                aria-hidden="true"
                style={{
                  width: '2rem',
                  height: '2rem',
                  borderRadius: '9999px',
                  backgroundColor: 'var(--theme-elevation-150)',
                  color: 'var(--theme-elevation-800)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {selectedUser ? getInitials(selectedDisplayName) : '#'}
              </span>

              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      color: 'var(--theme-text)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {loadingSelected && !selectedUser
                      ? t.loadingSelected
                      : selectedDisplayName}
                  </span>

                  {selectedUser?.role && (
                    <span
                      style={{
                        fontSize: '0.6875rem',
                        fontWeight: 500,
                        padding: '0.1rem 0.4rem',
                        borderRadius: '9999px',
                        backgroundColor: 'var(--theme-elevation-150)',
                        color: 'var(--theme-elevation-700)',
                      }}
                    >
                      {String(selectedUser.role)}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--theme-elevation-500)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {selectedUser
                    ? `${getUserMetaLine(selectedUser, selectedDisplayName)} · ${t.idPrefix} ${String(selectedId)}`
                    : `${t.selectedUnavailable} ${String(selectedId)}`}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', flexShrink: 0 }}>
              {canReadUsers && (
                <button
                  type="button"
                  onClick={openDocumentDrawer}
                  style={{
                    padding: '0.3rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    borderRadius: 'var(--style-radius-s, 4px)',
                    border: '1px solid var(--theme-elevation-200)',
                    backgroundColor: 'var(--theme-elevation-0)',
                    color: 'var(--theme-text)',
                    cursor: 'pointer',
                  }}
                >
                  {t.viewUser}
                </button>
              )}

              {!effectiveDisabled && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label={t.clear}
                  style={{
                    padding: '0.3rem 0.6rem',
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    borderRadius: 'var(--style-radius-s, 4px)',
                    border: '1px solid var(--theme-elevation-200)',
                    backgroundColor: 'var(--theme-elevation-0)',
                    color: 'var(--theme-elevation-700)',
                    cursor: 'pointer',
                  }}
                >
                  {t.clear}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Search Combobox + Browse Drawer Trigger */}
        {!effectiveDisabled && (
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.5rem' }}>
              <div
                className="bunyaan-user-picker__control"
                style={{
                  position: 'relative',
                  flex: 1,
                  minWidth: 0,
                  minHeight: '2.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0 0.75rem',
                  borderRadius: 'var(--style-radius-s, 4px)',
                  border: showError
                    ? '1px solid var(--theme-error-500)'
                    : '1px solid var(--theme-elevation-200)',
                  backgroundColor: 'var(--theme-input-bg, var(--theme-elevation-0))',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    color: 'var(--theme-elevation-450)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    flexShrink: 0,
                    pointerEvents: 'none',
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </span>

                <input
                  id={`${fieldId}-search`}
                  className="bunyaan-user-picker__input"
                  type="text"
                  role="combobox"
                  aria-expanded={isOpen}
                  aria-autocomplete="list"
                  aria-controls={`${fieldId}-listbox`}
                  value={searchText}
                  placeholder={t.searchPlaceholder}
                  onFocus={() => setIsOpen(true)}
                  onChange={(e) => {
                    setSearchText(e.target.value)
                    if (!isOpen) setIsOpen(true)
                  }}
                  onKeyDown={handleKeyDown}
                  style={{
                    flex: 1,
                    width: '100%',
                    minWidth: 0,
                    padding: 0,
                    margin: 0,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--theme-text)',
                    fontSize: '0.875rem',
                    lineHeight: 1.4,
                    outline: 'none',
                    boxShadow: 'none',
                  }}
                />

                {searchText && (
                  <button
                    type="button"
                    aria-label={t.clear}
                    onClick={() => setSearchText('')}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--theme-elevation-500)',
                      cursor: 'pointer',
                      padding: '0.15rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                )}
              </div>

              <button
                type="button"
                title={t.browseTitle}
                onClick={openListDrawer}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0 0.875rem',
                  minHeight: '2.5rem',
                  borderRadius: 'var(--style-radius-s, 4px)',
                  border: '1px solid var(--theme-elevation-200)',
                  backgroundColor: 'var(--theme-elevation-50)',
                  color: 'var(--theme-text)',
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>{t.browseUsers}</span>
              </button>
            </div>

            {/* Paginated Dropdown Panel */}
            {isOpen && (
              <div
                id={`${fieldId}-listbox`}
                role="listbox"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  right: 0,
                  zIndex: 30,
                  borderRadius: 'var(--style-radius-s, 4px)',
                  border: '1px solid var(--theme-elevation-200)',
                  backgroundColor: 'var(--theme-elevation-0)',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.14)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                  {isLoading && (
                    <div
                      style={{
                        padding: '0.875rem 1rem',
                        fontSize: '0.8125rem',
                        color: 'var(--theme-elevation-500)',
                      }}
                    >
                      {t.searching}
                    </div>
                  )}

                  {!isLoading && fetchError && (
                    <div
                      style={{
                        padding: '0.875rem 1rem',
                        fontSize: '0.8125rem',
                        color: 'var(--theme-error-500)',
                      }}
                    >
                      {fetchError}
                    </div>
                  )}

                  {!isLoading && !fetchError && results.length === 0 && (
                    <div
                      style={{
                        padding: '0.875rem 1rem',
                        fontSize: '0.8125rem',
                        color: 'var(--theme-elevation-500)',
                      }}
                    >
                      <div>{t.noResults}</div>
                      <div style={{ marginTop: '0.25rem', fontSize: '0.75rem' }}>
                        {t.emptyHint}
                      </div>
                    </div>
                  )}

                  {!isLoading &&
                    !fetchError &&
                    results.map((doc, idx) => {
                      const primaryName = getUserDisplayName(doc, useAsTitle)
                      const meta = getUserMetaLine(doc, primaryName)
                      const isCurrent = selectedId !== null && String(doc.id) === String(selectedId)
                      const isActive = idx === activeIndex

                      return (
                        <button
                          key={String(doc.id)}
                          type="button"
                          role="option"
                          aria-selected={isCurrent}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectUser(doc)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.625rem',
                            padding: '0.55rem 0.75rem',
                            border: 'none',
                            borderBottom: '1px solid var(--theme-elevation-100)',
                            backgroundColor: isActive
                              ? 'var(--theme-elevation-100)'
                              : isCurrent
                                ? 'var(--theme-elevation-50)'
                                : 'transparent',
                            textAlign: isArabic ? 'right' : 'left',
                            cursor: 'pointer',
                            color: 'var(--theme-text)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.625rem',
                              minWidth: 0,
                            }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                width: '1.75rem',
                                height: '1.75rem',
                                borderRadius: '9999px',
                                backgroundColor: 'var(--theme-elevation-150)',
                                color: 'var(--theme-elevation-700)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                flexShrink: 0,
                              }}
                            >
                              {getInitials(primaryName)}
                            </span>

                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.375rem',
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: '0.84rem',
                                    fontWeight: isCurrent ? 600 : 500,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {primaryName}
                                </span>

                                {doc.role && (
                                  <span
                                    style={{
                                      fontSize: '0.6875rem',
                                      padding: '0.05rem 0.375rem',
                                      borderRadius: '9999px',
                                      backgroundColor: 'var(--theme-elevation-150)',
                                      color: 'var(--theme-elevation-600)',
                                    }}
                                  >
                                    {String(doc.role)}
                                  </span>
                                )}
                              </div>

                              <div
                                style={{
                                  fontSize: '0.75rem',
                                  color: 'var(--theme-elevation-500)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {meta}
                              </div>
                            </div>
                          </div>

                          {isCurrent && (
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              style={{ color: 'var(--theme-success-500)', flexShrink: 0 }}
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          )}
                        </button>
                      )
                    })}
                </div>

                {!isLoading && !fetchError && results.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.45rem 0.75rem',
                      borderTop: '1px solid var(--theme-elevation-150)',
                      backgroundColor: 'var(--theme-elevation-50)',
                      fontSize: '0.75rem',
                      color: 'var(--theme-elevation-500)',
                    }}
                  >
                    <span>{t.showingOf(results.length, totalDocs)}</span>

                    {hasNextPage && (
                      <button
                        type="button"
                        disabled={isLoadingMore}
                        onClick={() => void fetchUsers(page + 1, debouncedQuery, true)}
                        style={{
                          padding: '0.2rem 0.55rem',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          borderRadius: 'var(--style-radius-s, 4px)',
                          border: '1px solid var(--theme-elevation-200)',
                          backgroundColor: 'var(--theme-elevation-0)',
                          color: 'var(--theme-text)',
                          cursor: isLoadingMore ? 'wait' : 'pointer',
                        }}
                      >
                        {isLoadingMore ? t.loadingMore : t.loadMore}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {customComponents?.afterInput}
      </div>

      <RenderCustomComponent
        CustomComponent={customComponents?.Description}
        Fallback={<FieldDescription description={admin?.description} path={path} />}
      />

      {!effectiveDisabled && (
        <ListDrawer
          allowCreate={false}
          enableRowSelections={false}
          onSelect={({ doc }) => {
            if (doc && doc.id !== undefined) {
              handleSelectUser(doc as UserRecord)
            }
            closeListDrawer()
          }}
        />
      )}

      {selectedId !== null && canReadUsers && <DocumentDrawer />}
    </div>
  )
}

export default UserPickerField
