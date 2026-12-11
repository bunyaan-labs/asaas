'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  FileText,
  BookOpen,
  Package,
  Calendar,
  Layers,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from 'lucide-react'
import { CMSLink, useSearch, useDebounce } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { extractTitleForLocale } from '../utils/extractTitleForLocale'

export interface SiteSearchProps {
  placeholder?: string
  isRTL?: boolean
  variant?: 'desktop' | 'mobile' | 'default'
  className?: string
  containerClassName?: string
  inputClassName?: string
  onResultClick?: () => void
  onSearchSubmit?: (query: string) => void
  searchSlug?: string
  showDropdown?: boolean
}

/**
 * Standalone, decoupled Search Component.
 *
 * Can be embedded anywhere (Header, Custom Header, Sidebar, Hero, Floating Search, etc.)
 * without being coupled to the default header.
 *
 * @example
 * // In any custom header:
 * import { SiteSearch } from '@/search'
 * // or: import { SiteSearch } from '@bunyaan/payload-asaas'
 *
 * export function MyCustomHeader() {
 *   return (
 *     <header className="my-custom-header">
 *       <SiteSearch placeholder="Search site..." />
 *     </header>
 *   )
 * }
 */
export const SiteSearch: React.FC<SiteSearchProps> = ({
  placeholder,
  isRTL,
  variant = 'desktop',
  className = '',
  containerClassName = '',
  inputClassName = '',
  onResultClick,
  onSearchSubmit,
  searchSlug: customSearchSlug,
  showDropdown = true,
}) => {
  const router = useRouter()
  const { settings } = useAppSettings()
  const searchSlug = customSearchSlug || settings?.searchSlug || 'search'

  const { query, results, handleSearch, setQuery, loading } = useSearch()
  const debouncedQuery = useDebounce(query, 250)

  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const lastFetchedKeyRef = useRef<string>('')
  const [open, setOpen] = useState(false)
  const { dir, locale, t } = useLocale()
  const isArabic = isRTL ?? (dir === 'rtl' || locale === 'ar')
  const ArrowIcon = isArabic ? ArrowLeft : ArrowRight

  const onSearch = () => {
    const trimmed = query.trim()
    if (!trimmed) return

    setOpen(false)
    setQuery('')
    onResultClick?.()
    onSearchSubmit?.(trimmed)
    router.push(`/${searchSlug}?keyword=${encodeURIComponent(trimmed)}`)
  }

  // Fetch live suggestions on debounced typing
  useEffect(() => {
    if (!showDropdown) return

    const trimmed = debouncedQuery.trim()
    if (!trimmed) {
      lastFetchedKeyRef.current = ''
      setOpen(false)
      return
    }

    const fetchKey = `${locale || ''}:${trimmed}`
    if (lastFetchedKeyRef.current === fetchKey) {
      return
    }
    lastFetchedKeyRef.current = fetchKey

    let cancelled = false
    handleSearch(trimmed, locale, { syncQuery: false }).then(() => {
      if (!cancelled) {
        setOpen(true)
      }
    })

    return () => {
      cancelled = true
    }
  }, [debouncedQuery, locale, showDropdown])

  // Close dropdown on click outside
  useEffect(() => {
    if (!showDropdown) return

    const handleClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current) return
      if (!wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showDropdown])

  const getTypeBadge = (relationTo?: string) => {
    switch (relationTo) {
      case 'pages':
        return { label: t('search.page'), Icon: FileText, color: 'text-blue-500 bg-blue-500/10' }
      case 'posts':
        return { label: t('search.post'), Icon: BookOpen, color: 'text-emerald-500 bg-emerald-500/10' }
      case 'products':
        return { label: t('search.product'), Icon: Package, color: 'text-amber-500 bg-amber-500/10' }
      case 'services':
        return { label: t('search.service'), Icon: Calendar, color: 'text-purple-500 bg-purple-500/10' }
      default:
        return { label: t('search.item'), Icon: Layers, color: 'text-muted-foreground bg-muted' }
    }
  }

  const defaultPlaceholder = placeholder || t('search.inputPlaceholder')

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSearch()
        }}
        className="w-full"
      >
        <div
          className={`flex items-center gap-2 px-2.5 h-8 w-full rounded-lg border border-border bg-background text-foreground transition-all focus-within:ring-2 focus-within:ring-primary/20 ${containerClassName}`}
        >
          <button
            type="submit"
            aria-label={t('common.search')}
            className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer p-0 bg-transparent border-none flex items-center justify-center transition-colors"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            ) : (
              <Search className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (showDropdown && query.trim() && results.length > 0) setOpen(true)
            }}
            placeholder={defaultPlaceholder}
            className={`w-full h-full text-base md:text-sm bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground ${
              isArabic ? 'text-right' : 'text-left'
            } ${inputClassName}`}
          />

          {variant === 'mobile' ? (
            <button
              type="submit"
              disabled={!query.trim()}
              className="px-2 py-0.5 text-xs font-semibold bg-primary text-primary-foreground rounded-md hover:opacity-90 transition-all disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {t('common.search')}
            </button>
          ) : (
            query.trim() && (
              <button
                type="submit"
                className="text-xs text-primary font-medium hover:underline shrink-0 px-1 cursor-pointer"
              >
                {t('common.search')}
              </button>
            )
          )}
        </div>
      </form>

      {/* Live Suggestions Dropdown */}
      {showDropdown && open && query.trim() && (
        <div
          className={`${
            variant === 'desktop' ? 'absolute top-full mt-2 left-0 w-full min-w-[280px] z-50' : 'mt-2'
          }`}
        >
          <div className="bg-popover text-popover-foreground border border-border rounded-xl shadow-xl p-1.5 flex flex-col gap-1 max-h-72 overflow-y-auto">
            {results.length > 0 ? (
              <>
                <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {t('search.suggestionsTitle')}
                </div>

                {results.map((item) => {
                  const relationTo = item.relationTo || item.doc?.relationTo || 'pages'
                  const slug = item.slug || ''
                  const itemUrl =
                    item.href ||
                    (relationTo === 'pages'
                      ? slug === 'home'
                        ? '/'
                        : `/${slug}`
                      : `/${relationTo}/${slug}`)
                  const badge = getTypeBadge(relationTo)

                  return (
                    <div
                      key={item.id || item.slug}
                      onClick={() => {
                        setOpen(false)
                        setQuery('')
                      }}
                    >
                      <CMSLink
                        url={itemUrl}
                        className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted/80 transition-colors text-sm"
                        onClick={() => {
                          setOpen(false)
                          setQuery('')
                          onResultClick?.()
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <badge.Icon className={`size-3.5 shrink-0 ${badge.color.split(' ')[0]}`} />
                          <span className="truncate font-medium text-foreground group-hover:text-primary transition-colors">
                            {extractTitleForLocale(item, locale) || item.title}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md shrink-0 ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                      </CMSLink>
                    </div>
                  )
                })}

                <div className="border-t border-border/60 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={onSearch}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:bg-primary/5 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <span>
                      {t('search.viewAllResults')} &ldquo;{query.trim()}&rdquo;
                    </span>
                    <ArrowIcon className="size-3" />
                  </button>
                </div>
              </>
            ) : !loading ? (
              <div className="text-xs px-3 py-3 text-muted-foreground text-center">
                {t('search.noSuggestions')}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>{t('search.searching')}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default SiteSearch

