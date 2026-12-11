'use client'

import React, { useEffect, useRef, useState, useCallback, useTransition } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { AsaasInput } from '../AsaasInput'
import { Search, X } from 'lucide-react'
import { cn } from '@/core'
import { useLocale } from '../../hooks/useLocale'

export interface SearchBarProps {
  /** Placeholder shown when the input is empty. */
  placeholder?: string
  /** URL param key to use. @default 'q' */
  paramKey?: string
  /** Debounce in milliseconds before the URL is updated. @default 400 */
  debounceMs?: number
  /** Additional classes for the wrapper. */
  className?: string
}

const tOrFallback = (t: (k: string) => string, key: string, fallback: string) => {
  const value = t(key)
  return value === key ? fallback : value
}

/**
 * SearchBar — debounced URL-backed search input.
 *
 * Uses controlled React state for instant, fluid typing with zero interruptions.
 * Debounces URL parameter updates without destroying or remounting the input DOM node,
 * preserving focus, cursor position, and keyboard interactions (Backspace, Enter, Escape).
 */
export function SearchBar({
  placeholder = 'Search...',
  paramKey = 'q',
  debounceMs = 400,
  className,
}: SearchBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { dir, t } = useLocale()
  const [, startTransition] = useTransition()

  // Initial value from URL
  const urlQuery = searchParams.get(paramKey) || ''
  const [query, setQuery] = useState(urlQuery)
  const lastPushedQueryRef = useRef(urlQuery)
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Synchronize when the URL changes externally (e.g. browser back/forward, external filter reset)
  useEffect(() => {
    if (urlQuery !== lastPushedQueryRef.current) {
      lastPushedQueryRef.current = urlQuery
      setQuery(urlQuery)
    }
  }, [urlQuery])

  // Cleanup pending timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  // Commit query to the URL
  const commitUrl = useCallback(
    (newQuery: string) => {
      lastPushedQueryRef.current = newQuery
      const params = new URLSearchParams(searchParams ? searchParams.toString() : '')
      const trimmed = newQuery.trim()
      if (trimmed) {
        params.set(paramKey, trimmed)
      } else {
        params.delete(paramKey)
      }
      if (params.has('page')) {
        params.set('page', '1')
      }
      const qs = params.toString()
      const nextUrl = `${pathname}${qs ? `?${qs}` : ''}`

      startTransition(() => {
        router.replace(nextUrl, { scroll: false })
      })
    },
    [paramKey, pathname, router, searchParams],
  )

  // Handle typing: immediate controlled state update + debounced URL sync
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value
    setQuery(nextVal)

    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    timerRef.current = setTimeout(() => {
      commitUrl(nextVal)
    }, debounceMs)
  }

  // Handle Clear (X button or Escape key)
  const handleClear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setQuery('')
    commitUrl('')
    inputRef.current?.focus()
  }, [commitUrl])

  // Handle keydown for Escape (clear) and Enter (immediate commit)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      handleClear()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      commitUrl(query)
    }
  }

  const hasValue = query.length > 0
  const clearLabel = tOrFallback(t, 'search.clear', 'Clear search')

  return (
    <div className={cn('relative w-full max-w-sm', className)}>
      <Search
        className="pointer-events-none absolute inset-y-0 start-2.5 my-auto h-4 w-4 text-muted-foreground"
        aria-hidden="true"
      />

      <AsaasInput
        ref={inputRef}
        type="text"
        value={query}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        dir={dir}
        aria-label={placeholder}
        className="ps-8 pe-8"
      />

      {hasValue && (
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            // Crucial: prevent input blur so clicking X is 100% responsive and does not cause focus loss
            e.preventDefault()
          }}
          onClick={handleClear}
          aria-label={clearLabel}
          title={clearLabel}
          className="absolute inset-y-0 end-1.5 my-auto flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

/**
 * ActiveSearchIndicator — small chip that appears next to the SearchBar
 * when a search is active. Provides a clear visual cue that the list is
 * currently being filtered by a query and offers a one-click way to clear.
 */
export interface ActiveSearchIndicatorProps {
  paramKey?: string
  className?: string
}

export function ActiveSearchIndicator({ paramKey = 'q', className }: ActiveSearchIndicatorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { t } = useLocale()
  const [, startTransition] = useTransition()

  const value = searchParams.get(paramKey)
  if (!value) return null

  const clear = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete(paramKey)
    if (params.has('page')) params.set('page', '1')
    const qs = params.toString()
    startTransition(() => {
      router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
    })
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs',
        'bg-[var(--primary,hsl(var(--primary)))]/10',
        'text-[var(--primary,hsl(var(--primary)))]',
        'border border-[var(--primary,hsl(var(--primary)))]/20',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <Search className="h-3 w-3" aria-hidden="true" />
      <span className="font-medium">{value}</span>
      <button
        type="button"
        onClick={clear}
        aria-label={tOrFallback(t, 'search.clear', 'Clear search')}
        className="ms-1 rounded-full p-0.5 hover:bg-[var(--primary,hsl(var(--primary)))]/20 transition-colors cursor-pointer"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  )
}
