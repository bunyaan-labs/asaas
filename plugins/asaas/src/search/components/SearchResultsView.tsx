'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import {
  Search as SearchIcon,
  X,
  Sparkles,
  FolderSearch,
  Loader2,
} from 'lucide-react'
import { SearchResultCard, SearchCardSkeleton } from './SearchResultCard'

export interface SearchResultsViewProps {
  /** Array of search result documents */
  results: any[]
  /** Total matching documents count */
  totalDocs?: number
  /** Loading indicator */
  loading?: boolean
  /** Active search query string */
  searchQuery?: string
  /** Whether a search has already been executed */
  hasSearched?: boolean
  /** Callback when user submits a new search */
  onSearch?: (query: string) => void
  /** Callback when user clears search */
  onClear?: () => void
  /** Custom title for search page */
  title?: string | null
  /** Custom placeholder for input */
  placeholder?: string | null
  /** Hero banner image configured in admin panel */
  heroImage?: any
  /** Whether to show collection filter tabs */
  showFilters?: boolean | null
  /** Custom empty state text */
  emptyStateText?: string | null
  /** Page ID for frontend editor */
  pageId?: string
  /** Block ID for frontend editor */
  blockId?: string
  /** Currently active filter tab */
  activeTab?: string
  /** Tab change callback */
  onTabChange?: (tab: string) => void
  /** Custom render function for each result card */
  renderCard?: (item: any, index: number) => React.ReactNode
  /** Custom render function for empty state */
  renderEmptyState?: () => React.ReactNode
  /** Additional container styling */
  className?: string
  /** Whether to hide the search hero header */
  disableHeroBanner?: boolean
}

/**
 * Helper to check whether an admin actually provided a valid image.
 * Returns false if media is empty, undefined, null, or an empty object.
 */
export function hasValidMedia(media: any): boolean {
  if (!media) return false
  if (typeof media === 'string') return media.trim().length > 0
  if (typeof media === 'number') return true
  if (typeof media === 'object') {
    if (typeof media.url === 'string' && media.url.trim().length > 0) return true
    if (typeof media.filename === 'string' && media.filename.trim().length > 0) return true
    if (media.id && (typeof media.id === 'string' ? media.id.trim().length > 0 : Boolean(media.id))) return true
    if (media.image !== undefined && media.image !== null) return hasValidMedia(media.image)
    if (media.imageGroup !== undefined && media.imageGroup !== null) {
      return hasValidMedia(media.imageGroup.image || media.imageGroup)
    }
  }
  return false
}

/**
 * Pure presentation component for displaying search results.
 * Fully decoupled from the search logic, receiving results and states as props.
 *
 * Can be used in any custom search page, modal, or custom block.
 *
 * @example
 * // In any custom page:
 * import { SearchResultsView } from '@/search'
 *
 * export default function CustomSearchPage() {
 *   const [results, setResults] = useState([])
 *   return (
 *     <SearchResultsView
 *       results={results}
 *       totalDocs={results.length}
 *       onSearch={(q) => fetchMyResults(q)}
 *     />
 *   )
 * }
 */
export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  results = [],
  totalDocs = 0,
  loading = false,
  searchQuery = '',
  hasSearched = Boolean(searchQuery.trim()),
  onSearch,
  onClear,
  title,
  placeholder,
  heroImage,
  showFilters = true,
  emptyStateText,
  pageId = '',
  blockId = '',
  activeTab: controlledActiveTab,
  onTabChange,
  renderCard,
  renderEmptyState,
  className = '',
  disableHeroBanner = false,
}) => {
  const { dir, locale, t } = useLocale()
  const isArabic = dir === 'rtl' || locale === 'ar'
  const { canEdit, editModeActive } = useFrontendEdit()

  const [inputVal, setInputVal] = useState(searchQuery)
  const [internalTab, setInternalTab] = useState<'all' | string>('all')

  const currentTab = controlledActiveTab !== undefined ? controlledActiveTab : internalTab

  useEffect(() => {
    setInputVal(searchQuery)
  }, [searchQuery])

  const handleTabChange = (tab: string) => {
    if (onTabChange) {
      onTabChange(tab)
    } else {
      setInternalTab(tab)
    }
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSearch?.(inputVal)
  }

  const handleReset = () => {
    setInputVal('')
    if (onClear) {
      onClear()
    } else {
      onSearch?.('')
    }
  }

  // Filter results by selected category tab
  const filteredResults = useMemo(() => {
    if (currentTab === 'all') return results
    return results.filter((item) => (item.relationTo || item.doc?.relationTo) === currentTab)
  }, [results, currentTab])

  // Compute available tabs from results
  const tabs = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of results) {
      const rel = item.relationTo || item.doc?.relationTo || 'pages'
      counts[rel] = (counts[rel] || 0) + 1
    }

    const collectionOrder = ['pages', 'posts', 'products', 'services']
    const foundKeys = Object.keys(counts)
    const allKeys = Array.from(new Set([...collectionOrder.filter((k) => counts[k] !== undefined), ...foundKeys]))

    return allKeys.map((key) => ({
      key,
      count: counts[key] || 0,
      label:
        key === 'pages'
          ? t('search.pages')
          : key === 'posts'
            ? t('search.posts')
            : key === 'products'
              ? t('search.products')
              : key === 'services'
                ? t('search.services')
                : key,
    }))
  }, [results, t])

  const quickSearches = [
    t('search.aboutUs'),
    t('search.contact'),
    t('search.services'),
    t('search.products'),
  ]

  const displayTitle = title || t('search.resultsTitle')
  const displayPlaceholder = placeholder || t('search.placeholder')

  return (
    <div className={`w-full pb-24 ${className}`} dir={dir}>
      {/* ── Search Hero Banner ──────────────────────────────────────────────── */}
      {!disableHeroBanner && (
        <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 via-background to-background pt-10 sm:pt-16 pb-12 border-b border-border/50">
          <div className="container mx-auto px-4 max-w-4xl">
            {(hasValidMedia(heroImage) || (canEdit && editModeActive && pageId && blockId)) && (
              <div className="relative mb-8 overflow-hidden rounded-3xl max-h-[360px] shadow-sm">
                <MediaRenderer
                  src={hasValidMedia(heroImage) ? heroImage : null}
                  fit="cover"
                  className="w-full aspect-[21/9] object-cover"
                  editable={
                    pageId && blockId
                      ? {
                          pageId,
                          blockId,
                          field: 'heroImage',
                          locale,
                          collection: 'page-media',
                        }
                      : undefined
                  }
                />
              </div>
            )}

            <div className="text-center space-y-4">
              {pageId && blockId ? (
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  <EditableText
                    value={title ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="title"
                    locale={locale}
                    placeholder={t('search.resultsTitle')}
                  />
                </h1>
              ) : (
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  {displayTitle}
                </h1>
              )}

              <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
                {t('search.subtitle')}
              </p>

              {/* Enhanced Search Input Form */}
              <form onSubmit={handleFormSubmit} className="relative max-w-2xl mx-auto mt-6">
                <div className="relative flex items-center rounded-2xl border-2 border-border/80 bg-background p-1.5 shadow-lg transition-all focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
                  <div className="ps-3 text-muted-foreground flex items-center pointer-events-none">
                    <SearchIcon className="size-5" />
                  </div>

                  <input
                    type="text"
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    placeholder={displayPlaceholder}
                    className="w-full h-11 bg-transparent px-3 text-base sm:text-lg border-none outline-none text-foreground placeholder:text-muted-foreground"
                  />

                  {inputVal && (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="p-1.5 me-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                      aria-label={t('search.clear')}
                    >
                      <X className="size-4" />
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !inputVal.trim()}
                    className="h-10 px-5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all flex items-center gap-2 shadow-xs shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <SearchIcon className="size-4" />
                    )}
                    <span>{t('common.search')}</span>
                  </button>
                </div>

                {/* Quick suggestion pills */}
                {canEdit && editModeActive && pageId && blockId && (
                  <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <span>{isArabic ? 'نص حقل البحث:' : 'Search placeholder:'}</span>
                    <EditableText
                      value={placeholder ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field="placeholder"
                      locale={locale}
                      placeholder={t('search.placeholder')}
                    />
                  </div>
                )}

                {!hasSearched && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Sparkles className="size-3 text-primary" />
                      {t('search.suggested')}
                    </span>
                    {quickSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setInputVal(term)
                          onSearch?.(term)
                        }}
                        className="px-3 py-1 rounded-full bg-background border border-border/80 text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all shadow-xs cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </div>
        </section>
      )}

      {/* ── Results & Filter Section ────────────────────────────────────────── */}
      <section className="container mx-auto px-4 mt-8">
        {hasSearched ? (
          <div>
            {/* Search Meta Bar & Filter Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/60 mb-8">
              <div>
                <p className="text-base font-semibold text-foreground">
                  {totalDocs}{' '}
                  {totalDocs === 1
                    ? t('search.resultFound')
                    : t('search.resultsFound')}{' '}
                  {searchQuery && (
                    <span className="text-primary font-bold">
                      &ldquo;{searchQuery}&rdquo;
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t('search.matchingMeta')}
                </p>
              </div>

              {/* Type Filter Pills */}
              {showFilters && tabs.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/60">
                  <button
                    type="button"
                    onClick={() => handleTabChange('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      currentTab === 'all'
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t('common.all')} ({totalDocs})
                  </button>
                  {tabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleTabChange(tab.key)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        currentTab === tab.key
                          ? 'bg-background text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Results Grid / Loading Skeletons */}
            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <SearchCardSkeleton />
                <SearchCardSkeleton />
                <SearchCardSkeleton />
              </div>
            ) : filteredResults.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredResults.map((item, index) =>
                  renderCard ? (
                    renderCard(item, index)
                  ) : (
                    <SearchResultCard
                      key={item.id || item.slug || index}
                      item={item}
                      dir={dir}
                      isArabic={isArabic}
                      searchQuery={searchQuery}
                    />
                  ),
                )}
              </div>
            ) : renderEmptyState ? (
              renderEmptyState()
            ) : (
              /* Empty Results State */
              <div className="py-20 text-center max-w-md mx-auto space-y-4">
                <div className="size-16 rounded-2xl bg-muted/80 text-muted-foreground flex items-center justify-center mx-auto border border-border">
                  <FolderSearch className="size-8" />
                </div>
                <h3 className="text-xl font-bold text-foreground">
                  <EditableText
                    value={emptyStateText ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="emptyStateText"
                    locale={locale}
                    placeholder={t('search.noResultsTitle')}
                  />
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t('search.noResultsSubtitle')}
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t('search.resetSearch')}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Initial Empty Prompt (No Query) */
          <div className="py-20 text-center max-w-md mx-auto space-y-4">
            <div className="size-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <SearchIcon className="size-8" />
            </div>
            <h3 className="text-xl font-bold text-foreground">
              {t('search.startSearchingTitle')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('search.startSearchingSubtitle')}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}

export default SearchResultsView

