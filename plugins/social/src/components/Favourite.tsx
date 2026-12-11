'use client'

import React, { useEffect, useState } from 'react'

import { fetchStatus, invalidateStatus } from '../utilities/statusCache'
import styles from './styles/social.module.css'

/**
 * Props for the `Favourite` component.
 */
export interface FavouriteProps {
  /** The base path of the REST API (defaults to '/api') */
  apiBase?: string
  /** Optional CSS class name to apply to the toggle button */
  className?: string
  /** The initial favourited state. If undefined, it will fetch from the server. */
  initialFavourited?: boolean
  /** Callback triggered when the API returns a 401 Unauthorized status */
  onAuthError?: () => void
  /** Callback triggered after a toggle operation completes on the server */
  onToggle?: (favourited: boolean) => void
  /** Optional inline styles to apply to the button */
  style?: React.CSSProperties
  /** The slug of the Payload CMS collection for the target document */
  targetCollection: string
  /** The unique ID of the target document */
  targetDoc: string
  /** The icon variant to render ('heart' or 'bookmark', defaults to 'heart') */
  icon?: 'heart' | 'bookmark'
  /** If true, renders only the icon without the text label (defaults to false) */
  iconOnly?: boolean
  /** Optional custom label when not active */
  label?: string
  /** Optional custom label when active */
  activeLabel?: string
  /** Optional custom render function for the icon */
  renderIcon?: (active: boolean) => React.ReactNode
}

const HeartIcon = ({ active }: { active?: boolean }) => (
  <svg
    fill={active ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    style={{ fill: active ? 'currentColor' : 'none' }}
  >
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
)

const BookmarkIcon = ({ active }: { active?: boolean }) => (
  <svg
    fill={active ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    style={{ fill: active ? 'currentColor' : 'none' }}
  >
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
)

const FAVOURITE_SYNC_EVENT = 'payload-social:favourite-changed'

interface FavouriteSyncDetail {
  apiBase: string
  favourited: boolean
  targetCollection: string
  targetDoc: string
}

function broadcastFavouriteChange(detail: FavouriteSyncDetail) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<FavouriteSyncDetail>(FAVOURITE_SYNC_EVENT, { detail }))
}

/**
 * `Favourite` is an interactive toggle button for bookmarking or favouriting items.
 */
export const Favourite: React.FC<FavouriteProps> = ({
  activeLabel,
  apiBase = '/api',
  className = '',
  icon,
  iconOnly = false,
  initialFavourited,
  label,
  onAuthError,
  onToggle,
  renderIcon,
  style,
  targetCollection,
  targetDoc,
}) => {
  const [loading, setLoading] = useState(false)
  const [favourited, setFavourited] = useState(initialFavourited ?? false)
  const [favouritesEnabled, setFavouritesEnabled] = useState<boolean>(true)

  useEffect(() => {
    if (initialFavourited === undefined) {
      fetchStatus(apiBase, targetCollection, targetDoc)
        .then((data: any) => {
          if (data) {
            if (typeof data.favourited === 'boolean') {
              setFavourited(data.favourited)
            }
            if (typeof data.favouritesEnabled === 'boolean') {
              setFavouritesEnabled(data.favouritesEnabled)
            }
          }
        })
        .catch(() => {
          // Status is a background enhancement — failure doesn't break the UI
        })
    }
  }, [apiBase, initialFavourited, targetCollection, targetDoc])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<FavouriteSyncDetail>).detail
      if (
        detail &&
        detail.apiBase === apiBase &&
        detail.targetCollection === targetCollection &&
        detail.targetDoc === targetDoc
      ) {
        setFavourited(detail.favourited)
      }
    }
    window.addEventListener(FAVOURITE_SYNC_EVENT, handleSync)
    return () => {
      window.removeEventListener(FAVOURITE_SYNC_EVENT, handleSync)
    }
  }, [apiBase, targetCollection, targetDoc])

  const handleToggle = async () => {
    if (loading) return

    // Optimistic update
    const previousState = favourited
    const nextState = !favourited
    setFavourited(nextState)
    broadcastFavouriteChange({
      apiBase,
      favourited: nextState,
      targetCollection,
      targetDoc,
    })

    try {
      setLoading(true)
      const res = await fetch(`${apiBase}/social/favourite`, {
        body: JSON.stringify({ id: targetDoc, collection: targetCollection }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })

      if (!res.ok) {
        if (res.status === 401 && onAuthError) {
          onAuthError()
        }
        setFavourited(previousState)
        broadcastFavouriteChange({
          apiBase,
          favourited: previousState,
          targetCollection,
          targetDoc,
        })
        return
      }

      const data = await res.json()
      const confirmed = data.favourited ?? false
      invalidateStatus(apiBase, targetCollection, targetDoc)
      setFavourited(confirmed)
      broadcastFavouriteChange({
        apiBase,
        favourited: confirmed,
        targetCollection,
        targetDoc,
      })
      onToggle?.(confirmed)
    } catch (_e) {
      setFavourited(previousState)
      broadcastFavouriteChange({
        apiBase,
        favourited: previousState,
        targetCollection,
        targetDoc,
      })
    } finally {
      setLoading(false)
    }
  }

  if (!favouritesEnabled) {
    return null
  }

  const resolvedIcon = icon ?? (targetCollection === 'posts' ? 'bookmark' : 'heart')
  const IconComponent = resolvedIcon === 'bookmark' ? BookmarkIcon : HeartIcon

  return (
    <button
      aria-label={
        favourited ? (activeLabel ?? 'Remove from favourites') : (label ?? 'Add to favourites')
      }
      className={`${styles.toggleButton} ${favourited ? styles.favouriteActive : ''} ${iconOnly ? styles.iconOnly : ''} ${className}`}
      disabled={loading}
      onClick={handleToggle}
      style={style}
      title={
        favourited ? (activeLabel ?? 'Remove from favourites') : (label ?? 'Add to favourites')
      }
      type="button"
    >
      {renderIcon ? renderIcon(favourited) : <IconComponent active={favourited} />}
      {!iconOnly && (
        <span>{favourited ? (activeLabel ?? 'Favourited') : (label ?? 'Favourite')}</span>
      )}
    </button>
  )
}
