import type { CollectionConfig, Field } from 'payload'

/**
 * Creates the standard Asaas media preview UI field.
 * In list views: renders the "Preview" button column (Cell).
 * In edit views: renders the full embedded content viewer (Field).
 */
export function createMediaPreviewField(): Field {
  return {
    name: 'mediaPreview',
    type: 'ui',
    label: {
      en: 'Preview',
      ar: 'معاينة',
    },
    admin: {
      components: {
        Cell: '@bunyaan/asaas/admin/MediaPreviewCell#MediaPreviewCell',
        Field: '@bunyaan/asaas/admin/MediaPreviewField#MediaPreviewField',
      },
    },
  }
}

/**
 * Enhanced filename field definition specifying the custom MediaFileCell.
 * Ensures video files display real video frame thumbnails in list views.
 */
export function createMediaFilenameField(): Field {
  return {
    name: 'filename',
    type: 'text',
    admin: {
      components: {
        Cell: '@bunyaan/asaas/admin/MediaFileCell#MediaFileCell',
      },
    },
  }
}

/**
 * Enhances any Payload upload collection with:
 * 1. Dedicated "Preview" column with large multi-format modal viewer (Image 2).
 * 2. Real video frame thumbnails for videos in list view (fixing the black document icon - Image 2).
 * 3. Full embedded content viewer inside the document edit view without download (Image 3).
 */
export function withMediaPreview(collection: CollectionConfig): CollectionConfig {
  if (!collection.upload) {
    return collection
  }

  const existingFields = [...(collection.fields || [])]

  // 1. Ensure `mediaPreview` UI field exists in fields
  const hasPreviewField = existingFields.some((f: any) => f?.name === 'mediaPreview')
  if (!hasPreviewField) {
    existingFields.push(createMediaPreviewField())
  }

  // 2. Ensure `filename` field has MediaFileCell for video thumbnails
  const filenameFieldIndex = existingFields.findIndex((f: any) => f?.name === 'filename')
  if (filenameFieldIndex >= 0) {
    const existing = existingFields[filenameFieldIndex] as any
    existingFields[filenameFieldIndex] = {
      ...existing,
      admin: {
        ...(existing.admin || {}),
        components: {
          ...(existing.admin?.components || {}),
          Cell: '@bunyaan/asaas/admin/MediaFileCell#MediaFileCell',
        },
      },
    }
  } else {
    // Prepend so Payload's mergeBaseFields merges it with the base upload filename field
    existingFields.unshift(createMediaFilenameField())
  }

  // 3. Ensure 'filename' is the first column and 'mediaPreview' is the second column
  const existingDefaultColumns = collection.admin?.defaultColumns || [
    'filename',
    'mimeType',
    'alt',
    'caption',
    'filesize',
  ]
  const remainingCols = existingDefaultColumns.filter(
    (col) => col !== 'filename' && col !== 'mediaPreview',
  )
  const defaultColumns = ['filename', 'mediaPreview', ...remainingCols]

  // 4. Smart adminThumbnail fallback that supports video/images
  let uploadConfig = collection.upload
  if (typeof uploadConfig === 'object') {
    const existingAdminThumbnail = uploadConfig.adminThumbnail
    if (!existingAdminThumbnail || existingAdminThumbnail === 'thumbnail') {
      uploadConfig = {
        ...uploadConfig,
        adminThumbnail: ({ doc }: { doc: Record<string, any> }) => {
          if (doc?.sizes?.thumbnail?.url) return doc.sizes.thumbnail.url
          if (doc?.thumbnailURL) return doc.thumbnailURL
          if (doc?.url) return doc.url
          return null
        },
      }
    }
  }

  return {
    ...collection,
    admin: {
      ...(collection.admin || {}),
      defaultColumns,
    },
    fields: existingFields,
    upload: uploadConfig,
  }
}
