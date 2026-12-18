'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { asaasClient } from '../client/createAsaasClient'

export interface UseCatalogOptions<T = any> {
  /** Target collection slug (`'products'`, `'services'`, `'posts'`, or custom collection). */
  collection: 'products' | 'services' | 'posts' | (string & {})
  initialItems?: T[]
  initialTotalDocs?: number
  initialTotalPages?: number
  initialPage?: number
  limit?: number
  sort?: string
  category?: string
  search?: string
  where?: Record<string, unknown>
  depth?: number
  autoFetch?: boolean
  /** Loads categories / authors / favourites filters automatically. */
  includeFilters?: boolean
}

export interface CatalogFiltersState {
  categories: Array<{ id: string; title: string }>
  authors?: Array<{ id: string; title: string }>
  isAuthenticated: boolean
  favouriteIds: string[]
}

function buildSearchCondition(collection: string, query: string): Record<string, unknown> {
  if (collection === 'services') {
    return { or: [{ name: { like: query } }, { shortDescription: { like: query } }] }
  }
  if (collection === 'products') {
    return { or: [{ title: { like: query } }, { slug: { like: query } }] }
  }
  if (collection === 'posts') {
    return { or: [{ title: { like: query } }, { 'meta.description': { like: query } }] }
  }
  return { or: [{ title: { like: query } }, { slug: { like: query } }] }
}

/**
 * Headless paginated catalog hook for custom Product Grids, Service Listings,
 * Post Archives, or custom collections with search, category, sort, and favourites filters.
 */
export function useCatalog<T = any>(options: UseCatalogOptions<T>) {
  const {
    collection,
    initialItems = [],
    initialTotalDocs = 0,
    initialTotalPages = 1,
    initialPage = 1,
    limit = 12,
    sort: initialSort,
    category: initialCategory = '',
    search: initialSearch = '',
    where: baseWhere,
    depth = 2,
    autoFetch = true,
    includeFilters = false,
  } = options

  const { locale } = useLocale()

  const [items, setItems] = useState<T[]>(initialItems)
  const [totalDocs, setTotalDocs] = useState(initialTotalDocs)
  const [totalPages, setTotalPages] = useState(initialTotalPages)
  const [page, setPageState] = useState(initialPage)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [hasPrevPage, setHasPrevPage] = useState(false)

  const [search, setSearchState] = useState(initialSearch)
  const [category, setCategoryState] = useState(initialCategory)
  const [sort, setSortState] = useState(initialSort)
  const [onlyFavourites, setOnlyFavouritesState] = useState(false)

  const [filters, setFilters] = useState<CatalogFiltersState | null>(null)
  const [isLoading, setIsLoading] = useState(Boolean(autoFetch && initialItems.length === 0))
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const setSearch = useCallback((value: string) => {
    setSearchState(value)
    setPageState(1)
  }, [])

  const setCategory = useCallback((value: string) => {
    setCategoryState(value)
    setPageState(1)
  }, [])

  const setSort = useCallback((value: string | undefined) => {
    setSortState(value)
    setPageState(1)
  }, [])

  const setOnlyFavourites = useCallback((value: boolean) => {
    setOnlyFavouritesState(value)
    setPageState(1)
  }, [])

  const setPage = useCallback((nextPage: number) => {
    setPageState(Math.max(1, nextPage))
  }, [])

  const nextPage = useCallback(() => {
    setPageState((p) => (hasNextPage ? p + 1 : p))
  }, [hasNextPage])

  const prevPage = useCallback(() => {
    setPageState((p) => (p > 1 ? p - 1 : 1))
  }, [])

  const refresh = useCallback(() => {
    setRefreshTick((t) => t + 1)
  }, [])

  // Load filters when requested
  useEffect(() => {
    if (!includeFilters) return
    let active = true

    const loadFilters = async () => {
      try {
        if (collection === 'products') {
          const res = await asaasClient.commerce.getProductFilters(onlyFavourites)
          if (active) setFilters(res)
        } else if (collection === 'posts') {
          const res = await asaasClient.content.getPostFilters(onlyFavourites)
          if (active) setFilters(res)
        } else {
          const cats = await asaasClient.content.listCategories({
            rootSlug: collection,
            locale,
          })
          if (active) {
            setFilters({
              categories: (cats.docs || []).map((c: any) => ({
                id: String(c.id),
                title:
                  typeof c.title === 'string'
                    ? c.title
                    : c.title?.[locale] || c.title?.en || c.title?.ar || String(c.id),
              })),
              isAuthenticated: false,
              favouriteIds: [],
            })
          }
        }
      } catch {
        // Keep existing filter state
      }
    }

    void loadFilters()
    return () => {
      active = false
    }
  }, [includeFilters, collection, onlyFavourites, locale])

  // Fetch paginated collection items
  useEffect(() => {
    if (!autoFetch) return
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    const clauses: Array<Record<string, unknown>> = []
    if (collection === 'products' || collection === 'posts') {
      clauses.push({ _status: { equals: 'published' } })
    } else if (collection === 'services') {
      clauses.push({ active: { equals: true } })
    }
    if (baseWhere) clauses.push(baseWhere)
    if (search.trim()) clauses.push(buildSearchCondition(collection, search.trim()))
    if (category) clauses.push({ categories: { contains: category } })
    if (onlyFavourites && filters?.favouriteIds) {
      clauses.push({
        id: { in: filters.favouriteIds.length > 0 ? filters.favouriteIds : ['__none__'] },
      })
    }

    const where =
      clauses.length === 0 ? undefined : clauses.length === 1 ? clauses[0] : { and: clauses }

    asaasClient.collections
      .find<T>(collection, {
        where,
        sort,
        limit,
        page,
        depth,
        locale,
        signal: controller.signal,
      })
      .then((res) => {
        setItems(res.docs || [])
        setTotalDocs(res.totalDocs ?? 0)
        setTotalPages(res.totalPages ?? 1)
        setHasNextPage(Boolean(res.hasNextPage))
        setHasPrevPage(Boolean(res.hasPrevPage))
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError') return
        setError(err?.message || 'Failed to load items.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [
    autoFetch,
    collection,
    baseWhere,
    search,
    category,
    sort,
    limit,
    page,
    depth,
    locale,
    onlyFavourites,
    filters?.favouriteIds,
    refreshTick,
  ])

  return {
    items,
    totalDocs,
    totalPages,
    page,
    hasNextPage,
    hasPrevPage,
    isLoading,
    error,
    search,
    setSearch,
    category,
    setCategory,
    sort,
    setSort,
    onlyFavourites,
    setOnlyFavourites,
    filters,
    setPage,
    nextPage,
    prevPage,
    refresh,
  }
}
