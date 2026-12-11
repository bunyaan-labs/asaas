'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Image as ImageIcon } from 'lucide-react'

type MediaDoc = {
  id?: string | number
  url?: string | null
  filename?: string | null
  mimeType?: string | null
  thumbnailURL?: string | null
  alt?: string | null
  sizes?: {
    thumbnail?: { url?: string | null }
    card?: { url?: string | null }
  }
}

const cache = new Map<string, MediaDoc | null>()

async function fetchMediaDoc(
  idOrDoc: string | number | MediaDoc,
  apiBase: string,
): Promise<MediaDoc | null> {
  if (typeof idOrDoc === 'object' && idOrDoc !== null) {
    const docUrl = idOrDoc.sizes?.thumbnail?.url || idOrDoc.thumbnailURL || idOrDoc.url
    if (docUrl) {
      return { ...idOrDoc, url: docUrl }
    }
  }
  const id = typeof idOrDoc === 'object' && idOrDoc !== null ? String(idOrDoc.id) : String(idOrDoc)
  if (!id || id === 'undefined' || id === 'null') return null

  // If it's already a direct URL string
  if (id.startsWith('http://') || id.startsWith('https://') || id.startsWith('/')) {
    return { id, url: id }
  }

  if (cache.has(id)) return cache.get(id) ?? null

  // Try product-media -> media -> page-media
  const endpoints = ['product-media', 'media', 'page-media']
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(`${apiBase}/${endpoint}/${id}?depth=0`, {
        cache: 'force-cache',
      })
      if (res.ok) {
        const doc: MediaDoc = await res.json()
        const resolvedUrl = doc.sizes?.thumbnail?.url || doc.thumbnailURL || doc.url
        const resolvedDoc = { ...doc, url: resolvedUrl }
        cache.set(id, resolvedDoc)
        return resolvedDoc
      }
    } catch {
      // Continue to next endpoint
    }
  }

  cache.set(id, null)
  return null
}

export const ProductThumbnailCell: React.FC<{
  cellData?: string | number | MediaDoc | null
  rowData?: Record<string, unknown>
}> = ({ cellData, rowData }) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null)
  const [alt, setAlt] = useState<string>('Product thumbnail')

  useEffect(() => {
    const raw = cellData ?? (rowData?.thumbnail as string | number | MediaDoc | undefined)
    if (!raw) {
      // eslint-disable-next-line
      setImgUrl(null)
      return
    }

    if (typeof raw === 'object' && raw !== null) {
      const direct = raw.sizes?.thumbnail?.url || raw.thumbnailURL || raw.url
      if (direct) {
        setImgUrl(direct)
        if (raw.alt) setAlt(raw.alt)
        return
      }
    } else if (
      typeof raw === 'string' &&
      (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/'))
    ) {
      setImgUrl(raw)
      return
    }

    const apiBase = typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api'
    fetchMediaDoc(raw, apiBase).then((doc) => {
      if (doc?.url) {
        setImgUrl(doc.url)
        if (doc.alt) setAlt(doc.alt)
      } else if (doc?.thumbnailURL) {
        setImgUrl(doc.thumbnailURL)
        if (doc.alt) setAlt(doc.alt)
      }
    })
  }, [cellData, rowData])

  const SIZE = 38
  const docId = rowData?.id ? String(rowData.id) : null
  const editHref = docId ? `/admin/collections/products/${docId}` : null

  const content = !imgUrl ? (
    <div
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: 8,
        background: 'var(--theme-elevation-100, #f3f4f6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
        color: 'var(--theme-elevation-400, #94a3b8)',
      }}
      title="No image"
    >
      <ImageIcon size={18} style={{ opacity: 0.45 }} />
    </div>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imgUrl}
      alt={alt || (rowData?.title as string) || 'Product thumbnail'}
      width={SIZE}
      height={SIZE}
      style={{
        width: SIZE,
        height: SIZE,
        objectFit: 'cover',
        borderRadius: 8,
        display: 'block',
        flexShrink: 0,
        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
      }}
      onError={() => setImgUrl(null)}
    />
  )

  if (editHref) {
    return (
      <Link
        href={editHref}
        style={{ display: 'inline-block', textDecoration: 'none' }}
        onClick={(e) => e.stopPropagation()}
      >
        {content}
      </Link>
    )
  }

  return content
}

export default ProductThumbnailCell
