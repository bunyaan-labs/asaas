'use client'

import React from 'react'
import type { MediaType } from './types'
import { BasicVideoPlayer } from './BasicVideoPlayer'
import Image from 'next/image'
import { EditableImage } from '@bunyaan/payload-frontend-editor/client'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resolveCollectionSlug(
  src: MediaType | string | null | undefined,
  fallback = 'media',
): string {
  if (!src || typeof src !== 'object') return fallback
  const anySrc = src as Record<string, any>
  if (typeof anySrc.relationTo === 'string' && anySrc.relationTo) return anySrc.relationTo
  if (typeof anySrc.collection === 'string' && anySrc.collection) return anySrc.collection
  if (typeof anySrc.prefix === 'string' && anySrc.prefix) {
    const cleaned = anySrc.prefix
      .replace(/^(?:dev|prod)\//, '')
      .replace(/\/.*$/, '')
      .replace(/\/$/, '')
    if (cleaned) return cleaned
  }
  return fallback
}

function isSafeImageSrc(url: string): boolean {
  return (
    url.startsWith('/') ||
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:image/') ||
    url.startsWith('blob:')
  )
}

function resolveUrl(
  src: MediaType | string | null | undefined,
  defaultCollection = 'media',
): string {
  if (!src) return '/default/no_image.jpg'
  if (typeof src === 'string') {
    if (/^[0-9a-fA-F]{24}$/.test(src)) {
      return '/default/no_image.jpg'
    }
    if (!isSafeImageSrc(src)) {
      return '/default/no_image.jpg'
    }
    return src
  }
  if (typeof src === 'number') return '/default/no_image.jpg'
  if (typeof src === 'object') {
    const candidateUrls = [
      src.url,
      (src as any).thumbnailURL,
      src.sizes?.thumbnail?.url,
      src.sizes?.card?.url,
    ]
    for (const candidate of candidateUrls) {
      if (typeof candidate === 'string' && isSafeImageSrc(candidate)) {
        return candidate
      }
    }
    if (src.filename) {
      const col = resolveCollectionSlug(src, defaultCollection)
      return `/api/${col}/file/${src.filename}`
    }
  }
  return '/default/no_image.jpg'
}

function resolveAlt(src: MediaType | string | null | undefined, fallback = ''): string {
  if (!src) return fallback
  if (typeof src === 'object' && src.alt) return src.alt
  return fallback
}


function checkIsVideo(src: MediaType | string | null | undefined): boolean {
  if (!src) return false
  if (typeof src === 'object' && src.mimeType) {
    return src.mimeType.startsWith('video/')
  }
  if (typeof src === 'string') {
    return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(src)
  }
  return false
}

// ─── Component ───────────────────────────────────────────────────────────────

export interface MediaRendererProps {
  src: MediaType | string | null | undefined
  alt?: string
  fit?: 'cover' | 'contain' | 'fill'
  className?: string
  collection?: string
  editable?: {
    pageId?: string
    blockId?: string
    field?: string
    fitField?: string
    locale?: string
    collection?: string
  }
  renderEditable?: (props: any) => React.ReactNode
  muted?: boolean
  loop?: boolean
  playsInline?: boolean
  autoPlay?: boolean
}

export const MediaRenderer: React.FC<MediaRendererProps> = ({
  src,
  alt: altProp,
  fit,
  className,
  collection,
  editable,
  renderEditable,
  muted,
  loop,
  playsInline,
  autoPlay,
}) => {
  const hasDirectMediaFields =
    typeof src === 'object' &&
    src !== null &&
    (Boolean((src as any).url) ||
      Boolean((src as any).thumbnailURL) ||
      Boolean((src as any).filename) ||
      Boolean((src as any).sizes?.thumbnail?.url) ||
      Boolean((src as any).sizes?.card?.url))
  const actualSrc =
    src && typeof src === 'object' && 'image' in src && !hasDirectMediaFields
      ? (src as any).image
      : src
  const actualFit =
    src && typeof src === 'object' && 'fit' in src && (src as any).fit
      ? (src as any).fit
      : fit || 'cover'

  const collectionSlug = collection || editable?.collection || resolveCollectionSlug(actualSrc, 'page-media')
  const url = resolveUrl(actualSrc, collectionSlug)
  const alt = resolveAlt(actualSrc, altProp)
  const objectFit = actualFit as 'cover' | 'contain' | 'fill'


  // ── 1. Video ──────────────────────────────────────────────────────────────
  if (checkIsVideo(actualSrc)) {
    if (!url) return null
    return (
      <BasicVideoPlayer
        src={url}
        className={className}
        muted={muted}
        loop={loop}
        playsInline={playsInline}
        autoPlay={autoPlay}
      />
    )
  }

  // ── 2. Editable image ────────────────────────────────────────────────────
  if (editable && editable.pageId && editable.blockId && editable.field) {
    if (renderEditable) {
      return (
        <>
          {renderEditable({
            value: src,
            pageId: editable.pageId,
            blockId: editable.blockId,
            field: editable.field,
            fitField: editable.fitField,
            fit: objectFit,
            locale: editable.locale,
            alt: altProp,
            className,
            collection: collectionSlug,
          })}
        </>
      )
    }

    return (
      <EditableImage
        value={src}
        pageId={editable.pageId}
        blockId={editable.blockId}
        field={editable.field}
        fitField={editable.fitField}
        fit={objectFit}
        locale={editable.locale}
        alt={altProp}
        className={className}
        collection={collectionSlug}
      />
    )
  }

  // ── 3. Static image ───────────────────────────────────────────────────────
  if (!url) return null
  const isUnoptimized =
    url.startsWith('data:') || url.startsWith('blob:') || /\.svg(\?.*)?$/i.test(url)
  return (
    <Image
      src={url}
      alt={alt}
      className={className}
      style={{ objectFit }}
      width={1920}
      height={1080}
      {...(isUnoptimized ? { unoptimized: true } : {})}
    />
  )
}
