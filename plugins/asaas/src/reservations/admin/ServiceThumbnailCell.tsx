'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Image as ImageIcon } from 'lucide-react'

/**
 * ServiceThumbnailCell
 *
 * Renders a 38×38 px image preview for the `thumbnail` field in the
 * `services` collection list view. Falls back to a placeholder icon
 * when no image is available. If rowData.id exists, wraps the thumbnail
 * in a link to the document edit view.
 */

type MediaDoc = {
  id: string
  url?: string
  filename?: string
  mimeType?: string
  thumbnailURL?: string
}

const cache = new Map<string, MediaDoc | null>()

async function fetchMediaDoc(idOrDoc: string | MediaDoc, apiBase: string): Promise<MediaDoc | null> {
  if (typeof idOrDoc === 'object' && idOrDoc !== null && idOrDoc.url) {
    return idOrDoc
  }
  const id = typeof idOrDoc === 'object' ? idOrDoc.id : idOrDoc
  if (!id) return null
  if (cache.has(id)) return cache.get(id) ?? null
  try {
    const res = await fetch(`${apiBase}/service-media/${id}?depth=0`, { cache: 'force-cache' })
    if (!res.ok) {
      cache.set(id, null)
      return null
    }
    const doc: MediaDoc = await res.json()
    cache.set(id, doc)
    return doc
  } catch {
    cache.set(id, null)
    return null
  }
}

export const ServiceThumbnailCell: React.FC<{
  cellData?: string | MediaDoc | null
  rowData?: Record<string, unknown>
}> = ({ cellData, rowData }) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null)

  useEffect(() => {
    const raw = cellData ?? (rowData?.thumbnail as string | MediaDoc | undefined)
    if (!raw) return

    const apiBase = typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api'
    fetchMediaDoc(raw as string | MediaDoc, apiBase).then((doc) => {
      if (doc?.url) setImgUrl(doc.url)
      else if (doc?.thumbnailURL) setImgUrl(doc.thumbnailURL)
    })
  }, [cellData, rowData])

  const SIZE = 38
  const docId = rowData?.id ? String(rowData.id) : null
  const editHref = docId ? `/admin/collections/services/${docId}` : null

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
      }}
    >
      <ImageIcon size={18} style={{ opacity: 0.35 }} />
    </div>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imgUrl}
      alt="Service thumbnail"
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
    />
  )

  if (editHref) {
    return (
      <Link href={editHref} style={{ display: 'inline-block', textDecoration: 'none' }}>
        {content}
      </Link>
    )
  }

  return content
}

export default ServiceThumbnailCell
