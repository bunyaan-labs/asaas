'use client'

import React, { Suspense, useEffect, useState } from 'react'
import { useRouter as useRouterIcon, useSearchParams } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { performSearchAction } from '@/search/actions/performSearch.action'
import { Loader2 } from 'lucide-react'
import {
  SearchResultsView,
  type SearchResultsViewProps,
} from '@/search/components/SearchResultsView'

export {
  SearchResultsView,
  hasValidMedia,
  type SearchResultsViewProps,
} from '@/search/components/SearchResultsView'
export {
  SearchResultCard,
  SearchCardSkeleton,
  HighlightText,
  getSnippet,
  toSafeString,
  type SearchResultCardProps,
} from '@/search/components/SearchResultCard'

export interface SearchResultsBlockProps {
  id?: string
  pageId?: string
  title?: string | null
  placeholder?: string | null
  heroImage?: any
  searchIn?: string[] | null
  resultsPerPage?: number | null
  showFilters?: boolean | null
  emptyStateText?: string | null
  disableInnerContainer?: boolean
  /** Optional custom presentation component override */
  CustomView?: React.ComponentType<SearchResultsViewProps>
}

// ── Search Results Container / Controller Component ───────────────────────────

const SearchResultsContent: React.FC<SearchResultsBlockProps> = (props) => {
  const {
    id: blockId = '',
    pageId = '',
    title,
    placeholder,
    heroImage,
    searchIn,
    resultsPerPage = 12,
    showFilters = true,
    emptyStateText,
    CustomView,
  } = props

  const router = useRouterIcon()
  const searchParams = useSearchParams()
  const { locale } = useLocale()

  const urlQuery = searchParams?.get('keyword') || searchParams?.get('q') || ''
  const [results, setResults] = useState<any[]>([])
  const [totalDocs, setTotalDocs] = useState(0)
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(Boolean(urlQuery.trim()))
  const [searchedTerm, setSearchedTerm] = useState(urlQuery.trim())
  const [activeTab, setActiveTab] = useState<'all' | string>('all')

  const executeSearch = (termToSearch: string) => {
    const trimmed = termToSearch.trim()

    const params = new URLSearchParams(searchParams ? searchParams.toString() : '')
    if (trimmed) {
      params.set('keyword', trimmed)
      params.delete('q')
    } else {
      params.delete('keyword')
      params.delete('q')
    }
    const newQueryString = params.toString()
    router.replace(newQueryString ? `?${newQueryString}` : window.location.pathname, { scroll: false })

    if (!trimmed) {
      setResults([])
      setTotalDocs(0)
      setHasSearched(false)
      setSearchedTerm('')
      return
    }

    setLoading(true)
    setHasSearched(true)
    setSearchedTerm(trimmed)
    setActiveTab('all')

    performSearchAction({
      query: trimmed,
      limit: resultsPerPage || 12,
      searchIn: searchIn && searchIn.length > 0 ? (searchIn as string[]) : undefined,
      locale,
    })
      .then((res) => {
        setResults(res.docs)
        setTotalDocs(res.totalDocs)
      })
      .finally(() => {
        setLoading(false)
      })
  }

  // Perform search on initial load if keyword is present in URL
  useEffect(() => {
    if (urlQuery.trim()) {
      executeSearch(urlQuery)
    }
  }, [urlQuery])

  const handleClear = () => {
    setResults([])
    setTotalDocs(0)
    setHasSearched(false)
    setSearchedTerm('')
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '')
    params.delete('keyword')
    params.delete('q')
    const newQueryString = params.toString()
    router.replace(newQueryString ? `?${newQueryString}` : window.location.pathname, { scroll: false })
  }

  const ViewComponent = CustomView || SearchResultsView

  return (
    <ViewComponent
      results={results}
      totalDocs={totalDocs}
      loading={loading}
      searchQuery={searchedTerm}
      hasSearched={hasSearched}
      onSearch={executeSearch}
      onClear={handleClear}
      title={title}
      placeholder={placeholder}
      heroImage={heroImage}
      showFilters={showFilters}
      emptyStateText={emptyStateText}
      pageId={pageId}
      blockId={blockId}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    />
  )
}

export const SearchResultsBlock: React.FC<SearchResultsBlockProps> = (props) => {
  return (
    <Suspense
      fallback={
        <div className="container py-24 text-center">
          <Loader2 className="size-8 animate-spin text-primary mx-auto" />
        </div>
      }
    >
      <SearchResultsContent {...props} />
    </Suspense>
  )
}

export default SearchResultsBlock
