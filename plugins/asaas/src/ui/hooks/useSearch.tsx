'use client'

import { useRef, useState } from 'react'
import { performSearchAction } from '@/search/actions/performSearch.action'

export interface HandleSearchOptions {
  /** Whether to overwrite the `query` state with `value` (default: true for direct input handlers; pass false from debounced effects). */
  syncQuery?: boolean
}

export const useSearch = () => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const requestIdRef = useRef(0)

  const handleSearch = async (value: string, locale?: string, options?: HandleSearchOptions) => {
    if (options?.syncQuery !== false) {
      setQuery(value)
    }

    const trimmed = value.trim()
    const currentRequestId = ++requestIdRef.current

    if (!trimmed) {
      setResults([])
      setLoading(false)
      return
    }

    setLoading(true)

    try {
      const res = await performSearchAction({ query: trimmed, limit: 6, locale })
      if (currentRequestId === requestIdRef.current) {
        setResults(res?.docs || [])
      }
    } catch {
      // Fallback to fetch if server action fails
      try {
        const res = await fetch(
          `/api/search?keyword=${encodeURIComponent(trimmed)}&locale=${encodeURIComponent(locale || '')}`,
        )
        const data = await res.json()
        const items = Array.isArray(data) ? data : data?.docs || []
        if (currentRequestId === requestIdRef.current) {
          setResults(items)
        }
      } catch {
        if (currentRequestId === requestIdRef.current) {
          setResults([])
        }
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }

  return {
    query,
    results,
    loading,
    handleSearch,
    setQuery,
    setResults,
  }
}

export default useSearch
