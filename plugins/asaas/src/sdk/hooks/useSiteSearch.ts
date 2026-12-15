'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { asaasClient } from '../client/createAsaasClient'

export interface UseSiteSearchOptions {
  limit?: number
  searchIn?: string[]
  debounceMs?: number
  initialQuery?: string
}

/**
 * Headless debounced site search hook backed by `performSearchAction`.
 */
export function useSiteSearch(options?: UseSiteSearchOptions) {
  const { limit = 12, searchIn, debounceMs = 250, initialQuery = '' } = options ?? {}
  const { locale } = useLocale()

  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<any[]>([])
  const [totalDocs, setTotalDocs] = useState(0)
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const activeRequestRef = useRef(0)

  const search = useCallback(
    async (explicitQuery?: string) => {
      const q = (explicitQuery ?? query).trim()
      if (!q) {
        setResults([])
        setTotalDocs(0)
        setError(null)
        return { docs: [], totalDocs: 0 }
      }

      const reqId = ++activeRequestRef.current
      setIsSearching(true)
      setError(null)
      try {
        const res = await asaasClient.search.query({
          query: q,
          limit,
          searchIn,
          locale,
        })
        if (reqId === activeRequestRef.current) {
          setResults(res.docs || [])
          setTotalDocs(res.totalDocs ?? 0)
        }
        return res
      } catch (err: any) {
        if (reqId === activeRequestRef.current) {
          setError(err?.message || 'Search failed.')
        }
        return { docs: [], totalDocs: 0 }
      } finally {
        if (reqId === activeRequestRef.current) {
          setIsSearching(false)
        }
      }
    },
    [query, limit, searchIn, locale],
  )

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setTotalDocs(0)
      return
    }
    const timer = setTimeout(() => {
      void search(trimmed)
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [query, debounceMs, search])

  const clear = useCallback(() => {
    activeRequestRef.current++
    setQuery('')
    setResults([])
    setTotalDocs(0)
    setError(null)
  }, [])

  return {
    query,
    setQuery,
    results,
    totalDocs,
    isSearching,
    error,
    search,
    clear,
  }
}
