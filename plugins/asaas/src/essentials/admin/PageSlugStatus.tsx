'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { useField, useFormFields, useTranslation } from '@payloadcms/ui'

export interface PageSummary {
  id: string
  slug: string
  title?: string
}

export interface PageTemplateSummary {
  id: string
  collectionSlug: string
  title?: string
  isDefault?: boolean
}

/**
 * Settings page-slug fields whose CMS page lives under `/${accountSlug}/<subpath>`.
 */
export const ACCOUNT_SUBPATH_FIELDS = new Set([
  'ordersSlug',
  'addressesSlug',
  'notificationsSlug',
  'securitySlug',
  'bookingsSlug',
  'favouritesSlug',
  'reviewsSlug',
])

/**
 * Settings prefix fields backed by `page-templates` instead of static `pages` collection docs.
 */
export const TEMPLATE_PREFIX_FIELDS: Record<string, string> = {
  publicProfileSlug: 'users',
}

export function normalizePageSlugValue(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/^\/+/, '').replace(/\/+$/, '')
}

/**
 * Returns candidate CMS page slugs in lookup priority order.
 * For account sub-path fields (`addressesSlug`, `notificationsSlug`, `securitySlug`, `reviewsSlug`, etc.),
 * checks `${accountBase}/${subpath}` before falling back to an exact match.
 */
export function resolveCandidatePageSlugs({
  fieldPath,
  value,
  accountSlug,
}: {
  fieldPath?: string
  value: unknown
  accountSlug?: unknown
}): string[] {
  const normalizedSlug = normalizePageSlugValue(value)
  if (!normalizedSlug) return []

  const fieldName = (fieldPath || '').split('.').pop() || ''
  if (ACCOUNT_SUBPATH_FIELDS.has(fieldName)) {
    const accountBase = normalizePageSlugValue(accountSlug) || 'my-account'
    const prefixedPrefix = `${accountBase.toLowerCase()}/`
    if (normalizedSlug.toLowerCase().startsWith(prefixedPrefix)) {
      return [normalizedSlug]
    }
    return [`${accountBase}/${normalizedSlug}`, normalizedSlug]
  }

  return [normalizedSlug]
}

export function matchPageForSlug(
  pages: PageSummary[] | null | undefined,
  options: {
    fieldPath?: string
    value: unknown
    accountSlug?: unknown
  },
): PageSummary | null {
  if (!pages || pages.length === 0) return null
  const candidates = resolveCandidatePageSlugs(options)
  for (const candidate of candidates) {
    const lower = candidate.toLowerCase()
    const match = pages.find((p) => p.slug.toLowerCase() === lower)
    if (match) return match
  }
  return null
}

export function matchPageTemplateForSlug(
  templates: PageTemplateSummary[] | null | undefined,
  fieldPath?: string,
): PageTemplateSummary | null {
  const fieldName = (fieldPath || '').split('.').pop() || ''
  const targetCollection = TEMPLATE_PREFIX_FIELDS[fieldName]
  if (!targetCollection || !templates || templates.length === 0) return null
  const matching = templates.filter(
    (tpl) => tpl.collectionSlug.toLowerCase() === targetCollection.toLowerCase(),
  )
  if (matching.length === 0) return null
  return matching.find((tpl) => Boolean(tpl.isDefault)) || matching[0]
}

let cachedPages: PageSummary[] | null = null
let fetchInFlight: Promise<PageSummary[]> | null = null
const subscribers = new Set<(pages: PageSummary[]) => void>()

let cachedTemplates: PageTemplateSummary[] | null = null
let fetchTemplatesInFlight: Promise<PageTemplateSummary[]> | null = null
const templateSubscribers = new Set<(templates: PageTemplateSummary[]) => void>()

export function fetchPageTemplatesCollection(): Promise<PageTemplateSummary[]> {
  if (fetchTemplatesInFlight) return fetchTemplatesInFlight

  fetchTemplatesInFlight = fetch(
    '/api/page-templates?limit=200&depth=0&select%5BcollectionSlug%5D=true&select%5Btitle%5D=true&select%5BisDefault%5D=true',
    {
      credentials: 'same-origin',
    },
  )
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    .then((data) => {
      const docs = data?.docs || []
      const templates: PageTemplateSummary[] = docs.map((doc: any) => {
        let titleStr = ''
        if (typeof doc.title === 'string') {
          titleStr = doc.title
        } else if (doc.title && typeof doc.title === 'object') {
          titleStr = doc.title.en || doc.title.ar || Object.values(doc.title)[0] || ''
        }
        return {
          id: String(doc.id),
          collectionSlug: String(doc.collectionSlug || '').trim(),
          title: titleStr,
          isDefault: Boolean(doc.isDefault),
        }
      })
      cachedTemplates = templates
      templateSubscribers.forEach((cb) => cb(templates))
      return templates
    })
    .catch((err) => {
      console.warn(
        '[PageSlugStatus] Could not fetch page-templates collection for prefix verification:',
        err,
      )
      return cachedTemplates || []
    })
    .finally(() => {
      fetchTemplatesInFlight = null
    })

  return fetchTemplatesInFlight
}

export function fetchPagesCollection(): Promise<PageSummary[]> {
  if (fetchInFlight) return fetchInFlight

  fetchInFlight = fetch(
    '/api/pages?limit=1000&depth=0&select%5Bslug%5D=true&select%5Btitle%5D=true',
    {
      credentials: 'same-origin',
    },
  )
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    .then((data) => {
      const docs = data?.docs || []
      const pages: PageSummary[] = docs.map((doc: any) => {
        let titleStr = ''
        if (typeof doc.title === 'string') {
          titleStr = doc.title
        } else if (doc.title && typeof doc.title === 'object') {
          titleStr = doc.title.en || doc.title.ar || Object.values(doc.title)[0] || ''
        }
        return {
          id: String(doc.id),
          slug: String(doc.slug || '').trim(),
          title: titleStr,
        }
      })
      cachedPages = pages
      subscribers.forEach((cb) => cb(pages))
      return pages
    })
    .catch((err) => {
      console.warn('[PageSlugStatus] Could not fetch pages collection for slug verification:', err)
      return cachedPages || []
    })
    .finally(() => {
      fetchInFlight = null
    })

  return fetchInFlight
}

export function invalidatePagesCache(): Promise<PageSummary[]> {
  cachedPages = null
  fetchInFlight = null
  cachedTemplates = null
  fetchTemplatesInFlight = null
  void fetchPageTemplatesCollection()
  return fetchPagesCollection()
}

export interface PageSlugStatusProps {
  path?: string
  readOnly?: boolean
}

export const PageSlugStatus: React.FC<PageSlugStatusProps> = ({ path, readOnly }) => {
  const fieldPath = path || ''
  const fieldName = fieldPath.split('.').pop() || ''
  const templateCollectionTarget = TEMPLATE_PREFIX_FIELDS[fieldName] || null
  const { value } = useField<string>({ path: fieldPath })
  const accountSlugValue = useFormFields(([fields]) => {
    const prefix = fieldPath.includes('.')
      ? `${fieldPath.slice(0, fieldPath.lastIndexOf('.'))}.`
      : ''
    const field = (prefix ? fields?.[`${prefix}accountSlug`] : undefined) ?? fields?.accountSlug
    return typeof field?.value === 'string' ? field.value : undefined
  })
  const { i18n: payloadI18n } = useTranslation()

  const [pages, setPages] = useState<PageSummary[] | null>(cachedPages)
  const [templates, setTemplates] = useState<PageTemplateSummary[] | null>(cachedTemplates)
  const [loading, setLoading] = useState<boolean>(
    templateCollectionTarget ? !cachedTemplates : !cachedPages,
  )

  const isArabic =
    payloadI18n?.language === 'ar' ||
    (typeof document !== 'undefined' &&
      (document.documentElement.lang?.startsWith('ar') || document.documentElement.dir === 'rtl'))

  useEffect(() => {
    if (templateCollectionTarget) {
      const handleTemplateUpdate = (updatedTemplates: PageTemplateSummary[]) => {
        setTemplates(updatedTemplates)
        setLoading(false)
      }
      templateSubscribers.add(handleTemplateUpdate)

      if (!cachedTemplates) {
        setLoading(true)
        fetchPageTemplatesCollection().then((tpls) => {
          setTemplates(tpls)
          setLoading(false)
        })
      } else {
        setTemplates(cachedTemplates)
        setLoading(false)
      }

      return () => {
        templateSubscribers.delete(handleTemplateUpdate)
      }
    }

    const handleUpdate = (updatedPages: PageSummary[]) => {
      setPages(updatedPages)
      setLoading(false)
    }

    subscribers.add(handleUpdate)

    if (!cachedPages) {
      setLoading(true)
      fetchPagesCollection().then((p) => {
        setPages(p)
        setLoading(false)
      })
    } else {
      setPages(cachedPages)
      setLoading(false)
    }

    return () => {
      subscribers.delete(handleUpdate)
    }
  }, [templateCollectionTarget])

  const normalizedSlug = useMemo(() => normalizePageSlugValue(value), [value])

  const isEmpty = normalizedSlug.length === 0

  const matchedPage = useMemo(() => {
    if (templateCollectionTarget || !pages || isEmpty) return null
    return matchPageForSlug(pages, {
      fieldPath,
      value,
      accountSlug: accountSlugValue,
    })
  }, [templateCollectionTarget, pages, isEmpty, fieldPath, value, accountSlugValue])

  const matchedTemplate = useMemo(() => {
    if (!templateCollectionTarget || !templates || isEmpty) return null
    return matchPageTemplateForSlug(templates, fieldPath)
  }, [templateCollectionTarget, templates, isEmpty, fieldPath])

  const exists = templateCollectionTarget ? Boolean(matchedTemplate) : Boolean(matchedPage)

  const labels = {
    pageExists: templateCollectionTarget
      ? isArabic
        ? 'قالب الصفحة موجود'
        : 'page template exists'
      : isArabic
        ? 'الصفحة موجودة'
        : 'page exists',
    pageNotFound: templateCollectionTarget
      ? isArabic
        ? `لم يتم العثور على قالب للمجموعة "${templateCollectionTarget}" في قوالب الصفحات`
        : `no template found for "${templateCollectionTarget}" in page-templates collection`
      : isArabic
        ? 'لم يتم العثور على أي صفحة بهذا الرابط في مجموعة الصفحات'
        : 'no pages found with this slug in pages collection',
    emptySlug: isArabic ? 'يرجى إدخال رابط الصفحة' : 'Please enter a slug',
    checking: isArabic ? 'جاري التحقق من الصفحة...' : 'Checking page...',
    editPage: templateCollectionTarget
      ? isArabic
        ? 'تعديل القالب ↗'
        : 'Edit template ↗'
      : isArabic
        ? 'تعديل الصفحة ↗'
        : 'Edit page ↗',
    createPage: templateCollectionTarget
      ? isArabic
        ? '+ إنشاء قالب ↗'
        : '+ Create template ↗'
      : isArabic
        ? '+ إنشاء صفحة ↗'
        : '+ Create page ↗',
    refresh: isArabic ? 'إعادة فحص الصفحات' : 'Refresh pages status',
  }

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        marginTop: '0.25rem',
      }}
    >
      {/* Floating Checkmark / Cross Icon positioned inside the text input on the trailing edge */}
      <div
        style={{
          position: 'absolute',
          top: '-2.35rem',
          right: isArabic ? 'auto' : '0.75rem',
          left: isArabic ? '0.75rem' : 'auto',
          height: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 2,
        }}
        title={
          loading
            ? labels.checking
            : exists
              ? labels.pageExists
              : isEmpty
                ? labels.emptySlug
                : labels.pageNotFound
        }
      >
        {loading ? (
          <span
            style={{
              display: 'inline-block',
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              border: '2px solid rgba(156, 163, 175, 0.4)',
              borderTopColor: '#3b82f6',
              animation: 'spin 0.8s linear infinite',
            }}
          />
        ) : isEmpty ? (
          <span style={{ color: '#9ca3af', fontSize: '13px' }}>—</span>
        ) : exists ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 'bold',
              boxShadow: '0 1px 3px rgba(16, 185, 129, 0.35)',
            }}
          >
            ✓
          </span>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: '#ef4444',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 'bold',
              boxShadow: '0 1px 3px rgba(239, 68, 68, 0.35)',
            }}
          >
            ✕
          </span>
        )}
      </div>

      {/* Confirmation / Error Status Banner underneath the input */}
      <div
        style={{
          padding: '0.4rem 0.65rem',
          borderRadius: '6px',
          fontSize: '0.8125rem',
          lineHeight: 1.4,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          background: isEmpty
            ? 'var(--theme-elevation-50, rgba(156, 163, 175, 0.08))'
            : exists
              ? 'rgba(16, 185, 129, 0.09)'
              : 'rgba(239, 68, 68, 0.09)',
          border: `1px solid ${
            isEmpty
              ? 'var(--theme-elevation-150, rgba(156, 163, 175, 0.2))'
              : exists
                ? 'rgba(16, 185, 129, 0.3)'
                : 'rgba(239, 68, 68, 0.3)'
          }`,
          transition: 'all 0.2s ease',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            minWidth: 0,
            flex: '1 1 auto',
          }}
        >
          {/* Status badge */}
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              backgroundColor: isEmpty ? '#9ca3af' : exists ? '#10b981' : '#ef4444',
              color: '#ffffff',
              fontSize: '10px',
              fontWeight: 'bold',
              flexShrink: 0,
            }}
          >
            {loading ? '…' : isEmpty ? '!' : exists ? '✓' : '✕'}
          </span>

          {/* Text Message */}
          <span
            style={{
              color: isEmpty
                ? 'var(--theme-elevation-600, #6b7280)'
                : exists
                  ? 'var(--theme-success-600, #059669)'
                  : 'var(--theme-error-600, #dc2626)',
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {loading
              ? labels.checking
              : isEmpty
                ? labels.emptySlug
                : exists
                  ? `${labels.pageExists}${
                      matchedTemplate?.title
                        ? ` ("${matchedTemplate.title}" — ${matchedTemplate.collectionSlug})`
                        : matchedPage?.title
                          ? ` ("${matchedPage.title}")`
                          : ''
                    }${
                      matchedPage?.slug &&
                      matchedPage.slug.toLowerCase() !== normalizedSlug.toLowerCase()
                        ? ` — /${matchedPage.slug}`
                        : ''
                    }`
                  : labels.pageNotFound}
          </span>
        </div>

        {/* Action Link & Refresh */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexShrink: 0,
          }}
        >
          {exists && (matchedTemplate?.id || matchedPage?.id) && (
            <a
              href={
                templateCollectionTarget && matchedTemplate?.id
                  ? `/admin/collections/page-templates/${matchedTemplate.id}`
                  : `/admin/collections/pages/${matchedPage?.id}`
              }
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--theme-primary-500, #3b82f6)',
                fontSize: '0.75rem',
                fontWeight: 600,
                textDecoration: 'none',
                padding: '0.15rem 0.4rem',
                borderRadius: '4px',
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
              }}
            >
              {labels.editPage}
            </a>
          )}

          {!exists && !isEmpty && !loading && (
            <a
              href={
                templateCollectionTarget
                  ? `/admin/collections/page-templates/create`
                  : `/admin/collections/pages/create`
              }
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--theme-error-600, #dc2626)',
                fontSize: '0.75rem',
                fontWeight: 600,
                textDecoration: 'underline',
                padding: '0.15rem 0.4rem',
                borderRadius: '4px',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
              }}
            >
              {labels.createPage}
            </a>
          )}

          <button
            type="button"
            onClick={() => invalidatePagesCache()}
            title={labels.refresh}
            aria-label={labels.refresh}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '2px 4px',
              color: 'var(--theme-elevation-500, #6b7280)',
              fontSize: '12px',
              lineHeight: 1,
              opacity: 0.7,
              transition: 'opacity 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
          >
            ↻
          </button>
        </div>
      </div>
    </div>
  )
}

export default PageSlugStatus
