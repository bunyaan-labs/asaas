'use client'

import React, { useEffect, useRef, useState } from 'react'
import { getMultisitesTranslations } from '../../i18n'

export interface SiteThumbnailProps {
  siteIdOrDocId: string | number
  siteName: string
  siteUrl: string
  status: string
  thumbnailUrl?: string | null
  size?: 'card' | 'compact' | 'detail'
  locale?: string
  apiBase?: string
  inspectHref?: string
  refreshNonce?: number
  onRefresh?: () => void
}

const DESKTOP_VIEWPORT_WIDTH = 1280
const DESKTOP_VIEWPORT_HEIGHT = 800

const DEFAULT_SCALE_BY_SIZE = {
  card: 0.26,
  compact: 0.085,
  detail: 0.36,
} as const

function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={spinning ? 'multisites-spin-icon' : undefined}
    >
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  )
}

export const SiteThumbnail: React.FC<SiteThumbnailProps> = ({
  siteIdOrDocId,
  siteName,
  siteUrl,
  status,
  thumbnailUrl,
  size = 'card',
  locale,
  apiBase = '/api',
  inspectHref,
  refreshNonce = 0,
  onRefresh,
}) => {
  const t = getMultisitesTranslations(locale).dashboard
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const prevNonceRef = useRef<number>(refreshNonce)
  const prevStatusRef = useRef<string>(status)
  const [scale, setScale] = useState<number>(DEFAULT_SCALE_BY_SIZE[size])
  const [refreshTick, setRefreshTick] = useState(0)
  const [refreshTs, setRefreshTs] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [thumbnailUrl])

  useEffect(() => {
    if (status && prevStatusRef.current && status !== prevStatusRef.current) {
      prevStatusRef.current = status
      setImgFailed(false)
      setRefreshTs(Date.now())
      setRefreshTick((c) => c + 1)
    }
  }, [status])

  useEffect(() => {
    if (refreshNonce > prevNonceRef.current) {
      prevNonceRef.current = refreshNonce
      setImgFailed(false)
      setRefreshing(true)
      setRefreshTs(Date.now())
    }
  }, [refreshNonce])

  useEffect(() => {
    if (!refreshing) return
    const timer = setTimeout(() => setRefreshing(false), 6000)
    return () => clearTimeout(timer)
  }, [refreshing])

  useEffect(() => {
    const el = viewportRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const updateScale = () => {
      const w = el.getBoundingClientRect().width
      if (w > 0) {
        setScale(w / DESKTOP_VIEWPORT_WIDTH)
      }
    }

    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const handleRefresh = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setImgFailed(false)
    setRefreshing(true)
    setRefreshTs(Date.now())
    setRefreshTick((c) => c + 1)
    onRefresh?.()
  }

  const effectiveTick = refreshTick + refreshNonce
  const trimmedCustom = typeof thumbnailUrl === 'string' ? thumbnailUrl.trim() : ''
  const hasCustomImage = Boolean(!imgFailed && /^https?:\/\//i.test(trimmedCustom))

  let resolvedImgSrc = trimmedCustom
  if (hasCustomImage && effectiveTick > 0) {
    try {
      const parsed = new URL(trimmedCustom)
      parsed.searchParams.set('_ms_v', String(effectiveTick))
      parsed.searchParams.set('_ms_t', String(refreshTs))
      resolvedImgSrc = parsed.toString()
    } catch {
      const sep = trimmedCustom.includes('?') ? '&' : '?'
      resolvedImgSrc = `${trimmedCustom}${sep}_ms_v=${effectiveTick}&_ms_t=${refreshTs}`
    }
  }

  const safeExternalUrl =
    typeof siteUrl === 'string' && /^https?:\/\//i.test(siteUrl.trim()) ? siteUrl.trim() : null

  const hostname = (() => {
    try {
      return new URL(siteUrl).host || siteUrl
    } catch {
      return siteUrl
    }
  })()

  const cleanApiBase = (apiBase || '/api').replace(/\/+$/, '')
  const previewSrc = `${cleanApiBase}/multisites/hub/sites/${encodeURIComponent(
    String(siteIdOrDocId),
  )}/preview${effectiveTick > 0 ? `?refresh=1&v=${effectiveTick}&t=${refreshTs}` : ''}`

  return (
    <div className={`multisites-thumb multisites-thumb--${size}`}>
      {size !== 'compact' ? (
        <div className="multisites-thumb__chrome" dir="ltr">
          <span className="multisites-thumb__dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="multisites-thumb__host" title={siteUrl}>
            {hostname}
          </span>
          <span className="multisites-thumb__chrome-actions">
            <button
              type="button"
              className="multisites-thumb__btn multisites-thumb__btn--labeled"
              onClick={handleRefresh}
              disabled={refreshing}
              title={t.refreshPreview}
              aria-label={t.refreshPreview}
            >
              <RefreshIcon spinning={refreshing} />
              <span>{refreshing ? t.refreshingThumb : t.refreshThumb}</span>
            </button>
            {safeExternalUrl ? (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="multisites-thumb__btn"
                title={t.visitSite}
                aria-label={`${t.visitSite}: ${siteName}`}
              >
                ↗
              </a>
            ) : null}
          </span>
        </div>
      ) : null}

      <div ref={viewportRef} className="multisites-thumb__viewport" dir="ltr">
        {hasCustomImage ? (
          <img
            key={`${effectiveTick}-${refreshTs}`}
            src={resolvedImgSrc}
            alt={`${siteName} homepage thumbnail`}
            className="multisites-thumb__img"
            loading="lazy"
            decoding="async"
            onLoad={() => setRefreshing(false)}
            onError={() => {
              setImgFailed(true)
              setRefreshing(false)
            }}
          />
        ) : (
          <iframe
            key={`${effectiveTick}-${refreshTs}`}
            src={previewSrc}
            title={`${siteName} homepage preview`}
            className="multisites-thumb__iframe"
            sandbox=""
            loading="lazy"
            referrerPolicy="no-referrer"
            tabIndex={-1}
            onLoad={() => setRefreshing(false)}
            style={{
              width: `${DESKTOP_VIEWPORT_WIDTH}px`,
              height: `${DESKTOP_VIEWPORT_HEIGHT}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          />
        )}

        {refreshing ? (
          <div className="multisites-thumb__loading-overlay" aria-live="polite">
            <RefreshIcon spinning />
            <span>{t.refreshingThumb}</span>
          </div>
        ) : null}

        {size === 'compact' ? (
          <button
            type="button"
            className="multisites-thumb__compact-refresh"
            onClick={handleRefresh}
            disabled={refreshing}
            title={t.refreshPreview}
            aria-label={t.refreshPreview}
          >
            <RefreshIcon spinning={refreshing} />
          </button>
        ) : null}

        {inspectHref && size === 'card' ? (
          <a
            href={inspectHref}
            className="multisites-thumb__overlay-link"
            aria-label={`${t.inspect}: ${siteName}`}
          />
        ) : null}
      </div>
    </div>
  )
}
