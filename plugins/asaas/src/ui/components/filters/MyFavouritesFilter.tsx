'use client'

import React from 'react'
import {
  useRouter as useRouterIcon,
  useSearchParams as useSearchParamsIcon,
  usePathname } from 'next/navigation'
import { Bookmark as BookmarkIcon,
  BookmarkCheck,
} from 'lucide-react'
import { Button } from '../../ui/button'
import { cn } from '@/core'
import { useLocale } from '../../hooks/useLocale'

export interface MyFavouritesFilterProps {
  /**
   * If `false`, the filter is rendered in a disabled "sign-in required" state
   * and toggling is a no-op. Use this when the user is not authenticated.
   */
  enabled?: boolean
  /** Additional classes for the wrapper. */
  className?: string
  /** URL param key to use. @default 'favourites' */
  paramKey?: string
  /** Custom label for the button. Defaults to t('posts.myFavourites', 'My Favourites') */
  label?: string
  /** Custom tooltip title. Defaults to t('posts.signInToFavourites', 'Sign in to see your favourites') */
  title?: string
}

/**
 * MyFavouritesFilter — toggle button that filters the posts grid to the
 * current user's favourited posts.
 *
 * Reads / writes the URL search param (default `favourites=1`). The page
 * orchestrator detects this and queries the `social-favourites` plugin
 * collection to build a `{ id: { in: [...] } }` Payload `where` query
 * for the pagination system.
 *
 * For anonymous users (`enabled={false}`) the button is rendered as a
 * disabled affordance with a "Sign in to see your favourites" tooltip.
 */
export function MyFavouritesFilter({
  enabled = true,
  className,
  paramKey = 'favourites',
  label: customLabel,
  title: customTitle,
}: MyFavouritesFilterProps) {
  const router = useRouterIcon()
  const pathname = usePathname()
  const searchParams = useSearchParamsIcon()
  const { dir, t } = useLocale()

  const isActive = searchParams.get(paramKey) === '1'

  const toggle = () => {
    if (!enabled) return
    const params = new URLSearchParams(searchParams.toString())
    if (isActive) params.delete(paramKey)
    else params.set(paramKey, '1')

    // Always reset to page 1 when the filter changes — this is the
    // orchestrator's job, but we clear the page param explicitly to
    // avoid the user landing on a stale page from the previous result.
    params.delete('page')

    const qs = params.toString()
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
  }

  const defaultLabel = t('posts.myFavourites', 'My Favourites')
  const label = customLabel ?? defaultLabel
  const defaultTooltip = t('posts.signInToFavourites', 'Sign in to see your favourites')
  const tooltipTitle = !enabled ? (customTitle ?? defaultTooltip) : undefined

  const icon = isActive ? (
    <BookmarkCheck className="size-3.5" aria-hidden />
  ) : (
    <BookmarkIcon className="size-3.5" aria-hidden />
  )

  return (
    <Button
      type="button"
      variant={isActive ? 'primary' : 'outline'}
      size="sm"
      onClick={toggle}
      disabled={!enabled}
      aria-pressed={isActive}
      title={tooltipTitle}
      className={cn('inline-flex items-center gap-1.5', className)}
      dir={dir}
    >
      {icon}
      <span>{label}</span>
    </Button>
  )
}
