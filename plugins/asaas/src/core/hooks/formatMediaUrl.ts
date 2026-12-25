import type { CollectionAfterReadHook } from 'payload'
import { applyMediaRootToPrefix } from '../media/mediaRootFolder'

const checkS3KeysExist = () => {
  return !!(
    process.env.S3_BUCKET_NAME &&
    process.env.S3_ENDPOINT &&
    (process.env.S3_ACCESS_KEY || process.env.S3_KEY) &&
    (process.env.S3_SECRET_KEY || process.env.S3_SECRET_ACCESS_KEY || process.env.S3_SECRET)
  )
}

const getS3PublicUrl = () => {
  const url = process.env.NEXT_PUBLIC_S3_URL || process.env.S3_PUBLIC_URL || ''
  return url.trim().replace(/\/$/, '')
}

export const formatMediaUrl: CollectionAfterReadHook = ({ doc, collection }) => {
  if (!doc) return doc

  const s3KeysExist = checkS3KeysExist()
  const s3PublicUrl = getS3PublicUrl()
  const collectionSlug = collection?.slug || 'media'

  const formatUrl = (
    filename?: string,
    existingUrl?: string,
    prefix?: string,
  ): string | undefined => {
    if (!filename) return existingUrl

    if (s3KeysExist && s3PublicUrl) {
      if (existingUrl?.startsWith('http://') || existingUrl?.startsWith('https://')) {
        return existingUrl
      }

      if (existingUrl && !existingUrl.startsWith('/api/')) {
        const relativeUrl = existingUrl.startsWith('/') ? existingUrl.slice(1) : existingUrl
        return `${s3PublicUrl}/${applyMediaRootToPrefix(relativeUrl)}`
      }

      const effectivePrefix = applyMediaRootToPrefix(prefix)
      const cleanPrefix = effectivePrefix
        ? effectivePrefix.replace(/^\/+/, '').replace(/\/+$/, '') + '/'
        : ''

      return `${s3PublicUrl}/${cleanPrefix}${filename}`
    }

    return `/api/${collectionSlug}/file/${filename}`
  }

  const updatedDoc = { ...doc }

  if (doc.filename) {
    updatedDoc.url = formatUrl(doc.filename, doc.url, doc.prefix)
  }

  if (doc.sizes && typeof doc.sizes === 'object') {
    const updatedSizes = { ...doc.sizes }
    for (const [sizeKey, sizeVal] of Object.entries(updatedSizes)) {
      if (sizeVal && typeof sizeVal === 'object' && 'filename' in sizeVal) {
        const typedSize = sizeVal as { filename?: string; url?: string }
        if (typedSize.filename) {
          updatedSizes[sizeKey] = {
            ...typedSize,
            url: formatUrl(typedSize.filename, typedSize.url, doc.prefix),
          }
        }
      }
    }
    updatedDoc.sizes = updatedSizes
  }

  return updatedDoc
}
