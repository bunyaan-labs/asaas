'use client'

/**
 * Asaas Pagination — usePagination Hook
 *
 * Client-side hook that manages paginated state for any Payload collection.
 * Works with the server action in `./action.ts` to fetch data.
 *
 * Features:
 *  - Automatic initial fetch on mount
 *  - Navigation helpers (goToPage, nextPage, prevPage, firstPage, lastPage)
 *  - Optional URL search-param sync (`syncUrl: true`)
 *  - 'page' and 'infinite' modes
 *  - Loading / error state management
 *  - Refresh capability
 *  - Fully typed generic return (`usePagination<MyType>(...)`)
 *
 * @example
 * ```tsx
 * import { usePagination } from '@/components/asaas/pagination'
 * import type { Post } from '@/payload-types'
 *
 * export function CustomPostList() {
 *   const { docs, page, totalPages, goToPage, isLoading } = usePagination<Post>({
 *     collection: 'posts',
 *     limit: 10,
 *     sort: '-createdAt',
 *     syncUrl: true,
 *     where: { _status: { equals: 'published' } },
 *   })
 *
 *   if (isLoading) return <div>Loading…</div>
 *
 *   return (
 *     <div>
 *       <ul>{docs.map(p => <li key={p.id}>{p.title}</li>)}</ul>
 *       <button onClick={() => goToPage(page - 1)}>Prev</button>
 *       <button onClick={() => goToPage(page + 1)}>Next</button>
 *       <p>Page {page} of {totalPages}</p>
 *     </div>
 *   )
 * }
 * ```
 *
 * @module components/asaas/pagination/usePagination
 */

import { useState, useCallback, useEffect, useTransition } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'

import type { PaginationConfig, PaginatedResult, UsePaginationReturn } from './types'
import { fetchPaginated } from './action'

/**
 * Stringify a JSON-serialisable value for use as a stable hook dependency.
 * This lets the caller pass a fresh object literal on every render without
 * causing an infinite re-fetch loop.
 */
function stableStringify(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined
  return JSON.stringify(value)
}

export function usePagination<T = Record<string, unknown>>(
  config: PaginationConfig,
): UsePaginationReturn<T> {
  const {
    collection,
    limit = 10,
    initialPage = 1,
    where,
    sort = '-createdAt',
    depth = 1,
    select,
    syncUrl = false,
    urlParamKey = 'page',
    overrideAccess = false,
    locale,
    mode = 'page',
  } = config

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  // Resolve the initial page from the URL on first render.
  const urlInitialPage =
    syncUrl && mode !== 'infinite'
      ? Number(searchParams.get(urlParamKey)) || initialPage
      : initialPage

  // ── State ─────────────────────────────────────────────────────────────────
  const [page, setPage] = useState<number>(urlInitialPage)
  const [result, setResult] = useState<PaginatedResult<T> | null>(null)
  const [docs, setDocs] = useState<T[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Stable JSON keys for objects — prevents infinite re-fetch loops when the
  // consumer passes a fresh object literal on every render.
  const whereStr = stableStringify(where)
  const selectStr = stableStringify(select)

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchPage = useCallback(
    async (targetPage: number) => {
      setError(null)

      try {
        const data = await fetchPaginated<T>({
          collection,
          page: targetPage,
          limit,
          where: whereStr ? JSON.parse(whereStr) : undefined,
          sort,
          depth,
          select: selectStr ? JSON.parse(selectStr) : undefined,
          overrideAccess,
          locale,
        })

        if (mode === 'infinite') {
          setDocs((prev) => {
            if (targetPage === 1) return data.docs
            // Defensive dedupe by `id` — guards against overlapping cursors
            // in infinite-scroll backends.
            const seen = new Set((prev as Array<{ id?: unknown }>).map((d) => String(d.id)))
            const out = prev.slice()
            for (const doc of data.docs) {
              const key = String((doc as { id?: unknown }).id)
              if (!seen.has(key)) {
                seen.add(key)
                out.push(doc)
              }
            }
            return out
          })
        } else {
          setDocs(data.docs)
        }

        setResult(data)
        setPage(data.page)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch paginated data.'
        setError(message)
        console.error('[AsaasPagination]', message)
      } finally {
        setIsLoading(false)
      }
    },
    [collection, limit, whereStr, sort, depth, selectStr, overrideAccess, locale, mode],
  )

  // ── URL sync helpers ─────────────────────────────────────────────────────
  const updateUrl = useCallback(
    (targetPage: number) => {
      if (!syncUrl || mode === 'infinite') return
      const params = new URLSearchParams(searchParams.toString())
      if (targetPage <= 1) params.delete(urlParamKey)
      else params.set(urlParamKey, String(targetPage))
      const qs = params.toString()
      router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
    },
    [syncUrl, searchParams, urlParamKey, router, pathname, mode],
  )

  // Track the "filter signature" so we can detect external prop changes
  // and reset to page 1.
  // (React Compiler requires us to use `useState` rather than a ref for
  // values that drive re-render logic.)
  const filterKey = `${collection}|${whereStr ?? ''}|${sort}|${selectStr ?? ''}|${depth}|${limit}|${mode}|${overrideAccess}|${locale}|${syncUrl}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  const externalFilterChange = prevFilterKey !== filterKey
  if (externalFilterChange) {
    // "Derive state during render" — the React-recommended pattern for
    // reseting state when an external input changes.
    setPrevFilterKey(filterKey)
    if (page !== 1) setPage(1)
  }
  // The page we should be on. When the filter signature changes we reset
  // to 1; otherwise we keep whatever the user has navigated to.
  const derivedPage = externalFilterChange ? 1 : page

  // ── Initial fetch + refetch on filter / sort / mode change ───────────────
  useEffect(() => {
    startTransition(() => {
      void fetchPage(derivedPage)
    })
  }, [filterKey, derivedPage, externalFilterChange, fetchPage])

  // ── Browser back/forward: sync URL → page ───────────────────────────────
  useEffect(() => {
    if (!syncUrl || mode === 'infinite') return
    const urlCurrent = Number(searchParams.get(urlParamKey)) || 1
    if (urlCurrent !== page) {
      startTransition(() => {
        void fetchPage(urlCurrent)
      })
    }
  }, [searchParams, syncUrl, mode, urlParamKey, page, fetchPage])

  // ── Navigation helpers ────────────────────────────────────────────────────
  const goToPage = useCallback(
    (targetPage: number) => {
      const total = result?.totalPages ?? Infinity
      const safePage = Math.max(1, Math.min(targetPage, total))
      setPage(safePage)
      updateUrl(safePage)
      startTransition(() => {
        void fetchPage(safePage)
      })
    },
    [result?.totalPages, updateUrl, fetchPage],
  )

  const nextPage = useCallback(() => {
    const np = result?.nextPage
    if (np) goToPage(np)
  }, [result?.nextPage, goToPage])

  const prevPage = useCallback(() => {
    const pp = result?.prevPage
    if (pp) goToPage(pp)
  }, [result?.prevPage, goToPage])

  const firstPage = useCallback(() => goToPage(1), [goToPage])

  const lastPage = useCallback(() => {
    const tp = result?.totalPages
    if (tp) goToPage(tp)
  }, [result?.totalPages, goToPage])

  const refresh = useCallback(() => {
    const target = mode === 'infinite' ? 1 : page
    startTransition(() => {
      void fetchPage(target)
    })
  }, [fetchPage, page, mode])

  // ── Currency switch: refresh collection when active currency changes ────────
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onCurrencyChange = () => {
      refresh()
    }
    window.addEventListener('currency-changed', onCurrencyChange)
    return () => {
      window.removeEventListener('currency-changed', onCurrencyChange)
    }
  }, [refresh])

  return {
    docs,
    result,
    page,
    totalPages: result?.totalPages ?? 0,
    totalDocs: result?.totalDocs ?? 0,
    isLoading,
    isFetching: isPending,
    error,
    goToPage,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    refresh,
    loadMore: nextPage,
    hasNextPage: result?.hasNextPage ?? false,
  }
}
