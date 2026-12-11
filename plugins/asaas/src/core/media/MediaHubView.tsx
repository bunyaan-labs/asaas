import 'only-server'
import React from 'react'
import type { Payload } from 'payload'
import { getTranslation } from '@payloadcms/translations'
import {
  MediaHubViewClient,
  type MediaHubCollectionCard,
  type MediaHubFileItem,
} from './MediaHubView.client'

export const MediaHubView: React.FC<any> = async (props) => {
  const payload: Payload | null =
    props?.initPageResult?.req?.payload ||
    props?.req?.payload ||
    props?.payload ||
    null

  if (!payload) {
    return <div className="p-8 text-center text-red-500">Error loading Payload instance</div>
  }

  const req = props?.initPageResult?.req || props?.req
  const i18n = req?.i18n
  const locale = (i18n?.language === 'ar' ? 'ar' : 'en') as 'en' | 'ar'
  const adminRoute = payload.config?.routes?.admin || '/admin'

  // Filter collections that are configured with upload: true / object
  const uploadCollections = (payload.config?.collections || []).filter((col) =>
    Boolean(col.upload),
  )

  let totalFiles = 0

  const collectionCards: MediaHubCollectionCard[] = await Promise.all(
    uploadCollections.map(async (col) => {
      let count = 0
      let recentFiles: MediaHubFileItem[] = []

      try {
        const countRes = await payload!
          .count({
            collection: col.slug as any,
            overrideAccess: true,
          })
          .catch(() => ({ totalDocs: 0 }))
        count = countRes.totalDocs || 0
        totalFiles += count
      } catch {
        // ignore
      }

      try {
        const docsRes = await payload!
          .find({
            collection: col.slug as any,
            limit: 3,
            sort: '-createdAt',
            overrideAccess: true,
            depth: 0,
          })
          .catch(() => ({ docs: [] }))

        recentFiles = (docsRes.docs || []).map((doc: any) => {
          let fileUrl = doc.url || doc.thumbnailURL
          if (!fileUrl && doc.filename) {
            fileUrl = `/media/${col.slug}/${doc.filename}`
          }

          return {
            id: String(doc.id),
            filename: doc.filename || 'Untitled File',
            url: fileUrl || undefined,
            thumbnailURL: doc.thumbnailURL || fileUrl || undefined,
            mimeType: doc.mimeType || 'application/octet-stream',
            filesize: typeof doc.filesize === 'number' ? doc.filesize : undefined,
            alt: doc.alt || doc.filename || '',
            createdAt: doc.createdAt ? String(doc.createdAt) : undefined,
          }
        })
      } catch {
        // ignore
      }

      const labelRaw = col.labels?.plural || col.labels?.singular || col.slug
      const label = i18n
        ? getTranslation(labelRaw, i18n)
        : typeof labelRaw === 'string'
          ? labelRaw
          : col.slug

      return {
        slug: col.slug,
        label: typeof label === 'string' ? label : col.slug,
        totalFiles: count,
        recentFiles,
        listUrl: `${adminRoute}/collections/${col.slug}`,
        createUrl: `${adminRoute}/collections/${col.slug}/create`,
      }
    }),
  )

  return (
    <MediaHubViewClient
      collections={collectionCards}
      totalCollections={uploadCollections.length}
      totalFiles={totalFiles}
      locale={locale}
    />
  )
}

export default MediaHubView
